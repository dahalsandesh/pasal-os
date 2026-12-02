/**
 * Atomic inventory damage, expired-batch write-off, and stock audit adjustments
 * reusing StockMovement audit logs and batch balance locks.
 */
import { decimalSub, toDecimal } from "../../lib/decimal.js";
import { badRequest, notFound } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";

export type AdjustmentReason = "EXPIRED" | "DAMAGED" | "COLD_CHAIN" | "AUDIT";

export async function adjustProductStockAtomic(params: {
  storeId: string;
  productId: string;
  userId: string;
  batchId?: string;
  quantity: number | string;
  reason: AdjustmentReason;
  notes?: string;
}) {
  const qty = toDecimal(params.quantity);
  if (qty.lte(0)) {
    throw badRequest("Adjustment write-off quantity must be positive");
  }

  return prisma.$transaction(async (tx) => {
    const product = await tx.product.findFirst({
      where: { id: params.productId, storeId: params.storeId },
    });
    if (!product) {
      throw notFound("Product not found in active store");
    }

    if (product.totalStock.lt(qty)) {
      throw badRequest("Cannot write off more than available product stock", "INSUFFICIENT_STOCK");
    }

    if (params.batchId) {
      const batch = await tx.productBatch.findFirst({
        where: { id: params.batchId, productId: product.id, storeId: params.storeId },
      });
      if (!batch) {
        throw notFound("Target product batch not found");
      }
      if (batch.quantityRemaining.lt(qty)) {
        throw badRequest("Adjustment exceeds remaining quantity in selected batch");
      }
      await tx.productBatch.update({
        where: { id: batch.id },
        data: { quantityRemaining: decimalSub(batch.quantityRemaining, qty) },
      });
    }

    const updated = await tx.product.update({
      where: { id: product.id },
      data: { totalStock: decimalSub(product.totalStock, qty) },
    });

    await tx.stockMovement.create({
      data: {
        storeId: params.storeId,
        productId: product.id,
        batchId: params.batchId ?? null,
        movementType: "ADJUSTMENT",
        quantityDelta: qty.negated(),
        reason: `${params.reason}${params.notes?.trim() ? `: ${params.notes.trim()}` : ""}`,
        actorId: params.userId,
      },
    });

    return {
      productId: updated.id,
      totalStock: updated.totalStock.toFixed(2),
      adjustedQty: qty.toFixed(2),
      reason: params.reason,
    };
  });
}
