"use client";

/**
 * Atomic Supplier Purchase Return modal reducing product/batch stock and Sahuji payable
 * balance cleanly for Pharmacy near-expiry returns or Clothing defective-lot returns.
 */
import { RotateCcw, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useToast } from "@/components/ui/ToastProvider";
import { apiFetch } from "@/lib/api-client";
import type { BatchItem, ProductItem, SupplierItem } from "@/lib/types";

const FIELD_CLS =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600";

export function PurchaseReturnModal({
  products,
  suppliers,
  initialProductId,
  onReturned,
  onClose,
}: {
  products: ProductItem[];
  suppliers: SupplierItem[];
  initialProductId?: string;
  onReturned: () => void;
  onClose: () => void;
}) {
  const { notify } = useToast();
  const [productId, setProductId] = useState(initialProductId || products[0]?.id || "");
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id || "");
  const [batches, setBatches] = useState<BatchItem[]>([]);
  const [batchId, setBatchId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [unitCost, setUnitCost] = useState("0");
  const [reason, setReason] = useState("Supplier return (near-expiry / defective)");
  const [saving, setSaving] = useState(false);

  const selectedProduct = products.find((p) => p.id === productId);

  useEffect(() => {
    if (!selectedProduct) return;
    setUnitCost(selectedProduct.costPrice || "0");
    void apiFetch<{ batches: BatchItem[] }>(`/products/${selectedProduct.id}/batches/`)
      .then((res) => {
        const active = res.batches.filter((b) => Number(b.quantityRemaining) > 0);
        setBatches(active);
        setBatchId(active[0]?.id || "");
      })
      .catch(() => setBatches([]));
  }, [selectedProduct]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productId) return;
    setSaving(true);
    try {
      const res = await apiFetch<{ returnedQty: string; creditValue: string }>(
        "/inventory/purchase-return/",
        {
          method: "POST",
          body: JSON.stringify({
            productId,
            supplierId: supplierId || null,
            batchId: batchId || null,
            quantity,
            unitCost,
            reason,
          }),
        },
      );
      notify(
        "success",
        "Returned to Sahuji",
        `Qty ${res.returnedQty} deducted (NPR ${res.creditValue} credit).`,
      );
      onReturned();
    } catch (err) {
      notify("error", "Purchase return failed", err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <RotateCcw className="h-4 w-4 text-amber-700" />
            Return Stock to Supplier (Sahuji)
          </h3>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:text-slate-700">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-medium text-slate-700">Product</label>
            <select value={productId} onChange={(e) => setProductId(e.target.value)} className={FIELD_CLS}>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (Stock: {Number(p.totalStock)})
                </option>
              ))}
            </select>
          </div>

          {batches.length > 0 && (
            <div>
              <label className="mb-1 block font-medium text-slate-700">Batch (Optional)</label>
              <select value={batchId} onChange={(e) => setBatchId(e.target.value)} className={FIELD_CLS}>
                <option value="">General Stock</option>
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.batchNumber} · Exp {new Date(b.expiryDate).toLocaleDateString()} (Rem {Number(b.quantityRemaining)})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="mb-1 block font-medium text-slate-700">Supplier (Deduct Payable)</label>
            <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className={FIELD_CLS}>
              <option value="">No supplier credit adjustment</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} (Payable NPR {s.payableBalance})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-medium text-slate-700">Return Qty</label>
              <input type="number" step="0.01" min="0.01" required value={quantity} onChange={(e) => setQuantity(e.target.value)} className={FIELD_CLS} />
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-700">Unit Cost (NPR)</label>
              <input type="number" step="0.01" min="0" required value={unitCost} onChange={(e) => setUnitCost(e.target.value)} className={FIELD_CLS} />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-medium text-slate-700">Reason / Remarks</label>
            <input value={reason} onChange={(e) => setReason(e.target.value)} className={FIELD_CLS} />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2 font-medium text-slate-700">
              Cancel
            </button>
            <button type="submit" disabled={saving || !productId} className="rounded-lg bg-amber-700 px-4 py-2 font-semibold text-white hover:bg-amber-800 disabled:opacity-50">
              {saving ? "Returning..." : "Confirm Purchase Return"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
