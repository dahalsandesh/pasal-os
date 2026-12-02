"use client";

/**
 * Product create/edit modal adapting fields cleanly by StoreSector (Pharmacy batch/generic
 * composition/manufacturer; external image URLs to conserve R2 storage; Cafe menu toggle).
 */
import { X } from "lucide-react";
import { useState } from "react";
import { ProductThumb } from "@/components/ui/CodeGraphics";
import { useToast } from "@/components/ui/ToastProvider";
import { apiFetch } from "@/lib/api-client";
import type { ProductItem, StoreSector } from "@/lib/types";

const FIELD_CLS =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 placeholder:text-slate-400 outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600";

export function ProductCreateModal({
  sector,
  editingProduct,
  onCreated,
  onClose,
}: {
  sector: StoreSector;
  editingProduct?: ProductItem | null;
  onCreated: (p: ProductItem) => void;
  onClose: () => void;
}) {
  const { notify } = useToast();
  const isEdit = Boolean(editingProduct);
  const [name, setName] = useState(editingProduct?.name ?? "");
  const [sku, setSku] = useState(editingProduct?.sku ?? "");
  const [barcode, setBarcode] = useState(editingProduct?.barcode ?? "");
  const [category, setCategory] = useState(editingProduct?.category || "General");
  const [manufacturer, setManufacturer] = useState(editingProduct?.manufacturer ?? "");
  const [imageUrl, setImageUrl] = useState(editingProduct?.imageUrl ?? "");
  const [baseUnit, setBaseUnit] = useState(
    editingProduct?.baseUnit ?? (sector === "PHARMACY" ? "strip" : "pcs"),
  );
  const [costPrice, setCostPrice] = useState(editingProduct?.costPrice ?? "0");
  const [sellingPrice, setSellingPrice] = useState(editingProduct?.sellingPrice ?? "");
  const [totalStock, setTotalStock] = useState(editingProduct?.totalStock ?? "0");
  const [lowThreshold, setLowThreshold] = useState(editingProduct?.lowStockThreshold ?? "5");
  const [packSize, setPackSize] = useState(String(editingProduct?.packSize ?? (sector === "PHARMACY" ? 10 : 1)));
  const [genericComposition, setGenericComposition] = useState(
    editingProduct?.genericComposition ?? "",
  );
  const [rackLocation, setRackLocation] = useState(editingProduct?.rackLocation ?? "");
  const [initialBatchNumber, setInitialBatchNumber] = useState("");
  const [initialExpiryDate, setInitialExpiryDate] = useState("");
  const [isMenuItem, setIsMenuItem] = useState(
    editingProduct ? editingProduct.isMenuItem : sector === "CAFE",
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const url = editingProduct ? `/products/${editingProduct.id}/` : "/products/";
      const method = editingProduct ? "PATCH" : "POST";
      const payload = editingProduct
        ? {
            name: name.trim(),
            category: category.trim() || "General",
            baseUnit: baseUnit.trim() || "pcs",
            packSize: Math.max(1, Number.parseInt(packSize || "1", 10) || 1),
            costPrice,
            sellingPrice,
            lowStockThreshold: lowThreshold,
            isMenuItem,
            rackLocation: rackLocation.trim(),
            genericComposition: genericComposition.trim(),
            manufacturer: manufacturer.trim(),
            imageUrl: imageUrl.trim(),
          }
        : {
            name: name.trim(),
            sku: sku.trim(),
            barcode: barcode.trim() || null,
            category: category.trim() || "General",
            baseUnit: baseUnit.trim() || "pcs",
            packSize: Math.max(1, Number.parseInt(packSize || "1", 10) || 1),
            costPrice,
            sellingPrice,
            totalStock,
            lowStockThreshold: lowThreshold,
            isMenuItem,
            rackLocation: rackLocation.trim(),
            genericComposition: genericComposition.trim(),
            manufacturer: manufacturer.trim(),
            imageUrl: imageUrl.trim(),
            initialBatchNumber: initialBatchNumber.trim() || undefined,
            initialExpiryDate: initialExpiryDate || undefined,
          };
      const saved = await apiFetch<ProductItem>(url, { method, body: JSON.stringify(payload) });
      notify("success", isEdit ? "Product updated" : "Product saved", saved.name);
      onCreated(saved);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Save failed";
      setError(msg);
      notify("error", "Could not save product", msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900">
            {isEdit ? `Edit Product (${editingProduct?.sku})` : "Add Product to Inventory"}
          </h3>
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
          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <ProductThumb imageUrl={imageUrl} name={name || "Preview"} size="md" />
            <div className="min-w-0 flex-1">
              <label className="mb-1 block font-medium text-slate-700">Product Image URL</label>
              <input
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://... (external URL saves R2 bucket storage)"
                className={FIELD_CLS}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium text-slate-700">Product Name</label>
              <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Wai Wai Noodles" className={FIELD_CLS} />
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-700">SKU Code</label>
              <input required disabled={isEdit} value={sku} onChange={(e) => setSku(e.target.value)} placeholder="MED-101" className={`${FIELD_CLS} font-mono disabled:bg-slate-100`} />
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-700">Barcode (Optional)</label>
              <input disabled={isEdit} value={barcode} onChange={(e) => setBarcode(e.target.value)} placeholder="890..." className={`${FIELD_CLS} font-mono disabled:bg-slate-100`} />
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-700">Manufacturer / Brand</label>
              <input value={manufacturer} onChange={(e) => setManufacturer(e.target.value)} placeholder="Deurali-Janta / CG" className={FIELD_CLS} />
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-700">Category</label>
              <input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="General" className={FIELD_CLS} />
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-700">Base Unit</label>
              <input value={baseUnit} onChange={(e) => setBaseUnit(e.target.value)} placeholder="pcs / strip" className={FIELD_CLS} />
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-700">Cost Price (NPR)</label>
              <input required type="number" step="0.01" value={costPrice} onChange={(e) => setCostPrice(e.target.value)} className={`${FIELD_CLS} font-mono tabular-nums`} />
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-700">Selling Price (NPR)</label>
              <input required type="number" step="0.01" value={sellingPrice} onChange={(e) => setSellingPrice(e.target.value)} placeholder="25.00" className={`${FIELD_CLS} font-mono tabular-nums`} />
            </div>
            {!isEdit && (
              <div>
                <label className="mb-1 block font-medium text-slate-700">Opening Stock</label>
                <input type="number" step="0.01" value={totalStock} onChange={(e) => setTotalStock(e.target.value)} className={`${FIELD_CLS} font-mono tabular-nums`} />
              </div>
            )}
            <div>
              <label className="mb-1 block font-medium text-slate-700">Low Stock Alert At</label>
              <input type="number" step="0.01" value={lowThreshold} onChange={(e) => setLowThreshold(e.target.value)} className={`${FIELD_CLS} font-mono tabular-nums`} />
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-700">Units per Pack</label>
              <input type="number" min="1" step="1" value={packSize} onChange={(e) => setPackSize(e.target.value)} className={`${FIELD_CLS} tabular-nums`} />
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-700">Rack / Shelf</label>
              <input value={rackLocation} onChange={(e) => setRackLocation(e.target.value)} placeholder="Aisle 2 / Shelf B" className={FIELD_CLS} />
            </div>
          </div>

          {sector === "PHARMACY" && (
            <div className="space-y-2.5 rounded-xl border border-teal-200 bg-teal-50/50 p-3.5">
              <div className="font-semibold text-teal-800">Pharmacy Composition &amp; FEFO Batch</div>
              <input value={genericComposition} onChange={(e) => setGenericComposition(e.target.value)} placeholder="Generic Composition (e.g. Paracetamol 500mg)" className={FIELD_CLS} />
              {!isEdit && (
                <div className="grid grid-cols-2 gap-2.5">
                  <input value={initialBatchNumber} onChange={(e) => setInitialBatchNumber(e.target.value)} placeholder="Initial Batch #" className={`${FIELD_CLS} font-mono`} />
                  <input type="date" value={initialExpiryDate} onChange={(e) => setInitialExpiryDate(e.target.value)} className={FIELD_CLS} />
                </div>
              )}
            </div>
          )}

          {sector === "CAFE" && (
            <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-700">
              <input type="checkbox" checked={isMenuItem} onChange={(e) => setIsMenuItem(e.target.checked)} className="accent-teal-700" />
              Show on Quick-Tap Cafe / Kitchen POS Grid
            </label>
          )}

          {error && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">{error}</div>}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-medium text-slate-700 hover:bg-slate-50">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="rounded-lg bg-[#0f766e] px-5 py-2 font-semibold text-white hover:bg-[#115e59] disabled:opacity-50">
              {saving ? "Saving..." : isEdit ? "Update Product" : "Save Product"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
