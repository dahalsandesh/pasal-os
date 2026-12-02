"use client";

/**
 * Dynamic Store Settings, Payment QR setup, R2 storage policy readout, and
 * staff onboarding modal guarded cleanly for Store Owners.
 */
import { Camera, HardDrive, QrCode, Settings, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { StoreFeaturesPanel } from "@/components/layout/StoreFeaturesPanel";
import { StoreTeamSection } from "@/components/layout/StoreTeamSection";
import { QrCodeGraphic } from "@/components/ui/CodeGraphics";
import { useToast } from "@/components/ui/ToastProvider";
import { WebCameraScannerModal } from "@/components/ui/WebCameraScannerModal";
import { apiFetch, loadStoredSession, saveStoredSession } from "@/lib/api-client";
import { buildDynamicPaymentQrPayload } from "@/lib/qr-barcode";
import type { StoreSector, StoreSettingsResponse, StoreSummary } from "@/lib/types";

const INPUT_CLS =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600";

export function StoreSettingsModal({
  activeStore,
  onSaved,
  onClose,
}: {
  activeStore: StoreSummary;
  onSaved: (updatedStore: StoreSummary) => void;
  onClose: () => void;
}) {
  const { notify } = useToast();
  const [data, setData] = useState<StoreSettingsResponse | null>(null);
  const [name, setName] = useState(activeStore.storeName);
  const [sector, setSector] = useState<StoreSector>(activeStore.sector);
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [panNumber, setPanNumber] = useState(activeStore.panNumber || "");
  const [vatEnabled, setVatEnabled] = useState(Boolean(activeStore.vatEnabled));
  const [useBsDates, setUseBsDates] = useState(activeStore.useBsDates);
  const [qrProviderLabel, setQrProviderLabel] = useState(
    activeStore.qrProviderLabel || "Fonepay / NepalQR",
  );
  const [qrMerchantCode, setQrMerchantCode] = useState(activeStore.qrMerchantCode || "");
  const [bankName, setBankName] = useState(activeStore.bankName || "");
  const [bankAccountName, setBankAccountName] = useState(activeStore.bankAccountName || "");
  const [bankAccountNumber, setBankAccountNumber] = useState(activeStore.bankAccountNumber || "");
  const [qrAutoFillRemarks, setQrAutoFillRemarks] = useState(
    activeStore.qrAutoFillRemarks ?? true,
  );
  const [simpleMode, setSimpleMode] = useState(activeStore.simpleMode ?? true);
  const [enableWholesale, setEnableWholesale] = useState(
    Boolean(activeStore.enableWholesale || activeStore.sector === "CLOTHING" || activeStore.sector === "STATIONERY"),
  );
  const [enableBatchExpiry, setEnableBatchExpiry] = useState(
    Boolean(activeStore.enableBatchExpiry || activeStore.sector === "PHARMACY"),
  );
  const [enableStaffRoles, setEnableStaffRoles] = useState(Boolean(activeStore.enableStaffRoles));
  const [scanningQr, setScanningQr] = useState(false);
  const [receiptFooter, setReceiptFooter] = useState(
    activeStore.receiptFooter || "Thank you for visiting!",
  );
  const [saving, setSaving] = useState(false);

  const loadSettings = useCallback(async () => {
    try {
      const res = await apiFetch<StoreSettingsResponse>("/store/settings/");
      setData(res);
      setName(res.store.name);
      setSector(res.store.sector);
      setPhone(res.store.phone);
      setAddress(res.store.address);
      setPanNumber(res.store.panNumber || "");
      setVatEnabled(Boolean(res.store.vatEnabled));
      setUseBsDates(res.store.useBsDates);
      setQrProviderLabel(res.store.qrProviderLabel || "Fonepay / NepalQR");
      setQrMerchantCode(res.store.qrMerchantCode || "");
      setBankName(res.store.bankName || "");
      setBankAccountName(res.store.bankAccountName || "");
      setBankAccountNumber(res.store.bankAccountNumber || "");
      setQrAutoFillRemarks(res.store.qrAutoFillRemarks ?? true);
      setSimpleMode(res.store.simpleMode ?? true);
      setEnableWholesale(Boolean(res.store.enableWholesale));
      setEnableBatchExpiry(Boolean(res.store.enableBatchExpiry));
      setEnableStaffRoles(Boolean(res.store.enableStaffRoles));
      setReceiptFooter(res.store.receiptFooter || "");
    } catch (err) {
      notify("error", "Settings unavailable", err instanceof Error ? err.message : undefined);
    }
  }, [notify]);

  useEffect(() => {
    void loadSettings();
  }, [activeStore.storeId, loadSettings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch<{ store: StoreSettingsResponse["store"] }>("/store/settings/", {
        method: "PATCH",
        body: JSON.stringify({
          name: name.trim(),
          sector,
          phone: phone.trim(),
          address: address.trim(),
          panNumber: panNumber.trim(),
          vatEnabled,
          useBsDates,
          qrProviderLabel: qrProviderLabel.trim() || "Fonepay / NepalQR",
          qrMerchantCode: qrMerchantCode.trim(),
          bankName: bankName.trim(),
          bankAccountName: bankAccountName.trim(),
          bankAccountNumber: bankAccountNumber.trim(),
          qrAutoFillRemarks,
          simpleMode,
          enableWholesale,
          enableBatchExpiry,
          enableStaffRoles,
          receiptFooter: receiptFooter.trim(),
        }),
      });
      const session = loadStoredSession();
      const nextStore: StoreSummary = {
        ...activeStore,
        storeName: res.store.name,
        sector: res.store.sector,
        useBsDates: res.store.useBsDates,
        panNumber: res.store.panNumber,
        vatEnabled: res.store.vatEnabled,
        taxDisclaimer: res.store.taxDisclaimer,
        qrMerchantCode: res.store.qrMerchantCode,
        qrProviderLabel: res.store.qrProviderLabel,
        bankName: res.store.bankName,
        bankAccountName: res.store.bankAccountName,
        bankAccountNumber: res.store.bankAccountNumber,
        qrAutoFillRemarks: res.store.qrAutoFillRemarks,
        simpleMode: res.store.simpleMode,
        enableWholesale: res.store.enableWholesale,
        enableBatchExpiry: res.store.enableBatchExpiry,
        enableStaffRoles: res.store.enableStaffRoles,
        receiptFooter: res.store.receiptFooter,
      };
      if (session) {
        saveStoredSession({
          ...session,
          stores: session.stores.map((s) => (s.storeId === activeStore.storeId ? nextStore : s)),
        });
      }
      notify("success", "Store settings updated", "QR merchant code & slip formatting saved");
      onSaved(nextStore);
    } catch (err) {
      notify("error", "Save failed", err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const previewQr = buildDynamicPaymentQrPayload({
    storeName: name,
    merchantCode: qrMerchantCode,
    providerLabel: qrProviderLabel,
    bankAccountNumber,
    autoFillRemarks: qrAutoFillRemarks,
    amountNpr: 100,
    reference: "PREVIEW",
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <Settings className="h-4 w-4 text-teal-700" />
            Store Configuration &amp; Payment QR
          </h3>
          <button type="button" onClick={onClose} aria-label="Close settings" className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSaveSettings} className="space-y-4 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium text-slate-700">Store Name</label>
              <input required value={name} onChange={(e) => setName(e.target.value)} className={INPUT_CLS} />
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-700">Business Sector</label>
              <select value={sector} onChange={(e) => setSector(e.target.value as StoreSector)} className={INPUT_CLS}>
                <option value="GENERAL">General Retail</option>
                <option value="GROCERY">Kirana / Grocery</option>
                <option value="PHARMACY">Pharmacy / Medical</option>
                <option value="CLOTHING">Clothing &amp; Wholesale</option>
                <option value="STATIONERY">Stationery &amp; Books</option>
                <option value="LIQUOR">Liquor Store</option>
                {sector === "CAFE" && <option value="CAFE">Cafe (Legacy)</option>}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-700">Phone</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className={INPUT_CLS} />
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-700">Address</label>
              <input value={address} onChange={(e) => setAddress(e.target.value)} className={INPUT_CLS} />
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-700">PAN Number (Optional)</label>
              <input value={panNumber} onChange={(e) => setPanNumber(e.target.value)} placeholder="601234567" className={`${INPUT_CLS} font-mono`} />
            </div>
            <label className="flex items-center gap-2 self-end pb-2 text-slate-700">
              <input type="checkbox" checked={vatEnabled} onChange={(e) => setVatEnabled(e.target.checked)} className="accent-teal-700" />
              VAT Registered (13% VAT split on receipts)
            </label>
          </div>

          <div className="grid gap-4 rounded-xl border border-teal-200 bg-teal-50/40 p-4 sm:grid-cols-12">
            <div className="space-y-2 sm:col-span-8">
              <div className="flex items-center gap-1.5 font-semibold text-teal-900">
                <QrCode className="h-4 w-4 text-teal-700" />
                Dynamic Bank &amp; Fonepay / NepalQR Setup
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <input value={qrProviderLabel} onChange={(e) => setQrProviderLabel(e.target.value)} placeholder="Channel (Fonepay / NepalPay)" className={INPUT_CLS} />
                <input value={bankName} onChange={(e) => setBankName(e.target.value)} placeholder="Bank / Wallet (e.g. Nabil Bank)" className={INPUT_CLS} />
                <input value={bankAccountName} onChange={(e) => setBankAccountName(e.target.value)} placeholder="Account Holder Name" className={INPUT_CLS} />
                <input value={bankAccountNumber} onChange={(e) => setBankAccountNumber(e.target.value)} placeholder="Account No / Wallet ID" className={`${INPUT_CLS} font-mono`} />
              </div>
              <div className="flex gap-1.5">
                <input value={qrMerchantCode} onChange={(e) => setQrMerchantCode(e.target.value)} placeholder="Paste official Fonepay/NepalPay EMVCo QR (000201...) or scan standee" className={`${INPUT_CLS} font-mono`} />
                <button type="button" onClick={() => setScanningQr(true)} title="Scan standee QR with camera" className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-teal-300 bg-white px-2.5 py-2 text-[11px] font-semibold text-teal-800 hover:bg-teal-50">
                  <Camera className="h-3.5 w-3.5" />
                  Scan
                </button>
              </div>
              <input value={receiptFooter} onChange={(e) => setReceiptFooter(e.target.value)} placeholder="Thermal Slip Footer Message" className={INPUT_CLS} />
              <div className="flex flex-wrap gap-4">
                <label className="flex items-center gap-1.5 text-slate-700">
                  <input type="checkbox" checked={qrAutoFillRemarks} onChange={(e) => setQrAutoFillRemarks(e.target.checked)} className="accent-teal-700" />
                  Auto-fill bill # in QR remarks
                </label>
                <label className="flex items-center gap-1.5 text-slate-700">
                  <input type="checkbox" checked={useBsDates} onChange={(e) => setUseBsDates(e.target.checked)} className="accent-teal-700" />
                  Print BS date
                </label>
              </div>
            </div>
            <div className="flex flex-col items-center justify-center rounded-xl border border-teal-200 bg-white p-3 sm:col-span-4">
              <QrCodeGraphic value={previewQr} size={104} label="Store Sample QR" />
              <span className="mt-1.5 text-[10px] font-medium text-slate-500">Sample NPR 100 QR</span>
            </div>
          </div>

          <StoreFeaturesPanel
            simpleMode={simpleMode}
            enableWholesale={enableWholesale}
            enableBatchExpiry={enableBatchExpiry}
            enableStaffRoles={enableStaffRoles}
            onSimpleMode={setSimpleMode}
            onEnableWholesale={setEnableWholesale}
            onEnableBatchExpiry={setEnableBatchExpiry}
            onEnableStaffRoles={setEnableStaffRoles}
          />

          {data?.storage && !simpleMode && (
            <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-600">
              <HardDrive className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
              <div>
                <span className="font-semibold text-slate-800">Image Storage Policy ({data.storage.bucket} · {data.storage.region.toUpperCase()}):</span> External manufacturer/CDN URLs are prioritized on products to conserve bucket storage.
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button type="submit" disabled={saving} className="rounded-lg bg-[#0f766e] px-5 py-2 font-semibold text-white hover:bg-[#115e59] disabled:opacity-50">
              {saving ? "Saving..." : "Save Store Settings"}
            </button>
          </div>
        </form>

        {enableStaffRoles && <StoreTeamSection members={data?.members ?? []} onAdded={() => void loadSettings()} />}
      </div>
      {scanningQr && (
        <WebCameraScannerModal
          title="Scan Shop Fonepay / Bank QR"
          subtitle="Hold your shop standee QR in front of the iPhone, Mac, or webcam."
          onDetected={(code) => {
            setQrMerchantCode(code);
            setScanningQr(false);
            notify("success", "Standee QR captured", "Save Store Settings to apply.");
          }}
          onClose={() => setScanningQr(false)}
        />
      )}
    </div>
  );
}
