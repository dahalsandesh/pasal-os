"use client";

/**
 * Dynamic payment QR modal displaying live bill amount, merchant details,
 * and scannable EMVCo/NepalQR vector before finalizing checkout.
 */
import { CheckCircle2, QrCode, X } from "lucide-react";
import { QrCodeGraphic } from "@/components/ui/CodeGraphics";
import { buildDynamicPaymentQrPayload } from "@/lib/qr-barcode";
import type { StoreSummary } from "@/lib/types";

export function DynamicQrModal({
  store,
  amountNpr,
  reference,
  busy,
  onConfirmPaid,
  onClose,
}: {
  store: StoreSummary;
  amountNpr: number;
  reference: string;
  busy: boolean;
  onConfirmPaid: () => void;
  onClose: () => void;
}) {
  const provider = store.qrProviderLabel || "Fonepay / NepalQR";
  const merchant = store.qrMerchantCode || "PASALOS-DEMO";
  const payload = buildDynamicPaymentQrPayload({
    storeName: store.storeName,
    merchantCode: merchant,
    providerLabel: provider,
    amountNpr,
    reference,
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-md border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-800">
            <QrCode className="h-3.5 w-3.5" />
            {provider}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close payment QR"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <h3 className="text-sm font-bold text-slate-900">{store.storeName}</h3>
        <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-teal-700">
          NPR {amountNpr.toFixed(2)}
        </div>
        <div className="mt-0.5 text-[11px] text-slate-500">
          Merchant ID: <span className="font-mono font-semibold text-slate-700">{merchant}</span>
        </div>

        <div className="my-4 flex justify-center">
          <QrCodeGraphic value={payload} size={210} label="Dynamic Payment QR" />
        </div>

        <p className="mb-4 text-[11px] text-slate-500">
          Ask customer to scan using mobile banking or wallet app. Ref:{" "}
          <span className="font-mono">{reference}</span>
        </p>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-lg border border-slate-300 bg-white py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Back
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirmPaid}
            className="flex flex-[2] items-center justify-center gap-1.5 rounded-lg bg-[#0f766e] py-2.5 text-xs font-semibold text-white hover:bg-[#115e59] disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" />
            {busy ? "Saving Bill..." : "Payment Received"}
          </button>
        </div>
      </div>
    </div>
  );
}
