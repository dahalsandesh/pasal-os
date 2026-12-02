/**
 * Atomic partial sales-return service: restores proportional stock & FEFO batches,
 * logs VOID_RETURN audit StockMovements, and rebalances Sale totals & Customer Udharo.
 */
import { decimalAdd, decimalMin, decimalMul, decimalSub, toDecimal } from "../../lib/decimal.js";
import { badRequest, notFound } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";

export async function returnSaleItems(params: {
  storeId: string;
  saleId: string;
  actorId: string;
  items: Array<{ saleItemId: string; quantity: number | string }>;
  reason?: string;
}) {
  if (params.items.length === 0) {
    throw badRequest("Specify at least one item quantity to return");
  }

  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<Array<{ id: string; status: string }>>`
      SELECT id, status::text FROM "Sale"
      WHERE id = ${params.saleId} AND "storeId" = ${params.storeId}
      FOR UPDATE
    `;
    const row = locked[0];
    if (!row) throw notFound("Invoice not found in store");
    if (row.status !== "COMPLETED") {
      throw badRequest("Only completed invoices support partial item returns");
    }

    const sale = await tx.sale.findUniqueOrThrow({
      where: { id: row.id },
      include: { items: { include: { allocations: true } } },
    });

    const priorReturns = await tx.stockMovement.findMany({
      where: { storeId: params.storeId, referenceId: sale.id, movementType: "VOID_RETURN" },
      select: { productId: true, quantityDelta: true },
    });
    const returnedByProd = new Map<string, ReturnType<typeof toDecimal>>();
    for (const r of priorReturns) {
      const prev = returnedByProd.get(r.productId) ?? toDecimal(0);
      returnedByProd.set(r.productId, decimalAdd(prev, r.quantityDelta));
    }

    let totalRefund = toDecimal(0);

    for (const reqLine of params.items) {
      const qty = toDecimal(reqLine.quantity);
      if (qty.lte(0)) throw badRequest("Return quantity must be positive");

      const item = sale.items.find((i) => i.id === reqLine.saleItemId);
      if (!item) throw notFound("Invoice item not found");

      const alreadyReturned = returnedByProd.get(item.productId) ?? toDecimal(0);
      const maxReturnable = decimalSub(item.quantity, alreadyReturned);
      if (qty.gt(maxReturnable)) {
        throw badRequest(`Cannot return more than remaining sold qty (${maxReturnable.toFixed(2)}) for ${item.productName}`);
      }
      returnedByProd.set(item.productId, decimalAdd(alreadyReturned, qty));

      await tx.product.update({
        where: { id: item.productId },
        data: { totalStock: { increment: qty } },
      });

      let leftToBatchRestore = qty;
      for (const alloc of item.allocations) {
        if (leftToBatchRestore.lte(0)) break;
        const restoreQty = decimalMin(alloc.quantity, leftToBatchRestore);
        await tx.productBatch.update({
          where: { id: alloc.batchId },
          data: { quantityRemaining: { increment: restoreQty } },
        });
        leftToBatchRestore = decimalSub(leftToBatchRestore, restoreQty);
      }

      await tx.stockMovement.create({
        data: {
          storeId: params.storeId,
          productId: item.productId,
          batchId: item.allocations[0]?.batchId ?? null,
          movementType: "VOID_RETURN",
          quantityDelta: qty,
          referenceId: sale.id,
          reason: params.reason?.trim() || `Partial return on #${sale.invoiceNumber}`,
          actorId: params.actorId,
        },
      });

      totalRefund = decimalAdd(totalRefund, decimalMul(qty, item.unitPrice));
    }

    const cappedRefund = decimalMin(totalRefund, sale.totalAmount);
    const creditReduction = decimalMin(cappedRefund, sale.creditAmount);
    const remAfterCredit = decimalSub(cappedRefund, creditReduction);
    const digitalReduction = decimalMin(remAfterCredit, sale.digitalAmount);
    const cashReduction = decimalMin(decimalSub(remAfterCredit, digitalReduction), sale.cashAmount);

    if (creditReduction.gt(0) && sale.customerId) {
      const cust = await tx.customer.findFirst({
        where: { id: sale.customerId, storeId: params.storeId },
      });
      if (cust) {
        const nextBal = decimalSub(cust.creditBalance, creditReduction);
        await tx.customer.update({
          where: { id: cust.id },
          data: { creditBalance: nextBal.lt(0) ? toDecimal(0) : nextBal },
        });
      }
    }

    const nextTotal = decimalSub(sale.totalAmount, cappedRefund);
    const updatedSale = await tx.sale.update({
      where: { id: sale.id },
      data: {
        totalAmount: nextTotal,
        creditAmount: decimalSub(sale.creditAmount, creditReduction),
        digitalAmount: decimalSub(sale.digitalAmount, digitalReduction),
        cashAmount: decimalSub(sale.cashAmount, cashReduction),
        ...(nextTotal.lte(0)
          ? { status: "VOIDED", voidedAt: new Date(), voidReason: params.reason?.trim() || "Full quantity returned" }
          : {}),
      },
      include: { items: true, customer: { select: { id: true, name: true } } },
    });

    return { refundAmount: cappedRefund.toFixed(2), sale: updatedSale };
  });
}
