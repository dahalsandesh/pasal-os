/**
 * Invoice & thermal print total calculator matching backend Decimal/paisa precision.
 */
export interface CartLineDraft {
  productId: string;
  name: string;
  sellingPrice: number;
  quantity: number;
  baseUnit: string;
  packSize?: number;
}

export interface CartTotals {
  subtotalPaisa: number;
  discountPaisa: number;
  totalPaisa: number;
  subtotalDisplay: string;
  discountDisplay: string;
  totalDisplay: string;
}

export function toPaisaClient(val: number | string): number {
  const n = typeof val === "string" ? Number.parseFloat(val) : val;
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100);
}

export function formatNprFromPaisa(paisa: number): string {
  return (paisa / 100).toFixed(2);
}

export function calculateCartTotals(lines: CartLineDraft[], discountNpr: number): CartTotals {
  const subtotalPaisa = lines.reduce(
    (sum, line) => sum + Math.round(toPaisaClient(line.sellingPrice) * line.quantity),
    0,
  );
  const rawDisc = toPaisaClient(discountNpr);
  const discountPaisa = Math.max(0, Math.min(rawDisc, subtotalPaisa));
  const totalPaisa = subtotalPaisa - discountPaisa;

  return {
    subtotalPaisa,
    discountPaisa,
    totalPaisa,
    subtotalDisplay: formatNprFromPaisa(subtotalPaisa),
    discountDisplay: formatNprFromPaisa(discountPaisa),
    totalDisplay: formatNprFromPaisa(totalPaisa),
  };
}
