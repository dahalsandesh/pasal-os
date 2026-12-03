"use client";

/**
 * Dynamic payment QR modal showing live NPR amount, authentic re-encoded EMVCo QR
 * (when store standee EMVCo payload is configured), bank account fallback copy, and confirmation.
 */
import { CheckCircle2, Copy, QrCode } from "lucide-react";
import { useState } from "react";
import { QrCodeGraphic } from "@/components/ui/CodeGraphics";
import { ModalFrame } from "@/components/ui/ModalFrame";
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
  const [copied, setCopied] = useState(false);
  const provider = store.qrProviderLabel || "Fonepay / NepalQR";
  const merchant = store.qrMerchantCode || "";
  const isRealEmvTemplate = merchant.trim().startsWith("000201");
  const payload = buildDynamicPaymentQrPayload({
    storeName: store.bankAccountName || store.storeName,
    merchantCode: merchant,
    providerLabel: provider,
    bankAccountNumber: store.bankAccountNumber,
    autoFillRemarks: store.qrAutoFillRemarks ?? true,
    amountNpr,
    reference,
  });

  const handleCopyAccount = async () => {
    if (!store.bankAccountNumber) return;
    await navigator.clipboard?.writeText(store.bankAccountNumber).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <ModalFrame
      maxWidth="sm"
      title={
        <>
          <QrCode className="h-4 w-4 text-teal-700" />
          <span>{provider}</span>
        </>
      }
      bodyClassName="px-5 py-4 text-center"
      closeLabel="Close payment QR"
      footer={
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="flex-1 rounded-lg border border-slate-300 bg-white py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            Back
          </button>
          <button type="button" disabled={busy} onClick={onConfirmPaid} className="flex flex-[2] items-center justify-center gap-1.5 rounded-lg bg-[#0f766e] py-2.5 text-xs font-semibold text-white hover:bg-[#115e59] disabled:opacity-50">
            <CheckCircle2 className="h-4 w-4" />
            {busy ? "Saving Bill..." : "Payment Received"}
          </button>
        </div>
      }
      onClose={onClose}
    >
      <h3 className="text-sm font-semibold text-slate-900">{store.bankAccountName || store.storeName}</h3>
      <div className="mt-1 text-2xl font-bold tabular-nums text-teal-700">NPR {amountNpr.toFixed(2)}</div>

      {(store.bankName || store.bankAccountNumber) && (
        <div className="mt-2 flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] text-slate-700">
          <span>
            {store.bankName ? `${store.bankName} · ` : ""}
            <strong className="font-mono">{store.bankAccountNumber}</strong>
          </span>
          {store.bankAccountNumber && (
            <button type="button" onClick={() => void handleCopyAccount()} className="text-teal-700 hover:text-teal-900" title="Copy A/C">
              <Copy className="h-3.5 w-3.5" />
            </button>
          )}
          {copied && <span className="font-semibold text-emerald-700">Copied</span>}
        </div>
      )}

      <div className="my-4 flex justify-center">
        <QrCodeGraphic value={payload} size={200} label="Dynamic Payment QR" />
      </div>

      <p className="text-[11px] text-slate-500">
        {isRealEmvTemplate
          ? store.qrAutoFillRemarks === false
            ? "Official shop QR active — amount locked; customer enters remarks."
            : `Official shop QR active — remarks auto-filled (${reference}).`
          : "Tip: Scan your Fonepay/NepalPay standee QR in Store Settings (or Mobile App) so banking apps auto-fill merchant + amount."}
      </p>
    </ModalFrame>
  );
}
