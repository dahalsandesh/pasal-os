/**
 * Customer Udharo and Supplier Sahuji Khata ledger operations with row locks
 * and zero-cost WhatsApp reminder URI generation.
 */
import type { PaymentMethod } from "@prisma/client";
import { decimalSub, toDecimal } from "../../lib/decimal.js";
import { badRequest, notFound } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";

export function buildWhatsappReminderLink(params: {
  phone: string;
  customerName: string;
  storeName: string;
  balanceNpr: string;
}): string {
  const digits = params.phone.replace(/\D/g, "");
  const intlDigits =
    digits.length === 10 && digits.startsWith("9") ? `977${digits}` : digits;
  const text = encodeURIComponent(
    `Namaste ${params.customerName}, friendly reminder from ${params.storeName}: your pending Udharo balance is NPR ${params.balanceNpr}. Thank you!`,
  );
  return intlDigits ? `https://wa.me/${intlDigits}?text=${text}` : `https://wa.me/?text=${text}`;
}

export async function settleCustomerUdharo(params: {
  storeId: string;
  customerId: string;
  amount: number | string;
  paymentMethod: PaymentMethod;
  notes?: string;
  actorId: string;
}) {
  const amount = toDecimal(params.amount);
  if (amount.lte(0)) throw badRequest("Settlement amount must be positive");

  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<Array<{ id: string; creditBalance: string }>>`
      SELECT id, "creditBalance"::text FROM "Customer"
      WHERE id = ${params.customerId} AND "storeId" = ${params.storeId}
      FOR UPDATE
    `;
    const customer = rows[0];
    if (!customer) throw notFound("Customer not found in store");

    const currentBal = toDecimal(customer.creditBalance);
    if (amount.gt(currentBal)) {
      throw badRequest(
        `Settlement (NPR ${amount.toFixed(2)}) exceeds pending balance (NPR ${currentBal.toFixed(2)})`,
      );
    }

    const updatedCustomer = await tx.customer.update({
      where: { id: customer.id },
      data: { creditBalance: decimalSub(currentBal, amount) },
    });

    const payment = await tx.creditPayment.create({
      data: {
        storeId: params.storeId,
        customerId: customer.id,
        amount,
        paymentMethod: params.paymentMethod,
        notes: params.notes?.trim() ?? "",
        recordedById: params.actorId,
      },
    });

    return { customer: updatedCustomer, payment };
  });
}

export async function settleSupplierPayable(params: {
  storeId: string;
  supplierId: string;
  amount: number | string;
  paymentMethod: PaymentMethod;
  notes?: string;
  actorId: string;
}) {
  const amount = toDecimal(params.amount);
  if (amount.lte(0)) throw badRequest("Payment amount must be positive");

  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<Array<{ id: string; payableBalance: string }>>`
      SELECT id, "payableBalance"::text FROM "Supplier"
      WHERE id = ${params.supplierId} AND "storeId" = ${params.storeId}
      FOR UPDATE
    `;
    const supplier = rows[0];
    if (!supplier) throw notFound("Supplier not found in store");

    const currentPayable = toDecimal(supplier.payableBalance);
    if (amount.gt(currentPayable)) {
      throw badRequest(
        `Payment (NPR ${amount.toFixed(2)}) exceeds supplier payable balance (NPR ${currentPayable.toFixed(2)})`,
      );
    }

    const updatedSupplier = await tx.supplier.update({
      where: { id: supplier.id },
      data: { payableBalance: decimalSub(currentPayable, amount) },
    });

    const payment = await tx.supplierPayment.create({
      data: {
        storeId: params.storeId,
        supplierId: supplier.id,
        amount,
        paymentMethod: params.paymentMethod,
        notes: params.notes?.trim() ?? "",
        recordedById: params.actorId,
      },
    });

    return { supplier: updatedSupplier, payment };
  });
}
