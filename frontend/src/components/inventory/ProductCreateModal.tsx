"use client";

/**
 * Single-scroll Product Create & Edit modal with direct camera/gallery photo capture,
 * inline barcode webcam scanner, and collapsible advanced batch/wholesale pricing fields.
 */
import { Camera, ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";
import { ProductAdvancedFields } from "@/components/inventory/ProductAdvancedFields";
import { ImagePickerField } from "@/components/ui/ImagePickerField";
import { ModalFrame } from "@/components/ui/ModalFrame";
import { useToast } from "@/components/ui/ToastProvider";
import { WebCameraScannerModal } from "@/components/ui/WebCameraScannerModal";
import { apiFetch, broadcastStoreChange } from "@/lib/api-client";
import type { ProductItem, StoreSector } from "@/lib/types";

const FIELD_CLS =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 placeholder:text-slate-400 outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600";

export function ProductCreateModal({
  sector,
  enableBatchExpiry = false,
  editingProduct,
  initialBarcode = "",
  onCreated,
  onClose,
}: {
  sector: StoreSector;
  enableBatchExpiry?: boolean;
  editingProduct?: ProductItem | null;
  initialBarcode?: string;
  onCreated: (p: ProductItem) => void;
  onClose: () => void;
}) {
  const { notify } = useToast();
  const isEdit = Boolean(editingProduct);
  const [name, setName] = useState(editingProduct?.name ?? "");
  const [sku, setSku] = useState(editingProduct?.sku ?? "");
  const [barcode, setBarcode] = useState(editingProduct?.barcode ?? initialBarcode);
  const [sellingPrice, setSellingPrice] = useState(editingProduct?.sellingPrice ?? "");
  const [totalStock, setTotalStock] = useState(editingProduct?.totalStock ?? "10");
  const [addStockQty, setAddStockQty] = useState("0");
  const [costPrice, setCostPrice] = useState(editingProduct?.costPrice ?? "0");
  const [wholesalePrice, setWholesalePrice] = useState(editingProduct?.wholesalePrice ?? "");
  const [variant, setVariant] = useState(editingProduct?.variant ?? "");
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
  const isWholesaleSector = sector === "CLOTHING" || sector === "STATIONERY";
  const [showAdvanced, setShowAdvanced] = useState(
    isEdit || sector === "PHARMACY" || enableBatchExpiry || isWholesaleSector,
  );
  const [scanOpen, setScanOpen] = useState(false);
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
        wholesalePrice: wholesalePrice.trim() || null,
        variant: variant.trim(),
        totalStock: finalStock.toFixed(2),
        lowStockThreshold: lowThreshold || "5",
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
    <>
      <ModalFrame
        maxWidth="lg"
        title={isEdit ? `Edit Item (${editingProduct?.sku})` : "Add New Product"}
        onClose={onClose}
        footer={
          <div className="flex justify-end gap-2 text-xs">
            <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-medium text-slate-700 hover:bg-slate-50">
              Cancel
            </button>
            <button type="submit" form="product-create-form" disabled={saving} className="rounded-lg bg-[#0f766e] px-5 py-2 font-semibold text-white hover:bg-[#115e59] disabled:opacity-50">
              {saving ? "Saving..." : isEdit ? "Update Product" : "Save Product"}
            </button>
          </div>
        }
      >
        <form id="product-create-form" onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <ImagePickerField label={name} value={imageUrl} onChange={setImageUrl} />

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block font-medium text-slate-700">Product Name *</label>
              <input required autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Wai Wai Noodles or Jira Masino Rice" className={FIELD_CLS} />
            </div>

            <div>
              <label className="mb-1 block font-medium text-slate-700">Selling Price (NPR) *</label>
              <input required type="number" step="0.01" value={sellingPrice} onChange={(e) => setSellingPrice(e.target.value)} placeholder="25.00" className={`${FIELD_CLS} font-mono tabular-nums`} />
            </div>

            <div>
              <label className="mb-1 block font-medium text-slate-700">
                {isEdit ? "Current Stock Count" : "Opening Stock"}
              </label>
              <input type="number" step="0.01" value={totalStock} onChange={(e) => setTotalStock(e.target.value)} className={`${FIELD_CLS} font-mono tabular-nums`} />
            </div>

            {isEdit && (
              <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-3 sm:col-span-2">
                <label className="mb-1 block font-semibold text-teal-900">+ Add New Stock Received (Optional)</label>
                <div className="flex items-center gap-2">
                  <input type="number" step="0.01" min="0" value={addStockQty} onChange={(e) => setAddStockQty(e.target.value)} placeholder="0" className={`${FIELD_CLS} font-mono tabular-nums`} />
                  <span className="shrink-0 font-semibold text-teal-800">
                    New Total: {((Number.parseFloat(totalStock || "0") || 0) + (Number.parseFloat(addStockQty || "0") || 0)).toFixed(0)} {baseUnit}
                  </span>
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 block font-medium text-slate-700">Barcode (Optional)</label>
              <div className="flex gap-1.5">
                <input value={barcode} onChange={(e) => setBarcode(e.target.value)} placeholder="Scan or blank for loose" className={`${FIELD_CLS} font-mono`} />
                <button type="button" onClick={() => setScanOpen(true)} title="Scan barcode via camera" className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 text-[11px] font-semibold text-teal-800 hover:bg-teal-100">
                  <Camera className="h-3.5 w-3.5" />
                  Scan
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block font-medium text-slate-700">Unit</label>
              <input value={baseUnit} onChange={(e) => setBaseUnit(e.target.value)} placeholder="pcs / kg / strip" className={FIELD_CLS} />
            </div>
          </div>

          <button type="button" onClick={() => setShowAdvanced((v) => !v)} className="flex items-center gap-1.5 font-semibold text-teal-800 hover:underline">
            {showAdvanced ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            {showAdvanced ? "Hide Cost, SKU, Wholesale & Batch Fields" : "Show Cost, SKU, Wholesale & Batch Fields"}
          </button>

          {showAdvanced && (
            <ProductAdvancedFields
              sector={sector}
              enableBatchExpiry={enableBatchExpiry}
              isEdit={isEdit}
              wholesalePrice={wholesalePrice}
              setWholesalePrice={setWholesalePrice}
              variant={variant}
              setVariant={setVariant}
              costPrice={costPrice}
              setCostPrice={setCostPrice}
              sku={sku}
              setSku={setSku}
              category={category}
              setCategory={setCategory}
              manufacturer={manufacturer}
              setManufacturer={setManufacturer}
              lowThreshold={lowThreshold}
              setLowThreshold={setLowThreshold}
              packSize={packSize}
              setPackSize={setPackSize}
              rackLocation={rackLocation}
              setRackLocation={setRackLocation}
              genericComposition={genericComposition}
              setGenericComposition={setGenericComposition}
              initialBatchNumber={initialBatchNumber}
              setInitialBatchNumber={setInitialBatchNumber}
              initialExpiryDate={initialExpiryDate}
              setInitialExpiryDate={setInitialExpiryDate}
            />
          )}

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
