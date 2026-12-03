"use client";

/**
 * Payment QR & Bank details editor panel rendered inside StoreSettingsModal.
 */
import { Camera, QrCode } from "lucide-react";
import { QrCodeGraphic } from "@/components/ui/CodeGraphics";

const INPUT_CLS =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600";

export function StoreQrSettingsCard(props: {
  qrProviderLabel: string;
  setQrProviderLabel: (v: string) => void;
  bankName: string;
  setBankName: (v: string) => void;
  bankAccountName: string;
  setBankAccountName: (v: string) => void;
  bankAccountNumber: string;
  setBankAccountNumber: (v: string) => void;
  qrMerchantCode: string;
  setQrMerchantCode: (v: string) => void;
  receiptFooter: string;
  setReceiptFooter: (v: string) => void;
  qrAutoFillRemarks: boolean;
  setQrAutoFillRemarks: (v: boolean) => void;
  useBsDates: boolean;
  setUseBsDates: (v: boolean) => void;
  previewQr: string;
  onScanQr: () => void;
}) {
  return (
    <div className="grid gap-4 rounded-xl border border-teal-200 bg-teal-50/40 p-4 sm:grid-cols-12">
      <div className="space-y-2 sm:col-span-8">
        <div className="flex items-center gap-1.5 font-semibold text-teal-900">
          <QrCode className="h-4 w-4 text-teal-700" />
          Dynamic Bank &amp; Fonepay / NepalQR Setup
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <input value={props.qrProviderLabel} onChange={(e) => props.setQrProviderLabel(e.target.value)} placeholder="Channel (Fonepay / NepalPay)" className={INPUT_CLS} />
          <input value={props.bankName} onChange={(e) => props.setBankName(e.target.value)} placeholder="Bank / Wallet (e.g. Nabil Bank)" className={INPUT_CLS} />
          <input value={props.bankAccountName} onChange={(e) => props.setBankAccountName(e.target.value)} placeholder="Account Holder Name" className={INPUT_CLS} />
          <input value={props.bankAccountNumber} onChange={(e) => props.setBankAccountNumber(e.target.value)} placeholder="Account No / Wallet ID" className={`${INPUT_CLS} font-mono`} />
        </div>
        <div className="flex gap-1.5">
          <input value={props.qrMerchantCode} onChange={(e) => props.setQrMerchantCode(e.target.value)} placeholder="Paste official Fonepay/NepalPay EMVCo QR (000201...) or scan standee" className={`${INPUT_CLS} font-mono`} />
          <button type="button" onClick={props.onScanQr} title="Scan standee QR with camera" className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-teal-300 bg-white px-2.5 py-2 text-[11px] font-semibold text-teal-800 hover:bg-teal-50">
            <Camera className="h-3.5 w-3.5" />
            Scan
          </button>
        </div>
        <input value={props.receiptFooter} onChange={(e) => props.setReceiptFooter(e.target.value)} placeholder="Thermal Slip Footer Message" className={INPUT_CLS} />
        <div className="flex flex-wrap gap-4">
          <label className="flex items-center gap-1.5 text-slate-700">
            <input type="checkbox" checked={props.qrAutoFillRemarks} onChange={(e) => props.setQrAutoFillRemarks(e.target.checked)} className="accent-teal-700" />
            Auto-fill bill # in QR remarks
          </label>
          <label className="flex items-center gap-1.5 text-slate-700">
            <input type="checkbox" checked={props.useBsDates} onChange={(e) => props.setUseBsDates(e.target.checked)} className="accent-teal-700" />
            Print BS date
          </label>
        </div>
      </div>
      <div className="flex flex-col items-center justify-center rounded-xl border border-teal-200 bg-white p-3 sm:col-span-4">
        <QrCodeGraphic value={props.previewQr} size={104} label="Store Sample QR" />
        <span className="mt-1.5 text-[10px] font-medium text-slate-500">Sample NPR 100 QR</span>
      </div>
    </div>
  );
}
