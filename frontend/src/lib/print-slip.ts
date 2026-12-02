/**
 * Invoice & thermal print total calculator matching backend Decimal/paisa precision.
 */
export interface CartLineDraft {
  productId: string;
  name: string;
  sellingPrice: number;
  wholesalePrice?: number | null;
  retailPrice?: number;
  quantity: number;
  baseUnit: string;
  packSize?: number;
  variant?: string;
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

export function switchCartPriceTier(
  lines: CartLineDraft[],
  tier: "RETAIL" | "WHOLESALE",
): CartLineDraft[] {
  return lines.map((l) => ({
    ...l,
    sellingPrice:
      tier === "WHOLESALE" && l.wholesalePrice != null
        ? l.wholesalePrice
        : (l.retailPrice ?? l.sellingPrice),
  }));
}

export function buildLiveCartSnapshot(lines: CartLineDraft[], lastInvoiceNumber: number | null) {
  const totals = calculateCartTotals(lines, 0);
  return {
    items: lines.map((c) => ({
      productId: c.productId,
      name: c.name,
      quantity: c.quantity,
      sellingPrice: c.sellingPrice,
      baseUnit: c.baseUnit,
    })),
    discount: 0,
    subtotal: Number(totals.subtotalDisplay),
    total: Number(totals.totalDisplay),
    paymentMethod: "CASH",
    lastInvoiceNumber,
  };
}
