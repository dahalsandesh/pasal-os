/**
 * Atomic checkout service: locks Store invoice sequence + Products, resolves prices
 * server-side, freezes SaleItem cost snapshots, updates Udharo, and logs StockMovements.
 */
import type { StoreSector } from "@prisma/client";
import { decimalAdd, decimalSub, toDecimal } from "../../lib/decimal.js";
import { badRequest, notFound } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import { deductProductStockAtomic, type StockDeductionResult } from "./fefo.helper.js";
import {
  applyCustomerUdharo,
  resolvePaymentSplit,
  type CheckoutPaymentInput,
} from "./payment.helper.js";

export interface CheckoutLineInput {
  productId: string;
  quantity: number | string;
}

export async function completeCheckout(params: {
  storeId: string;
  sector: StoreSector;
  cashierId: string;
  items: CheckoutLineInput[];
  payment: CheckoutPaymentInput;
  priceTier?: "RETAIL" | "WHOLESALE";
}) {
  if (params.items.length === 0) {
    throw badRequest("Cart cannot be empty");
  }

  return prisma.$transaction(async (tx) => {
    const storeRows = await tx.$queryRaw<Array<{ id: string; nextInvoiceSeq: number }>>`
      SELECT id, "nextInvoiceSeq" FROM "Store" WHERE id = ${params.storeId} FOR UPDATE
    `;
    const storeRow = storeRows[0];
    if (!storeRow) throw notFound("Store not found");

    // Process deductions in deterministic productId order to avoid multi-cashier deadlocks
    const orderedItems = [...params.items].sort((a, b) => a.productId.localeCompare(b.productId));
    const deductions: StockDeductionResult[] = [];
    for (const item of orderedItems) {
      deductions.push(
        await deductProductStockAtomic({
          tx,
          storeId: params.storeId,
          sector: params.sector,
          productId: item.productId,
          quantity: toDecimal(item.quantity),
          priceTier: params.priceTier,
        }),
      );
    }

    const subtotal = deductions.reduce((sum, d) => decimalAdd(sum, d.lineTotal), toDecimal(0));
    const discount = toDecimal(params.payment.discount ?? 0);
    if (discount.lt(0) || discount.gt(subtotal)) {
      throw badRequest("Discount cannot be negative or exceed subtotal");
    }

    const totalAmount = decimalSub(subtotal, discount);
    const { cashAmount, digitalAmount, creditAmount } = resolvePaymentSplit(
      totalAmount,
      params.payment,
    );

    if (creditAmount.gt(0)) {
      await applyCustomerUdharo(tx, params.storeId, params.payment.customerId, creditAmount);
    }

    const invoiceNumber = storeRow.nextInvoiceSeq;
    await tx.store.update({
      where: { id: params.storeId },
      data: { nextInvoiceSeq: invoiceNumber + 1 },
    });

    const sale = await tx.sale.create({
      data: {
        storeId: params.storeId,
        invoiceNumber,
        paymentMethod: params.payment.paymentMethod,
        cashAmount,
        digitalAmount,
        creditAmount,
        subtotal,
        discount,
        totalAmount,
        source: params.payment.source ?? "WEB_POS",
        status: "COMPLETED",
        notes: params.payment.notes?.trim() ?? "",
        customerId: params.payment.customerId ?? null,
        cashierId: params.cashierId,
        items: {
          create: deductions.map((d) => ({
            productId: d.productId,
            productName: d.productName,
            quantity: d.quantity,
            unitPrice: d.unitPrice,
            unitCost: d.unitCost,
            lineTotal: d.lineTotal,
            allocations: { create: d.allocations },
          })),
        },
      },
      include: { items: true, customer: true },
    });

    for (const d of deductions) {
      await tx.stockMovement.create({
        data: {
          storeId: params.storeId,
          productId: d.productId,
          batchId: d.allocations[0]?.batchId ?? null,
          movementType: "SALE",
          quantityDelta: d.quantity.negated(),
          referenceId: sale.id,
          reason: `Invoice #${invoiceNumber}`,
          actorId: params.cashierId,
        },
      });
    }

    return sale;
  });
}
