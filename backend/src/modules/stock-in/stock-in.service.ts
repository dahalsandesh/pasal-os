/**
 * Atomic Stock-In / Purchase service: updates weighted-average cost price, creates
 * Pharmacy FEFO batches when expiry/batch metadata is provided, records StockMovement
 * audit entries, and increments Supplier payable balance on unpaid purchases.
 */
import type { PaymentMethod } from "@prisma/client";
import { decimalAdd, decimalMul, decimalSub, toDecimal } from "../../lib/decimal.js";
import { badRequest, notFound } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";

export interface StockInLineInput {
  productId: string;
  quantity: number | string;
  unitCost: number | string;
  batchNumber?: string;
  expiryDate?: string;
}

export async function recordStockIn(params: {
  storeId: string;
  userId: string;
  supplierId?: string | null;
  referenceNo?: string;
  paidAmount?: number | string;
  paymentMethod?: PaymentMethod;
  notes?: string;
  items: StockInLineInput[];
}) {
  if (params.items.length === 0) {
    throw badRequest("At least one stock-in item is required");
  }

  return prisma.$transaction(async (tx) => {
    if (params.supplierId) {
      const sup = await tx.supplier.findFirst({
        where: { id: params.supplierId, storeId: params.storeId },
      });
      if (!sup) throw notFound("Supplier not found in active store");
    }

    let totalCost = toDecimal(0);
    const preparedLines: Array<{
      productId: string;
      qty: ReturnType<typeof toDecimal>;
      unitCost: ReturnType<typeof toDecimal>;
      lineTotal: ReturnType<typeof toDecimal>;
      batchId: string | null;
    }> = [];

    for (const line of params.items) {
      const qty = toDecimal(line.quantity);
      const unitCost = toDecimal(line.unitCost);
      if (qty.lte(0) || unitCost.lt(0)) {
        throw badRequest("Quantity must be positive and unitCost non-negative");
      }

      // Row-lock product inside transaction so concurrent stock-in/sales never drift totalStock
      const rows = await tx.$queryRaw<Array<{ id: string; totalStock: string; costPrice: string }>>`
        SELECT id, "totalStock"::text, "costPrice"::text
        FROM "Product"
        WHERE id = ${line.productId} AND "storeId" = ${params.storeId}
        FOR UPDATE
      `;
      const prod = rows[0];
      if (!prod) {
        throw notFound(`Product ${line.productId} not found in active store`);
      }

      const oldStock = toDecimal(prod.totalStock);
      const oldCost = toDecimal(prod.costPrice);
      const newStock = decimalAdd(oldStock, qty);
      const nextAvgCost =
        newStock.gt(0) && oldStock.gt(0)
          ? decimalAdd(decimalMul(oldStock, oldCost), decimalMul(qty, unitCost))
              .div(newStock)
              .toDecimalPlaces(2)
          : unitCost;

      await tx.product.update({
        where: { id: prod.id },
        data: {
          totalStock: newStock,
          costPrice: nextAvgCost,
        },
      });

      let batchId: string | null = null;
      if (line.expiryDate) {
        const autoBatch =
          line.batchNumber?.trim() ||
          `LOT-${Date.now().toString(36).toUpperCase().slice(-5)}`;
        const batch = await tx.productBatch.create({
          data: {
            storeId: params.storeId,
            productId: prod.id,
            batchNumber: autoBatch,
            expiryDate: new Date(line.expiryDate),
            quantityRemaining: qty,
            costPrice: unitCost,
          },
        });
        batchId = batch.id;
      }

      const lineTotal = decimalMul(qty, unitCost);
      totalCost = decimalAdd(totalCost, lineTotal);
      preparedLines.push({ productId: prod.id, qty, unitCost, lineTotal, batchId });
    }

    const paid = toDecimal(params.paidAmount ?? 0);
    if (paid.gt(totalCost)) {
      throw badRequest("Paid amount cannot exceed total stock-in cost");
    }

    const stockIn = await tx.stockIn.create({
      data: {
        storeId: params.storeId,
        supplierId: params.supplierId ?? null,
        referenceNo: params.referenceNo?.trim() ?? "",
        totalCost,
        paidAmount: paid,
        paymentMethod: params.paymentMethod ?? "CREDIT_UDHARO",
        notes: params.notes?.trim() ?? "",
        createdById: params.userId,
        items: {
          create: preparedLines.map((l) => ({
            productId: l.productId,
            batchId: l.batchId,
            quantity: l.qty,
            unitCost: l.unitCost,
            lineTotal: l.lineTotal,
          })),
        },
      },
      include: { items: true },
    });

    for (const l of preparedLines) {
      await tx.stockMovement.create({
        data: {
          storeId: params.storeId,
          productId: l.productId,
          batchId: l.batchId,
          movementType: "STOCK_IN",
          quantityDelta: l.qty,
          referenceId: stockIn.id,
          reason: `Stock-In ${params.referenceNo || stockIn.id}`,
          actorId: params.userId,
        },
      });
    }

    const creditBalanceDelta = decimalSub(totalCost, paid);
    if (params.supplierId && creditBalanceDelta.gt(0)) {
      await tx.supplier.update({
        where: { id: params.supplierId },
        data: { payableBalance: { increment: creditBalanceDelta } },
      });
    }

    return stockIn;
  });
}
