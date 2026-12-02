"use client";

/**
 * Purchase / Stock-In modal supporting pre-selected row restocking, searchable product
 * lookup, supplier credit logging, and optional Pharmacy FEFO batch details.
 */
import { X } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/components/ui/ToastProvider";
import { apiFetch, broadcastStoreChange } from "@/lib/api-client";
import type { PaymentMethod, ProductItem, StoreSector, SupplierItem } from "@/lib/types";

const FIELD_CLS =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 placeholder:text-slate-400 outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600";

export function QuickStockInModal({
  sector,
  enableBatchExpiry = false,
  products,
  suppliers,
  initialProductId,
  onSuccess,
  onClose,
}: {
  sector: StoreSector;
  enableBatchExpiry?: boolean;
  products: ProductItem[];
  suppliers: SupplierItem[];
  initialProductId?: string;
  onSuccess: () => void;
  onClose: () => void;
}) {
  const { notify } = useToast();
  const startingProduct =
    products.find((p) => p.id === initialProductId) ?? products[0] ?? null;

  const [filterText, setFilterText] = useState("");
  const [productId, setProductId] = useState(startingProduct?.id ?? "");
  const [supplierId, setSupplierId] = useState("");
  const [quantity, setQuantity] = useState("10");
  const [unitCost, setUnitCost] = useState(startingProduct?.costPrice ?? "0");
  const [paidAmount, setPaidAmount] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CREDIT_UDHARO");
  const [referenceNo, setReferenceNo] = useState("");
  const [batchNumber, setBatchNumber] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const visibleProducts = products.filter((p) => {
    if (!filterText.trim()) return true;
    const q = filterText.trim().toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      (p.barcode?.toLowerCase().includes(q) ?? false)
    );
  });

  const handleSelectProduct = (nextId: string) => {
    setProductId(nextId);
    const match = products.find((p) => p.id === nextId);
    if (match?.costPrice) {
      setUnitCost(match.costPrice);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await apiFetch("/stock-in/", {
        method: "POST",
        body: JSON.stringify({
          supplierId: supplierId || null,
          referenceNo: referenceNo.trim() || undefined,
          paidAmount,
          paymentMethod,
          items: [
            {
              productId,
              quantity,
              unitCost: unitCost || "0",
              batchNumber: batchNumber.trim() || undefined,
              expiryDate: expiryDate || undefined,
            },
          ],
        }),
      });
      broadcastStoreChange("INVENTORY");
      notify("success", "Stock-In logged", `Added ${quantity} units to inventory`);
      onSuccess();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Stock-in failed";
      setError(msg);
      notify("error", "Stock-In failed", msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900">Record Stock-In / Receive</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div>
            <label className="mb-1 block font-medium text-slate-700">Product</label>
            {!initialProductId && products.length > 6 && (
              <input
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder="Quick filter products..."
                className={`${FIELD_CLS} mb-1.5`}
              />
            )}
            <select
              required
              value={productId}
              onChange={(e) => handleSelectProduct(e.target.value)}
              className={FIELD_CLS}
            >
              {visibleProducts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — Now: {Number(p.totalStock)} {p.baseUnit}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block font-medium text-slate-700">Supplier / Sahuji</label>
            <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className={FIELD_CLS}>
              <option value="">No Supplier (Opening / Misc Stock)</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-medium text-slate-700">Quantity Added *</label>
              <input required autoFocus type="number" step="0.01" value={quantity} onChange={(e) => setQuantity(e.target.value)} className={`${FIELD_CLS} font-mono tabular-nums`} />
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-700">Unit Cost (NPR)</label>
              <input required type="number" step="0.01" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} className={`${FIELD_CLS} font-mono tabular-nums`} />
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-700">Paid Now (NPR)</label>
              <input type="number" step="0.01" value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} className={`${FIELD_CLS} font-mono tabular-nums`} />
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-700">Settlement</label>
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)} className={FIELD_CLS}>
                <option value="CREDIT_UDHARO">Balance Due (Khata)</option>
                <option value="CASH">Cash Paid</option>
                <option value="QR_DIGITAL">Bank / QR Paid</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block font-medium text-slate-700">Supplier Bill No</label>
            <input value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} placeholder="Optional invoice number" className={FIELD_CLS} />
          </div>

          {(sector === "PHARMACY" || enableBatchExpiry) && (
            <div className="space-y-2 rounded-xl border border-teal-200 bg-teal-50/50 p-3">
              <div className="text-[11px] font-medium text-teal-900">
                FEFO Batch &amp; Expiry Tracking (Optional)
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <input value={batchNumber} onChange={(e) => setBatchNumber(e.target.value)} placeholder="Batch #" className={`${FIELD_CLS} font-mono`} />
                <input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} className={FIELD_CLS} />
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-medium text-slate-700 hover:bg-slate-50">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !productId}
              className="rounded-lg bg-[#0f766e] px-5 py-2 font-semibold text-white hover:bg-[#115e59] disabled:opacity-50"
            >
              {saving ? "Recording..." : "Add Stock"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
