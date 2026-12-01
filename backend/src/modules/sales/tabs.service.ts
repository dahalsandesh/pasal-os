/**
 * Cafe / Hotel open table tab management: keeps tabs open across kitchen rounds
 * and deducts stock + snapshots costs atomically when closed into a completed sale.
 */
import type { StoreSector } from "@prisma/client";
import { decimalAdd, decimalMul, decimalSub, toDecimal } from "../../lib/decimal.js";
import { badRequest, notFound } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import { deductProductStockAtomic, type StockDeductionResult } from "./fefo.helper.js";
import {
  applyCustomerUdharo,
  resolvePaymentSplit,
  type CheckoutPaymentInput,
} from "./payment.helper.js";

export async function openOrAppendCafeTab(params: {
  storeId: string;
  cashierId: string;
  tableLabel: string;
  items: Array<{ productId: string; quantity: number | string }>;
  tabId?: string;
}) {
  if (params.items.length === 0) throw badRequest("At least one item is required for tab");

  return prisma.$transaction(async (tx) => {
    const prodIds = params.items.map((i) => i.productId);
    const products = await tx.product.findMany({
      where: { storeId: params.storeId, id: { in: prodIds } },
    });
    const prodMap = new Map(products.map((p) => [p.id, p]));

    const lines = params.items.map((i) => {
      const p = prodMap.get(i.productId);
      if (!p) throw notFound(`Menu item ${i.productId} not found in store`);
      const qty = toDecimal(i.quantity);
      if (qty.lte(0)) throw badRequest("Quantity must be positive");
      return {
        productId: p.id,
        productName: p.name,
        quantity: qty,
        unitPrice: p.sellingPrice,
        unitCost: p.costPrice,
        lineTotal: decimalMul(qty, p.sellingPrice),
      };
    });

    const addedTotal = lines.reduce((sum, l) => decimalAdd(sum, l.lineTotal), toDecimal(0));

    if (params.tabId) {
      const existing = await tx.sale.findFirst({
        where: { id: params.tabId, storeId: params.storeId, status: "OPEN_TAB" },
      });
      if (!existing) throw notFound("Open tab not found");

      const nextSub = decimalAdd(existing.subtotal, addedTotal);
      return tx.sale.update({
        where: { id: existing.id },
        data: {
          subtotal: nextSub,
          totalAmount: decimalSub(nextSub, existing.discount),
          items: { create: lines },
        },
        include: { items: true },
      });
    }

    const storeRows = await tx.$queryRaw<Array<{ nextInvoiceSeq: number }>>`
      SELECT "nextInvoiceSeq" FROM "Store" WHERE id = ${params.storeId} FOR UPDATE
    `;
    const seq = storeRows[0]?.nextInvoiceSeq ?? 1;
    await tx.store.update({ where: { id: params.storeId }, data: { nextInvoiceSeq: seq + 1 } });

    return tx.sale.create({
      data: {
        storeId: params.storeId,
        invoiceNumber: seq,
        paymentMethod: "CASH",
        subtotal: addedTotal,
        totalAmount: addedTotal,
        source: "CAFE_TAB",
        status: "OPEN_TAB",
        tableLabel: params.tableLabel.trim(),
        cashierId: params.cashierId,
        items: { create: lines },
      },
      include: { items: true },
    });
  });
}

export async function closeCafeTab(params: {
  storeId: string;
  sector: StoreSector;
  cashierId: string;
  tabId: string;
  payment: CheckoutPaymentInput;
}) {
  return prisma.$transaction(async (tx) => {
    const tab = await tx.sale.findFirst({
      where: { id: params.tabId, storeId: params.storeId, status: "OPEN_TAB" },
      include: { items: true },
    });
    if (!tab) throw notFound("Open tab not found");

    const deductions: StockDeductionResult[] = [];
    for (const item of tab.items) {
      deductions.push(
        await deductProductStockAtomic({
          tx,
          storeId: params.storeId,
          sector: params.sector,
          productId: item.productId,
          quantity: item.quantity,
          overrideUnitPrice: item.unitPrice,
        }),
      );
    }

    const discount = toDecimal(params.payment.discount ?? tab.discount);
    if (discount.lt(0) || discount.gt(tab.subtotal)) {
      throw badRequest("Discount cannot exceed tab subtotal");
    }
    const totalAmount = decimalSub(tab.subtotal, discount);
    const { cashAmount, digitalAmount, creditAmount } = resolvePaymentSplit(
      totalAmount,
      params.payment,
    );

    if (creditAmount.gt(0)) {
      await applyCustomerUdharo(tx, params.storeId, params.payment.customerId, creditAmount);
    }

    for (let i = 0; i < tab.items.length; i++) {
      const d = deductions[i]!;
      const itemRow = tab.items[i]!;
      if (d.allocations.length > 0) {
        await tx.saleItemBatchAllocation.createMany({
          data: d.allocations.map((a) => ({
            saleItemId: itemRow.id,
            batchId: a.batchId,
            quantity: a.quantity,
            unitCost: a.unitCost,
          })),
        });
      }
      await tx.stockMovement.create({
        data: {
          storeId: params.storeId,
          productId: d.productId,
          movementType: "SALE",
          quantityDelta: d.quantity.negated(),
          referenceId: tab.id,
          reason: `Cafe Tab #${tab.invoiceNumber}`,
          actorId: params.cashierId,
        },
      });
    }

    return tx.sale.update({
      where: { id: tab.id },
      data: {
        status: "COMPLETED",
        paymentMethod: params.payment.paymentMethod,
        cashAmount,
        digitalAmount,
        creditAmount,
        discount,
        totalAmount,
        customerId: params.payment.customerId ?? null,
      },
      include: { items: true, customer: true },
    });
  });
}
