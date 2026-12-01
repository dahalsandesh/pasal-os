/**
 * Exact monetary and stock arithmetic helpers built on Prisma.Decimal / integer paisa.
 * Avoids IEEE-754 floating point drift across invoices, split payments, and FEFO stock math.
 */
import { Prisma } from "@prisma/client";

export type NumericInput = number | string | Prisma.Decimal;

export function toDecimal(value: NumericInput): Prisma.Decimal {
  return new Prisma.Decimal(value.toString());
}

/** Converts Decimal or numeric value into rounded integer paisa (1 NPR = 100 paisa). */
export function toPaisa(value: NumericInput): number {
  return toDecimal(value).mul(100).toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP).toNumber();
}

export function fromPaisa(paisa: number): Prisma.Decimal {
  return new Prisma.Decimal(paisa).div(100).toDecimalPlaces(2);
}

export function decimalAdd(a: NumericInput, b: NumericInput): Prisma.Decimal {
  return toDecimal(a).plus(toDecimal(b));
}

export function decimalSub(a: NumericInput, b: NumericInput): Prisma.Decimal {
  return toDecimal(a).minus(toDecimal(b));
}

export function decimalMul(a: NumericInput, b: NumericInput): Prisma.Decimal {
  return toDecimal(a).mul(toDecimal(b)).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}

export function decimalGtZero(value: NumericInput): boolean {
  return toDecimal(value).gt(0);
}

export function decimalMin(a: NumericInput, b: NumericInput): Prisma.Decimal {
  const da = toDecimal(a);
  const db = toDecimal(b);
  return da.lte(db) ? da : db;
}

export function formatMoney(value: NumericInput): string {
  return toDecimal(value).toFixed(2);
}
