/**
 * Atomic supplier purchase-return workflow deducting remaining batch/product stock,
 * recording an immutable PURCHASE_RETURN audit movement, and reducing Sahuji payable.
 */
import { decimalMul, decimalSub, toDecimal } from "../../lib/decimal.js";
import { badRequest, notFound } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";

export async function returnStockToSupplierAtomic(params: {
  storeId: string;
  productId: string;
  userId: string;
  supplierId?: string | null;
  batchId?: string | null;
  quantity: number | string;
  unitCost?: number | string;
  reason?: string;
}) {
  const qty = toDecimal(params.quantity);
  if (qty.lte(0)) {
    throw badRequest("Purchase return quantity must be positive");
  }

  return prisma.$transaction(async (tx) => {
    const product = await tx.product.findFirst({
      where: { id: params.productId, storeId: params.storeId },
    });
    if (!product) {
      throw notFound("Product not found in active store");
    }
    if (product.totalStock.lt(qty)) {
      throw badRequest("Cannot return more stock than currently on hand", "INSUFFICIENT_STOCK");
    }

    if (params.batchId) {
      const batch = await tx.productBatch.findFirst({
        where: { id: params.batchId, productId: product.id, storeId: params.storeId },
      });
      if (!batch) throw notFound("Target product batch not found");
      if (batch.quantityRemaining.lt(qty)) {
        throw badRequest("Return quantity exceeds remaining batch quantity");
      }
      await tx.productBatch.update({
        where: { id: batch.id },
        data: { quantityRemaining: decimalSub(batch.quantityRemaining, qty) },
      });
    }

    const updatedProduct = await tx.product.update({
      where: { id: product.id },
      data: { totalStock: decimalSub(product.totalStock, qty) },
    });

    const effectiveCost =
      params.unitCost !== undefined ? toDecimal(params.unitCost) : product.costPrice;
    const creditValue = decimalMul(qty, effectiveCost);

    let updatedPayable: string | null = null;
    if (params.supplierId) {
      const supplier = await tx.supplier.findFirst({
        where: { id: params.supplierId, storeId: params.storeId },
      });
      if (!supplier) throw notFound("Supplier not found in active store");
      const nextPayable = supplier.payableBalance.gt(creditValue)
        ? decimalSub(supplier.payableBalance, creditValue)
        : toDecimal(0);
      const savedSup = await tx.supplier.update({
        where: { id: supplier.id },
        data: { payableBalance: nextPayable },
      });
      updatedPayable = savedSup.payableBalance.toFixed(2);
    }

    await tx.stockMovement.create({
      data: {
        storeId: params.storeId,
        productId: product.id,
        batchId: params.batchId ?? null,
        movementType: "PURCHASE_RETURN",
        quantityDelta: qty.negated(),
        reason: params.reason?.trim() || "Returned stock to supplier",
        actorId: params.userId,
      },
    });

    return {
      productId: updatedProduct.id,
      totalStock: updatedProduct.totalStock.toFixed(2),
      returnedQty: qty.toFixed(2),
      creditValue: creditValue.toFixed(2),
      supplierPayableBalance: updatedPayable,
    };
  });
}
