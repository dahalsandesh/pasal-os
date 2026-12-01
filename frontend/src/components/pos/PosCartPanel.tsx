"use client";

/**
 * Right-hand POS billing cart & checkout panel handling quantities, discounts,
 * Cash / QR / Customer Udharo / Split tenders, and estimate slip completion.
 */
import { CheckCircle2, Minus, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { calculateCartTotals, type CartLineDraft } from "@/lib/print-slip";
import type { CustomerItem, PaymentMethod } from "@/lib/types";

export function PosCartPanel({
  lines,
  customers,
  onChangeQty,
  onClear,
  onCheckout,
}: {
  lines: CartLineDraft[];
  customers: CustomerItem[];
  onChangeQty: (productId: string, delta: number) => void;
  onClear: () => void;
  onCheckout: (payload: {
    paymentMethod: PaymentMethod;
    discount: number;
    cashAmount?: number;
    digitalAmount?: number;
    creditAmount?: number;
    customerId?: string;
  }) => Promise<void>;
}) {
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [discount, setDiscount] = useState("0");
  const [customerId, setCustomerId] = useState("");
  const [splitCash, setSplitCash] = useState("0");
  const [splitDigital, setSplitDigital] = useState("0");
  const [submitting, setSubmitting] = useState(false);

  const totals = calculateCartTotals(lines, Number.parseFloat(discount || "0") || 0);
  const splitRemaining = Math.max(
    0,
    Number(totals.totalDisplay) -
      (Number.parseFloat(splitCash || "0") || 0) -
      (Number.parseFloat(splitDigital || "0") || 0),
  );

  const handleComplete = async () => {
    if (lines.length === 0) return;
    setSubmitting(true);
    try {
      await onCheckout({
        paymentMethod,
        discount: Number.parseFloat(discount || "0") || 0,
        cashAmount: paymentMethod === "SPLIT" ? Number.parseFloat(splitCash || "0") || 0 : undefined,
        digitalAmount:
          paymentMethod === "SPLIT" ? Number.parseFloat(splitDigital || "0") || 0 : undefined,
        creditAmount: paymentMethod === "SPLIT" ? splitRemaining : undefined,
        customerId: customerId || undefined,
      });
      setDiscount("0");
      setSplitCash("0");
      setSplitDigital("0");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col rounded-2xl border border-[#2b3444] bg-[#161b22] p-4">
      <div className="mb-3 flex items-center justify-between border-b border-[#2b3444] pb-2">
        <h2 className="text-sm font-bold text-white">Active Bill ({lines.length} items)</h2>
        {lines.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="flex items-center gap-1 text-xs text-rose-400 hover:text-rose-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear
          </button>
        )}
      </div>

      <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
        {lines.length === 0 ? (
          <p className="py-8 text-center text-xs text-[#9aa5b5]">
            Scan barcode or tap an item to start billing.
          </p>
        ) : (
          lines.map((line) => (
            <div
              key={line.productId}
              className="flex items-center justify-between gap-2 rounded-xl bg-[#1d232d] px-3 py-2 text-xs"
            >
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold text-white">{line.name}</div>
                <div className="text-[11px] text-[#9aa5b5]">
                  NPR {line.sellingPrice.toFixed(2)} / {line.baseUnit}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onChangeQty(line.productId, -1)}
                  className="rounded-lg bg-[#161b22] p-1 text-white hover:bg-slate-800"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-7 text-center font-mono font-bold text-white">
                  {line.quantity}
                </span>
                <button
                  type="button"
                  onClick={() => onChangeQty(line.productId, 1)}
                  className="rounded-lg bg-[#161b22] p-1 text-white hover:bg-slate-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="w-20 text-right font-mono font-bold text-emerald-400">
                {(line.sellingPrice * line.quantity).toFixed(2)}
              </div>
            </div>
          ))
        )}
      </div>

      <div className="mt-4 space-y-3 border-t border-[#2b3444] pt-3 text-xs">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-[11px] text-[#9aa5b5]">Discount (NPR)</label>
            <input
              type="number"
              min="0"
              step="1"
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
              className="w-full rounded-lg border border-[#2b3444] bg-[#1d232d] px-2.5 py-1.5 font-mono text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[#9aa5b5]">Customer (Optional)</label>
            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className="w-full rounded-lg border border-[#2b3444] bg-[#1d232d] px-2 py-1.5 text-white"
            >
              <option value="">Walk-in Customer</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.phone})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {(["CASH", "QR_DIGITAL", "CREDIT_UDHARO", "SPLIT"] as PaymentMethod[]).map((method) => (
            <button
              key={method}
              type="button"
              onClick={() => setPaymentMethod(method)}
              className={`rounded-lg py-1.5 text-[11px] font-bold transition ${
                paymentMethod === method
                  ? "bg-emerald-500 text-black"
                  : "border border-[#2b3444] bg-[#1d232d] text-[#9aa5b5]"
              }`}
            >
              {method === "QR_DIGITAL" ? "Fonepay/QR" : method === "CREDIT_UDHARO" ? "Udharo" : method}
            </button>
          ))}
        </div>

        {paymentMethod === "SPLIT" && (
          <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#1d232d] p-2">
            <input
              type="number"
              min="0"
              value={splitCash}
              onChange={(e) => setSplitCash(e.target.value)}
              placeholder="Cash"
              className="rounded-lg border border-[#2b3444] bg-[#161b22] px-2 py-1 text-white"
            />
            <input
              type="number"
              min="0"
              value={splitDigital}
              onChange={(e) => setSplitDigital(e.target.value)}
              placeholder="QR"
              className="rounded-lg border border-[#2b3444] bg-[#161b22] px-2 py-1 text-white"
            />
            <div className="flex items-center justify-end font-mono text-amber-300">
              Due: {splitRemaining.toFixed(0)}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between text-base font-bold text-white">
          <span>Grand Total</span>
          <span className="font-mono text-emerald-400">NPR {totals.totalDisplay}</span>
        </div>

        <button
          type="button"
          disabled={submitting || lines.length === 0}
          onClick={handleComplete}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-bold text-black hover:bg-emerald-400 disabled:opacity-50"
        >
          <CheckCircle2 className="h-4 w-4" />
          {submitting ? "Processing..." : "Complete Sale & Print Estimate"}
        </button>
      </div>
    </div>
  );
}
