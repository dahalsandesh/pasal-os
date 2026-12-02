"use client";

/**
 * Right-hand POS billing checkout drawer managing item quantities, discounts,
 * payment methods (Cash, Fonepay/QR, Udharo, Split), and invoice submission.
 */
import { CheckCircle2, Minus, Plus, QrCode, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { DynamicQrModal } from "@/components/pos/DynamicQrModal";
import { useLocale } from "@/lib/i18n";
import { calculateCartTotals, type CartLineDraft } from "@/lib/print-slip";
import type { CustomerItem, PaymentMethod, PriceTier, StoreSummary } from "@/lib/types";

export function PosCartPanel({
  store,
  lines,
  customers,
  priceTier = "RETAIL",
  onChangePriceTier,
  remoteTrigger,
  onChangeQty,
  onClear,
  onCheckout,
}: {
  store: StoreSummary | null;
  lines: CartLineDraft[];
  customers: CustomerItem[];
  priceTier?: PriceTier;
  onChangePriceTier?: (tier: PriceTier) => void;
  remoteTrigger?: { id: number; action: "SHOW_QR" | "CHECKOUT"; paymentMethod?: "CASH" | "QR_DIGITAL" } | null;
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
  const { t } = useLocale();
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [discount, setDiscount] = useState("0");
  const [customerId, setCustomerId] = useState("");
  const [splitCash, setSplitCash] = useState("0");
  const [splitDigital, setSplitDigital] = useState("0");
  const [submitting, setSubmitting] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);

  const totals = calculateCartTotals(lines, Number.parseFloat(discount || "0") || 0);
  const parsedDigital = Number.parseFloat(splitDigital || "0") || 0;
  const qrDueAmount = paymentMethod === "QR_DIGITAL" ? Number(totals.totalDisplay) : parsedDigital;
  const hasQrAmount = paymentMethod === "QR_DIGITAL" || (paymentMethod === "SPLIT" && parsedDigital > 0);
  const splitRemaining = Math.max(
    0,
    Number(totals.totalDisplay) - (Number.parseFloat(splitCash || "0") || 0) - parsedDigital,
  );

  const handleComplete = useCallback(
    async (overrideMethod?: PaymentMethod) => {
      if (lines.length === 0) return;
      const effectiveMethod = overrideMethod ?? paymentMethod;
      setSubmitting(true);
      try {
        await onCheckout({
          paymentMethod: effectiveMethod,
          discount: Number.parseFloat(discount || "0") || 0,
          cashAmount: effectiveMethod === "SPLIT" ? Number.parseFloat(splitCash || "0") || 0 : undefined,
          digitalAmount: effectiveMethod === "SPLIT" ? parsedDigital : undefined,
          creditAmount: effectiveMethod === "SPLIT" ? splitRemaining : undefined,
          customerId: customerId || undefined,
        });
        setDiscount("0");
        setSplitCash("0");
        setSplitDigital("0");
        setShowQrModal(false);
      } finally {
        setSubmitting(false);
      }
    },
    [customerId, discount, lines.length, onCheckout, parsedDigital, paymentMethod, splitCash, splitRemaining],
  );

  const remoteActionRef = useRef<(t: NonNullable<typeof remoteTrigger>) => void>(() => undefined);
  remoteActionRef.current = (trigger) => {
    if (lines.length === 0) return;
    if (trigger.action === "SHOW_QR") {
      setPaymentMethod("QR_DIGITAL");
      setShowQrModal(true);
    } else if (trigger.action === "CHECKOUT") {
      const m: PaymentMethod = trigger.paymentMethod ?? "CASH";
      setPaymentMethod(m);
      void handleComplete(m);
    }
  };

  useEffect(() => {
    if (remoteTrigger) remoteActionRef.current(remoteTrigger);
  }, [remoteTrigger]);

  return (
    <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-bold text-slate-900">Active Bill ({lines.length})</h2>
          {onChangePriceTier && (
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[10px] font-semibold">
              {(["RETAIL", "WHOLESALE"] as const).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => onChangePriceTier(tier)}
                  className={`rounded-md px-2 py-0.5 transition ${
                    priceTier === tier ? "bg-teal-700 text-white" : "text-slate-600"
                  }`}
                >
                  {tier === "RETAIL" ? "Retail" : "Wholesale"}
                </button>
              ))}
            </div>
          )}
        </div>
        {lines.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="flex items-center gap-1 text-xs font-medium text-rose-600 hover:text-rose-700"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear
          </button>
        )}
      </div>

      <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
        {lines.length === 0 ? (
          <p className="py-10 text-center text-xs text-slate-400">
            Scan a product barcode or tap an item card to build an invoice.
          </p>
        ) : (
          lines.map((line) => (
            <div
              key={line.productId}
              className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
            >
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold text-slate-900">{line.name}</div>
                <div className="text-[11px] text-slate-500">
                  NPR {line.sellingPrice.toFixed(2)} / {line.baseUnit}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onChangeQty(line.productId, -1)}
                  className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <span className="w-9 text-center font-semibold tabular-nums text-slate-900">
                  {line.quantity}
                </span>
                <button
                  type="button"
                  onClick={() => onChangeQty(line.productId, 1)}
                  className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                >
                  <Plus className="h-3 w-3" />
                </button>
                {line.packSize && line.packSize > 1 && (
                  <button
                    type="button"
                    onClick={() => onChangeQty(line.productId, Number((1 / line.packSize!).toFixed(2)))}
                    title={`Add 1 loose unit (1/${line.packSize} ${line.baseUnit})`}
                    className="rounded-md border border-teal-200 bg-teal-50 px-1.5 py-1 text-[10px] font-semibold text-teal-800 hover:bg-teal-100"
                  >
                    +1/{line.packSize}
                  </button>
                )}
              </div>
              <div className="w-20 text-right font-semibold tabular-nums text-teal-700">
                {(line.sellingPrice * line.quantity).toFixed(2)}
              </div>
            </div>
          ))
        )}
      </div>

      <div className="mt-4 space-y-3 border-t border-slate-100 pt-4 text-xs">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-600">{t("discount")}</label>
            <input type="number" min="0" step="1" value={discount} onChange={(e) => setDiscount(e.target.value)} className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono text-slate-900 focus:border-teal-600 focus:outline-none" />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-600">{t("customer")}</label>
            <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-slate-900 focus:border-teal-600 focus:outline-none">
              <option value="">Walk-in Customer</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name} ({c.phone})</option>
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
              className={`h-9 rounded-lg text-[11px] font-semibold transition ${
                paymentMethod === method ? "bg-teal-700 text-white" : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              {method === "CASH" ? t("cash") : method === "QR_DIGITAL" ? "Fonepay/QR" : method === "CREDIT_UDHARO" ? t("udharo") : method}
            </button>
          ))}
        </div>

        {paymentMethod === "SPLIT" && (
          <div className="grid grid-cols-3 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
            <input type="number" min="0" value={splitCash} onChange={(e) => setSplitCash(e.target.value)} placeholder="Cash" className="h-8 rounded-md border border-slate-300 bg-white px-2 text-slate-900" />
            <input type="number" min="0" value={splitDigital} onChange={(e) => setSplitDigital(e.target.value)} placeholder="QR" className="h-8 rounded-md border border-slate-300 bg-white px-2 text-slate-900" />
            <div className="flex items-center justify-end font-mono font-semibold text-amber-700">Due: {splitRemaining.toFixed(0)}</div>
          </div>
        )}

        <div className="flex items-center justify-between pt-1 text-base font-semibold text-slate-900">
          <span>{t("grand_total")}</span>
          <span className="font-bold tabular-nums text-teal-800">NPR {totals.totalDisplay}</span>
        </div>

        {hasQrAmount && store && lines.length > 0 && (
          <button type="button" disabled={qrDueAmount <= 0} onClick={() => setShowQrModal(true)} className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-teal-300 bg-teal-50 text-xs font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-50">
            <QrCode className="h-4 w-4" />
            Show Dynamic Payment QR (NPR {qrDueAmount.toFixed(2)})
          </button>
        )}

        <button
          id="pos-primary-checkout-btn"
          type="button"
          disabled={submitting || lines.length === 0}
          onClick={() => {
            if (paymentMethod === "QR_DIGITAL" && store && !showQrModal) { setShowQrModal(true); return; }
            void handleComplete();
          }}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-teal-700 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
        >
          <CheckCircle2 className="h-4 w-4" />
          {submitting ? "Processing..." : paymentMethod === "QR_DIGITAL" ? "Pay via Dynamic QR & Print (F2)" : `${t("complete_sale")} (F2)`}
        </button>

        {paymentMethod === "QR_DIGITAL" && lines.length > 0 && (
          <button type="button" disabled={submitting} onClick={() => void handleComplete()} className="w-full text-center text-[11px] font-medium text-slate-500 hover:text-slate-800">
            Already confirmed QR payment? Save bill directly
          </button>
        )}
      </div>

      {showQrModal && store && qrDueAmount > 0 && (
        <DynamicQrModal store={store} amountNpr={qrDueAmount} reference={`BILL-${Date.now().toString().slice(-6)}`} busy={submitting} onConfirmPaid={() => void handleComplete()} onClose={() => setShowQrModal(false)} />
      )}
    </div>
  );
}
