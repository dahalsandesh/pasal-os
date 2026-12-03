"use client";

/**
 * Dynamic Store Settings, Payment QR setup, R2 storage policy readout, and
 * staff onboarding modal guarded cleanly for Store Owners.
 */
import { HardDrive, Settings } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { StoreFeaturesPanel } from "@/components/layout/StoreFeaturesPanel";
import { StoreQrSettingsCard } from "@/components/layout/StoreQrSettingsCard";
import { StoreTeamSection } from "@/components/layout/StoreTeamSection";
import { ModalFrame } from "@/components/ui/ModalFrame";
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
    <>
      <ModalFrame
        maxWidth="2xl"
        title={
          <>
            <Settings className="h-4 w-4 text-teal-700" />
            <span>Store Configuration &amp; Payment QR</span>
          </>
        }
        closeLabel="Close settings"
        footer={
          <div className="flex justify-end gap-2 text-xs">
            <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-medium text-slate-700 hover:bg-slate-50">
              Close
            </button>
            <button type="submit" form="store-settings-form" disabled={saving} className="rounded-lg bg-[#0f766e] px-5 py-2 font-semibold text-white hover:bg-[#115e59] disabled:opacity-50">
              {saving ? "Saving..." : "Save Store Settings"}
            </button>
          </div>
        }
        onClose={onClose}
      >
        <form id="store-settings-form" onSubmit={handleSaveSettings} className="space-y-4 text-xs">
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

          <StoreQrSettingsCard
            qrProviderLabel={qrProviderLabel}
            setQrProviderLabel={setQrProviderLabel}
            bankName={bankName}
            setBankName={setBankName}
            bankAccountName={bankAccountName}
            setBankAccountName={setBankAccountName}
            bankAccountNumber={bankAccountNumber}
            setBankAccountNumber={setBankAccountNumber}
            qrMerchantCode={qrMerchantCode}
            setQrMerchantCode={setQrMerchantCode}
            receiptFooter={receiptFooter}
            setReceiptFooter={setReceiptFooter}
            qrAutoFillRemarks={qrAutoFillRemarks}
            setQrAutoFillRemarks={setQrAutoFillRemarks}
            useBsDates={useBsDates}
            setUseBsDates={setUseBsDates}
            previewQr={previewQr}
            onScanQr={() => setScanningQr(true)}
          />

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
        </form>

        {enableStaffRoles && <StoreTeamSection members={data?.members ?? []} onAdded={() => void loadSettings()} />}
      </ModalFrame>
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
    </>
  );
}
