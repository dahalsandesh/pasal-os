"use client";

/**
 * Dynamic Store Settings, Payment QR setup, R2 storage policy readout, and
 * staff onboarding modal guarded cleanly for Store Owners.
 */
import { HardDrive, QrCode, Settings, UserPlus, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { QrCodeGraphic } from "@/components/ui/CodeGraphics";
import { useToast } from "@/components/ui/ToastProvider";
import { apiFetch, loadStoredSession, saveStoredSession } from "@/lib/api-client";
import { buildDynamicPaymentQrPayload } from "@/lib/qr-barcode";
import type { MemberRole, StoreSector, StoreSettingsResponse, StoreSummary } from "@/lib/types";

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
  const [receiptFooter, setReceiptFooter] = useState(
    activeStore.receiptFooter || "Thank you for visiting!",
  );
  const [staffEmail, setStaffEmail] = useState("");
  const [staffName, setStaffName] = useState("");
  const [staffPassword, setStaffPassword] = useState("");
  const [staffRole, setStaffRole] = useState<MemberRole>("CASHIER");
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

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/store/members/", {
        method: "POST",
        body: JSON.stringify({
          email: staffEmail.trim(),
          name: staffName.trim(),
          password: staffPassword,
          role: staffRole,
        }),
      });
      notify("success", "Staff member added", `${staffEmail.trim()} (${staffRole})`);
      setStaffEmail("");
      setStaffName("");
      setStaffPassword("");
      void loadSettings();
    } catch (err) {
      notify("error", "Could not add staff", err instanceof Error ? err.message : undefined);
    }
  };

  const previewQr = buildDynamicPaymentQrPayload({
    storeName: name,
    merchantCode: qrMerchantCode,
    providerLabel: qrProviderLabel,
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
                <option value="GENERAL">General Store</option>
                <option value="PHARMACY">Pharmacy / Medical</option>
                <option value="GROCERY">Kirana / Grocery</option>
                <option value="CAFE">Cafe / Kitchen</option>
                <option value="LIQUOR">Liquor Store</option>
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
            <div className="space-y-2.5 sm:col-span-8">
              <div className="flex items-center gap-1.5 font-semibold text-teal-900">
                <QrCode className="h-4 w-4 text-teal-700" />
                Dynamic Counter Payment QR
              </div>
              <input value={qrProviderLabel} onChange={(e) => setQrProviderLabel(e.target.value)} placeholder="Fonepay / NepalQR / eSewa" className={INPUT_CLS} />
              <input value={qrMerchantCode} onChange={(e) => setQrMerchantCode(e.target.value)} placeholder="Merchant Code or Base QR ID (e.g. NPQR:PASAL-KTM)" className={`${INPUT_CLS} font-mono`} />
              <input value={receiptFooter} onChange={(e) => setReceiptFooter(e.target.value)} placeholder="Thermal Slip Footer Message" className={INPUT_CLS} />
              <label className="flex items-center gap-2 text-slate-700">
                <input type="checkbox" checked={useBsDates} onChange={(e) => setUseBsDates(e.target.checked)} className="accent-teal-700" />
                Print Bikram Sambat (BS) date on receipts
              </label>
            </div>
            <div className="flex flex-col items-center justify-center rounded-xl border border-teal-200 bg-white p-3 sm:col-span-4">
              <QrCodeGraphic value={previewQr} size={104} label="Store Sample QR" />
              <span className="mt-1.5 text-[10px] font-medium text-slate-500">Sample NPR 100 QR</span>
            </div>
          </div>

          {data?.storage && (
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

        <div className="mt-6 border-t border-slate-200 pt-5 text-xs">
          <div className="mb-3 flex items-center gap-1.5 font-semibold text-slate-900">
            <UserPlus className="h-4 w-4 text-teal-700" />
            Store Team ({data?.members.length ?? 0})
          </div>
          {data?.members && data.members.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-2">
              {data.members.map((m) => (
                <span
                  key={m.id}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-700"
                >
                  {m.user.name} <span className="font-semibold text-teal-700">({m.role})</span>
                </span>
              ))}
            </div>
          )}
          <form onSubmit={handleAddStaff} className="grid gap-2 sm:grid-cols-4">
            <input required type="email" value={staffEmail} onChange={(e) => setStaffEmail(e.target.value)} placeholder="Staff email" className={INPUT_CLS} />
            <input required value={staffName} onChange={(e) => setStaffName(e.target.value)} placeholder="Name" className={INPUT_CLS} />
            <input required type="password" minLength={6} value={staffPassword} onChange={(e) => setStaffPassword(e.target.value)} placeholder="Password" className={INPUT_CLS} />
            <div className="flex gap-1.5">
              <select value={staffRole} onChange={(e) => setStaffRole(e.target.value as MemberRole)} className={INPUT_CLS}>
                <option value="CASHIER">Cashier (POS &amp; Shifts)</option>
                <option value="INVENTORY">Inventory (Stock &amp; Batches)</option>
                <option value="ACCOUNTANT">Accountant (Reports &amp; Audit)</option>
                <option value="MANAGER">Manager (Full Ops)</option>
                <option value="OWNER">Owner</option>
              </select>
              <button type="submit" className="shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold text-slate-800 hover:bg-slate-50">
                Add
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
