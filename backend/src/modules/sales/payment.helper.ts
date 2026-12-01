/**
 * Payment split verification and Customer Udharo balance accrual inside active SQL transactions.
 */
import type { PaymentMethod, Prisma } from "@prisma/client";
import { decimalAdd, toDecimal } from "../../lib/decimal.js";
import { badRequest, notFound } from "../../lib/errors.js";

export interface CheckoutPaymentInput {
  paymentMethod: PaymentMethod;
  cashAmount?: number | string;
  digitalAmount?: number | string;
  creditAmount?: number | string;
  discount?: number | string;
  customerId?: string | null;
  source?: "WEB_POS" | "PASALOS_MOBILE" | "CAFE_TAB";
  notes?: string;
}

export function resolvePaymentSplit(total: Prisma.Decimal, payment: CheckoutPaymentInput) {
  switch (payment.paymentMethod) {
    case "CASH":
      return { cashAmount: total, digitalAmount: toDecimal(0), creditAmount: toDecimal(0) };
    case "QR_DIGITAL":
      return { cashAmount: toDecimal(0), digitalAmount: total, creditAmount: toDecimal(0) };
    case "CREDIT_UDHARO":
      return { cashAmount: toDecimal(0), digitalAmount: toDecimal(0), creditAmount: total };
    case "SPLIT": {
      const cashAmount = toDecimal(payment.cashAmount ?? 0);
      const digitalAmount = toDecimal(payment.digitalAmount ?? 0);
      const creditAmount = toDecimal(payment.creditAmount ?? 0);
      const splitSum = decimalAdd(decimalAdd(cashAmount, digitalAmount), creditAmount);
      if (cashAmount.lt(0) || digitalAmount.lt(0) || creditAmount.lt(0) || !splitSum.equals(total)) {
        throw badRequest(`Split amounts (${splitSum.toFixed(2)}) must equal total (${total.toFixed(2)})`);
      }
      return { cashAmount, digitalAmount, creditAmount };
    }
  }
}

export async function applyCustomerUdharo(
  tx: Prisma.TransactionClient,
  storeId: string,
  customerId: string | null | undefined,
  creditAmount: Prisma.Decimal,
): Promise<void> {
  if (!customerId) {
    throw badRequest("Customer selection is required for Credit / Udharo sales", "CUSTOMER_REQUIRED");
  }
  const rows = await tx.$queryRaw<
    Array<{ id: string; creditBalance: string; creditLimit: string | null }>
  >`
    SELECT id, "creditBalance"::text, "creditLimit"::text
    FROM "Customer"
    WHERE id = ${customerId} AND "storeId" = ${storeId}
    FOR UPDATE
  `;
  const customer = rows[0];
  if (!customer) throw notFound("Customer not found in store");

  const nextBal = decimalAdd(customer.creditBalance, creditAmount);
  if (customer.creditLimit != null && nextBal.gt(toDecimal(customer.creditLimit))) {
    throw badRequest(
      `Udharo limit (${toDecimal(customer.creditLimit).toFixed(2)}) exceeded for customer`,
      "CREDIT_LIMIT_EXCEEDED",
    );
  }

  await tx.customer.update({
    where: { id: customer.id },
    data: { creditBalance: nextBal },
  });
}
