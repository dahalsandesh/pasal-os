"use client";

/**
 * Quick 1-field modal binding a physical barcode (typed or USB-scanned) to an
 * unbarcoded store product via PATCH /products/:id/.
 */
import { Barcode, X } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/components/ui/ToastProvider";
import { apiFetch, broadcastStoreChange } from "@/lib/api-client";
import type { ProductItem } from "@/lib/types";

export function LinkBarcodeModal({
  product,
  onLinked,
  onClose,
}: {
  product: ProductItem;
  onLinked: (updated: ProductItem) => void;
  onClose: () => void;
}) {
  const { notify } = useToast();
  const [barcode, setBarcode] = useState(product.barcode ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = barcode.trim();
    if (!clean) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await apiFetch<ProductItem>(`/products/${product.id}/`, {
        method: "PATCH",
        body: JSON.stringify({ barcode: clean }),
      });
      broadcastStoreChange("INVENTORY");
      notify("success", "Barcode linked", `${product.name} -> ${clean}`);
      onLinked(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not link barcode");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Barcode className="h-4 w-4 text-teal-700" />
            Link Barcode
          </h3>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mb-3 text-xs text-slate-600">
          Scan with your USB scanner or type a barcode for <span className="font-semibold text-slate-900">{product.name}</span>.
        </p>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <input
            autoFocus
            required
            value={barcode}
            onChange={(e) => setBarcode(e.target.value)}
            placeholder="Scan or enter barcode digits..."
            className="h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-slate-900 focus:border-teal-600 focus:outline-none"
          />
          {error && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">{error}</div>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-3.5 py-2 font-medium text-slate-700">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="rounded-lg bg-[#0f766e] px-4 py-2 font-semibold text-white hover:bg-[#115e59] disabled:opacity-50">
              {saving ? "Linking..." : "Save Barcode"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
