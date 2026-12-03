"use client";

/**
 * Quick 1-field modal binding a physical or camera-scanned barcode onto an
 * unbarcoded store product via PATCH /products/:id/.
 */
import { Barcode, Camera } from "lucide-react";
import { useState } from "react";
import { ModalFrame } from "@/components/ui/ModalFrame";
import { useToast } from "@/components/ui/ToastProvider";
import { WebCameraScannerModal } from "@/components/ui/WebCameraScannerModal";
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
  const [scanOpen, setScanOpen] = useState(false);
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
    <>
      <ModalFrame
        maxWidth="sm"
        title={
          <>
            <Barcode className="h-4 w-4 text-teal-700" />
            <span>Link Barcode</span>
          </>
        }
        onClose={onClose}
        footer={
          <div className="flex justify-end gap-2 text-xs">
            <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-3.5 py-2 font-medium text-slate-700">
              Cancel
            </button>
            <button type="submit" form="link-barcode-form" disabled={saving} className="rounded-lg bg-[#0f766e] px-4 py-2 font-semibold text-white hover:bg-[#115e59] disabled:opacity-50">
              {saving ? "Linking..." : "Save Barcode"}
            </button>
          </div>
        }
      >
        <p className="text-xs text-slate-600">
          Scan via camera/USB or enter barcode for <span className="font-semibold text-slate-900">{product.name}</span>.
        </p>

        <form id="link-barcode-form" onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="flex gap-1.5">
            <input
              autoFocus
              required
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              placeholder="Scan or enter barcode digits..."
              className="h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-slate-900 focus:border-teal-600 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setScanOpen(true)}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-3 text-[11px] font-semibold text-teal-800 hover:bg-teal-100"
            >
              <Camera className="h-3.5 w-3.5" />
              Scan
            </button>
          </div>
          {error && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">{error}</div>}
        </form>
      </ModalFrame>

      {scanOpen && (
        <WebCameraScannerModal
          title="Scan Item Barcode"
          onDetected={(code) => {
            setBarcode(code);
            setScanOpen(false);
          }}
          onClose={() => setScanOpen(false)}
        />
      )}
    </>
  );
}
