"use client";

/**
 * Simplified Product Create & Edit modal: quick mode requires only Name + Selling Price
 * (auto-generating SKU and defaulting opening stock cleanly), while Edit mode supports
 * linking/changing Barcode, SKU, and direct Total Stock corrections.
 */
import { ChevronDown, ChevronUp, X } from "lucide-react";
import { useState } from "react";
import { ProductThumb } from "@/components/ui/CodeGraphics";
import { useToast } from "@/components/ui/ToastProvider";
import { apiFetch, broadcastStoreChange } from "@/lib/api-client";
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
  const [sellingPrice, setSellingPrice] = useState(editingProduct?.sellingPrice ?? "");
  const [totalStock, setTotalStock] = useState(editingProduct?.totalStock ?? "10");
  const [addStockQty, setAddStockQty] = useState("0");
  const [costPrice, setCostPrice] = useState(editingProduct?.costPrice ?? "0");
  const [baseUnit, setBaseUnit] = useState(
    editingProduct?.baseUnit ?? (sector === "PHARMACY" ? "strip" : "pcs"),
  );
  const [category, setCategory] = useState(editingProduct?.category || "General");
  const [manufacturer, setManufacturer] = useState(editingProduct?.manufacturer ?? "");
  const [imageUrl, setImageUrl] = useState(editingProduct?.imageUrl ?? "");
  const [lowThreshold, setLowThreshold] = useState(editingProduct?.lowStockThreshold ?? "5");
  const [packSize, setPackSize] = useState(
    String(editingProduct?.packSize ?? (sector === "PHARMACY" ? 10 : 1)),
  );
  const [genericComposition, setGenericComposition] = useState(
    editingProduct?.genericComposition ?? "",
  );
  const [rackLocation, setRackLocation] = useState(editingProduct?.rackLocation ?? "");
  const [initialBatchNumber, setInitialBatchNumber] = useState("");
  const [initialExpiryDate, setInitialExpiryDate] = useState("");
  const [isMenuItem, setIsMenuItem] = useState(
    editingProduct ? editingProduct.isMenuItem : sector === "CAFE",
  );
  const [showAdvanced, setShowAdvanced] = useState(isEdit || sector === "PHARMACY");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const url = editingProduct ? `/products/${editingProduct.id}/` : "/products/";
      const method = editingProduct ? "PATCH" : "POST";
      const parsedTotal = Number.parseFloat(totalStock || "0") || 0;
      const parsedAdd = Number.parseFloat(addStockQty || "0") || 0;
      const finalStock = isEdit ? parsedTotal + parsedAdd : parsedTotal;

      const payload = {
        name: name.trim(),
        ...(sku.trim() ? { sku: sku.trim() } : {}),
        barcode: barcode.trim() || null,
        category: category.trim() || "General",
        baseUnit: baseUnit.trim() || "pcs",
        packSize: Math.max(1, Number.parseInt(packSize || "1", 10) || 1),
        costPrice: costPrice || "0",
        sellingPrice,
        totalStock: finalStock.toFixed(2),
        lowStockThreshold: lowThreshold || "5",
        isMenuItem,
        rackLocation: rackLocation.trim(),
        genericComposition: genericComposition.trim(),
        manufacturer: manufacturer.trim(),
        imageUrl: imageUrl.trim(),
        ...(!isEdit
          ? {
              initialBatchNumber: initialBatchNumber.trim() || undefined,
              initialExpiryDate: initialExpiryDate || undefined,
            }
          : {}),
      };

      const saved = await apiFetch<ProductItem>(url, { method, body: JSON.stringify(payload) });
      broadcastStoreChange("INVENTORY");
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
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900">
            {isEdit ? `Edit Item (${editingProduct?.sku})` : "Quick Add Product"}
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
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block font-medium text-slate-700">Product Name *</label>
              <input
                required
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Wai Wai Noodles or Jira Masino Rice"
                className={FIELD_CLS}
              />
            </div>

            <div>
              <label className="mb-1 block font-medium text-slate-700">Selling Price (NPR) *</label>
              <input
                required
                type="number"
                step="0.01"
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                placeholder="25.00"
                className={`${FIELD_CLS} font-mono tabular-nums`}
              />
            </div>

            <div>
              <label className="mb-1 block font-medium text-slate-700">
                {isEdit ? "Current Stock Count" : "Opening Stock"}
              </label>
              <input
                type="number"
                step="0.01"
                value={totalStock}
                onChange={(e) => setTotalStock(e.target.value)}
                className={`${FIELD_CLS} font-mono tabular-nums`}
              />
            </div>

            {isEdit && (
              <div className="sm:col-span-2 rounded-xl border border-teal-200 bg-teal-50/60 p-3">
                <label className="mb-1 block font-semibold text-teal-900">
                  + Add New Stock Received (Optional)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={addStockQty}
                    onChange={(e) => setAddStockQty(e.target.value)}
                    placeholder="0"
                    className={`${FIELD_CLS} font-mono tabular-nums`}
                  />
                  <span className="shrink-0 font-semibold text-teal-800">
                    New Total: {( (Number.parseFloat(totalStock || "0") || 0) + (Number.parseFloat(addStockQty || "0") || 0) ).toFixed(0)} {baseUnit}
                  </span>
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 block font-medium text-slate-700">
                Barcode (Optional — Scan or Type)
              </label>
              <input
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                placeholder="Leave blank for loose goods"
                className={`${FIELD_CLS} font-mono`}
              />
            </div>

            <div>
              <label className="mb-1 block font-medium text-slate-700">Unit</label>
              <input
                value={baseUnit}
                onChange={(e) => setBaseUnit(e.target.value)}
                placeholder="pcs / kg / strip"
                className={FIELD_CLS}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="flex items-center gap-1.5 font-semibold text-teal-800 hover:underline"
          >
            {showAdvanced ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            {showAdvanced ? "Hide Cost, SKU & Advanced Fields" : "Show Cost Price, SKU, Image & Batch Fields"}
          </button>

          {showAdvanced && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <div className="flex items-center gap-3">
                <ProductThumb imageUrl={imageUrl} name={name || "Preview"} size="md" />
                <div className="min-w-0 flex-1">
                  <label className="mb-1 block font-medium text-slate-700">Image URL (Optional)</label>
                  <input
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://... (external link saves storage)"
                    className={FIELD_CLS}
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-medium text-slate-700">Cost Price (NPR)</label>
                  <input type="number" step="0.01" value={costPrice} onChange={(e) => setCostPrice(e.target.value)} className={`${FIELD_CLS} font-mono tabular-nums`} />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">SKU (Auto if blank)</label>
                  <input value={sku} onChange={(e) => setSku(e.target.value)} placeholder="Auto-generated" className={`${FIELD_CLS} font-mono`} />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">Category</label>
                  <input value={category} onChange={(e) => setCategory(e.target.value)} className={FIELD_CLS} />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">Manufacturer / Brand</label>
                  <input value={manufacturer} onChange={(e) => setManufacturer(e.target.value)} className={FIELD_CLS} />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">Low Stock Alert At</label>
                  <input type="number" step="0.01" value={lowThreshold} onChange={(e) => setLowThreshold(e.target.value)} className={`${FIELD_CLS} font-mono`} />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">Units per Pack</label>
                  <input type="number" min="1" step="1" value={packSize} onChange={(e) => setPackSize(e.target.value)} className={FIELD_CLS} />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-medium text-slate-700">Rack / Shelf</label>
                  <input value={rackLocation} onChange={(e) => setRackLocation(e.target.value)} placeholder="Aisle 2 / Shelf B" className={FIELD_CLS} />
                </div>
              </div>

              {sector === "PHARMACY" && (
                <div className="space-y-2 border-t border-slate-200 pt-2.5">
                  <input value={genericComposition} onChange={(e) => setGenericComposition(e.target.value)} placeholder="Generic Composition (e.g. Paracetamol 500mg)" className={FIELD_CLS} />
                  {!isEdit && (
                    <div className="grid grid-cols-2 gap-2.5">
                      <input value={initialBatchNumber} onChange={(e) => setInitialBatchNumber(e.target.value)} placeholder="Batch # (Optional)" className={`${FIELD_CLS} font-mono`} />
                      <input type="date" value={initialExpiryDate} onChange={(e) => setInitialExpiryDate(e.target.value)} className={FIELD_CLS} />
                    </div>
                  )}
                </div>
              )}

              {sector === "CAFE" && (
                <label className="flex items-center gap-2 text-slate-700">
                  <input type="checkbox" checked={isMenuItem} onChange={(e) => setIsMenuItem(e.target.checked)} className="accent-teal-700" />
                  Show on Quick-Tap Cafe / Kitchen POS Grid
                </label>
              )}
            </div>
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
