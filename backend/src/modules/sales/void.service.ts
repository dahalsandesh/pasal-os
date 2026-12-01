/**
 * Atomic invoice void / sales-return service: reverses stock & FEFO batches,
 * logs compensating VOID_RETURN StockMovements, and reduces Customer Udharo.
 */
import { decimalSub, toDecimal } from "../../lib/decimal.js";
import { badRequest, notFound } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";

export async function voidCompletedSale(params: {
  storeId: string;
  saleId: string;
  actorId: string;
  reason?: string;
}) {
  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<Array<{ id: string; status: string }>>`
      SELECT id, status::text FROM "Sale"
      WHERE id = ${params.saleId} AND "storeId" = ${params.storeId}
      FOR UPDATE
    `;
    const row = locked[0];
    if (!row) throw notFound("Invoice not found in store");
    if (row.status === "VOIDED") throw badRequest("Invoice is already voided", "ALREADY_VOIDED");
    if (row.status !== "COMPLETED") {
      throw badRequest("Only completed invoices can be voided cleanly");
    }

    const sale = await tx.sale.findUniqueOrThrow({
      where: { id: row.id },
      include: { items: { include: { allocations: true } } },
    });

    for (const item of sale.items) {
      await tx.product.update({
        where: { id: item.productId },
        data: { totalStock: { increment: item.quantity } },
      });

      for (const alloc of item.allocations) {
        await tx.productBatch.update({
          where: { id: alloc.batchId },
          data: { quantityRemaining: { increment: alloc.quantity } },
        });
      }

      await tx.stockMovement.create({
        data: {
          storeId: params.storeId,
          productId: item.productId,
          batchId: item.allocations[0]?.batchId ?? null,
          movementType: "VOID_RETURN",
          quantityDelta: item.quantity,
          referenceId: sale.id,
          reason: params.reason?.trim() || `Void Invoice #${sale.invoiceNumber}`,
          actorId: params.actorId,
        },
      });
    }

    if (sale.creditAmount.gt(0) && sale.customerId) {
      const custRows = await tx.$queryRaw<Array<{ id: string; creditBalance: string }>>`
        SELECT id, "creditBalance"::text FROM "Customer"
        WHERE id = ${sale.customerId} AND "storeId" = ${params.storeId}
        FOR UPDATE
      `;
      const cust = custRows[0];
      if (cust) {
        const reduced = decimalSub(cust.creditBalance, sale.creditAmount);
        const clamped = reduced.lt(0) ? toDecimal(0) : reduced;
        await tx.customer.update({
          where: { id: cust.id },
          data: { creditBalance: clamped },
        });
      }
    }

    return tx.sale.update({
      where: { id: sale.id },
      data: {
        status: "VOIDED",
        voidedAt: new Date(),
        voidReason: params.reason?.trim() || "Voided by owner/authorized staff",
      },
      include: { items: true },
    });
  });
}
