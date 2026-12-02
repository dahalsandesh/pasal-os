/**
 * Atomic inventory & Pharmacy FEFO (First Expired, First Out) deduction helper.
 * Executes exclusively inside an active Prisma interactive transaction.
 */
import type { Prisma, StoreSector } from "@prisma/client";
import { decimalAdd, decimalMin, decimalMul, decimalSub, toDecimal } from "../../lib/decimal.js";
import { badRequest, notFound } from "../../lib/errors.js";

export interface StockDeductionResult {
  productId: string;
  productName: string;
  quantity: Prisma.Decimal;
  unitPrice: Prisma.Decimal;
  unitCost: Prisma.Decimal;
  lineTotal: Prisma.Decimal;
  allocations: Array<{
    batchId: string;
    quantity: Prisma.Decimal;
    unitCost: Prisma.Decimal;
  }>;
}

export async function deductProductStockAtomic(params: {
  tx: Prisma.TransactionClient;
  storeId: string;
  sector: StoreSector;
  productId: string;
  quantity: Prisma.Decimal;
  priceTier?: "RETAIL" | "WHOLESALE";
  overrideUnitPrice?: Prisma.Decimal;
}): Promise<StockDeductionResult> {
  const { tx, storeId, sector, productId, quantity } = params;
  if (quantity.lte(0)) {
    throw badRequest("Sale item quantity must be positive");
  }

  const lockedRows = await tx.$queryRaw<
    Array<{
      id: string;
      name: string;
      totalStock: string;
      sellingPrice: string;
      wholesalePrice: string | null;
      costPrice: string;
    }>
  >`
    SELECT id, name, "totalStock"::text, "sellingPrice"::text, "wholesalePrice"::text, "costPrice"::text
    FROM "Product"
    WHERE id = ${productId} AND "storeId" = ${storeId}
    FOR UPDATE
  `;
  const product = lockedRows[0];
  if (!product) {
    throw notFound(`Product ${productId} not found in store`);
  }

  const currentStock = toDecimal(product.totalStock);
  if (currentStock.lt(quantity)) {
    throw badRequest(
      `Insufficient stock for ${product.name} (available ${currentStock.toFixed(2)}, requested ${quantity.toFixed(2)})`,
      "INSUFFICIENT_STOCK",
    );
  }

  const tierPrice =
    params.priceTier === "WHOLESALE" && product.wholesalePrice
      ? toDecimal(product.wholesalePrice)
      : toDecimal(product.sellingPrice);
  const unitPrice = params.overrideUnitPrice ?? tierPrice;
  const allocations: Array<{ batchId: string; quantity: Prisma.Decimal; unitCost: Prisma.Decimal }> = [];
  let effectiveUnitCost = toDecimal(product.costPrice);

  if (sector === "PHARMACY") {
    const allBatches = await tx.$queryRaw<
      Array<{ id: string; expiryDate: Date; quantityRemaining: string; costPrice: string }>
    >`
      SELECT id, "expiryDate", "quantityRemaining"::text, "costPrice"::text
      FROM "ProductBatch"
      WHERE "storeId" = ${storeId} AND "productId" = ${productId} AND "quantityRemaining" > 0
      ORDER BY "expiryDate" ASC
      FOR UPDATE
    `;

    // Enforce FEFO only when batch records track this medicine; unbatched sundries fall back to totalStock
    if (allBatches.length > 0) {
      const todayIso = new Date().toISOString().slice(0, 10);
      const validBatches = allBatches.filter(
        (b) => b.expiryDate.toISOString().slice(0, 10) >= todayIso,
      );

      let remainingToAllocate = quantity;
      let totalAllocatedCost = toDecimal(0);

      for (const batch of validBatches) {
        if (remainingToAllocate.lte(0)) break;
        const avail = toDecimal(batch.quantityRemaining);
        const take = decimalMin(avail, remainingToAllocate);

        await tx.productBatch.update({
          where: { id: batch.id },
          data: { quantityRemaining: decimalSub(avail, take) },
        });

        const batchCost = toDecimal(batch.costPrice);
        allocations.push({ batchId: batch.id, quantity: take, unitCost: batchCost });
        totalAllocatedCost = decimalAdd(totalAllocatedCost, decimalMul(take, batchCost));
        remainingToAllocate = decimalSub(remainingToAllocate, take);
      }

      if (remainingToAllocate.gt(0)) {
        throw badRequest(
          `Cannot sell ${product.name}: remaining stock is expired or missing valid non-expired batches`,
          "EXPIRED_STOCK_ONLY",
        );
      }

      effectiveUnitCost = totalAllocatedCost.div(quantity).toDecimalPlaces(2);
    }
  }

  await tx.product.update({
    where: { id: product.id },
    data: { totalStock: decimalSub(currentStock, quantity) },
  });

  return {
    productId: product.id,
    productName: product.name,
    quantity,
    unitPrice,
    unitCost: effectiveUnitCost,
    lineTotal: decimalMul(quantity, unitPrice),
    allocations,
  };
}
