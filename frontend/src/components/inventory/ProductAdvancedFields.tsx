"use client";

/**
 * Collapsible advanced product metadata panel covering Wholesale pricing, Apparel/Stationery
 * variants, Pharmacy FEFO composition/batches, Cafe menu toggle, and CDN image links.
 */
import { ProductThumb } from "@/components/ui/CodeGraphics";
import type { StoreSector } from "@/lib/types";

const FIELD_CLS =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 placeholder:text-slate-400 outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600";

export function ProductAdvancedFields(props: {
  sector: StoreSector;
  isEdit: boolean;
  name: string;
  imageUrl: string;
  setImageUrl: (v: string) => void;
  wholesalePrice: string;
  setWholesalePrice: (v: string) => void;
  variant: string;
  setVariant: (v: string) => void;
  costPrice: string;
  setCostPrice: (v: string) => void;
  sku: string;
  setSku: (v: string) => void;
  category: string;
  setCategory: (v: string) => void;
  manufacturer: string;
  setManufacturer: (v: string) => void;
  lowThreshold: string;
  setLowThreshold: (v: string) => void;
  packSize: string;
  setPackSize: (v: string) => void;
  rackLocation: string;
  setRackLocation: (v: string) => void;
  genericComposition: string;
  setGenericComposition: (v: string) => void;
  initialBatchNumber: string;
  setInitialBatchNumber: (v: string) => void;
  initialExpiryDate: string;
  setInitialExpiryDate: (v: string) => void;
  isMenuItem: boolean;
  setIsMenuItem: (v: boolean) => void;
}) {
  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
      <div className="flex items-center gap-3">
        <ProductThumb imageUrl={props.imageUrl} name={props.name || "Preview"} size="md" />
        <div className="min-w-0 flex-1">
          <label className="mb-1 block font-medium text-slate-700">Image URL (Optional)</label>
          <input value={props.imageUrl} onChange={(e) => props.setImageUrl(e.target.value)} placeholder="https://... (external link saves storage)" className={FIELD_CLS} />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block font-medium text-slate-700">Wholesale Rate (NPR Opt.)</label>
          <input type="number" step="0.01" value={props.wholesalePrice} onChange={(e) => props.setWholesalePrice(e.target.value)} placeholder="Lot / bulk rate" className={`${FIELD_CLS} font-mono tabular-nums`} />
        </div>
        <div>
          <label className="mb-1 block font-medium text-slate-700">Size / Color / Variant</label>
          <input value={props.variant} onChange={(e) => props.setVariant(e.target.value)} placeholder="e.g. M-XL Black or 0.7mm Blue" className={FIELD_CLS} />
        </div>
        <div>
          <label className="mb-1 block font-medium text-slate-700">Cost Price (NPR)</label>
          <input type="number" step="0.01" value={props.costPrice} onChange={(e) => props.setCostPrice(e.target.value)} className={`${FIELD_CLS} font-mono tabular-nums`} />
        </div>
        <div>
          <label className="mb-1 block font-medium text-slate-700">SKU (Auto if blank)</label>
          <input value={props.sku} onChange={(e) => props.setSku(e.target.value)} placeholder="Auto-generated" className={`${FIELD_CLS} font-mono`} />
        </div>
        <div>
          <label className="mb-1 block font-medium text-slate-700">Category</label>
          <input value={props.category} onChange={(e) => props.setCategory(e.target.value)} className={FIELD_CLS} />
        </div>
        <div>
          <label className="mb-1 block font-medium text-slate-700">Manufacturer / Brand</label>
          <input value={props.manufacturer} onChange={(e) => props.setManufacturer(e.target.value)} className={FIELD_CLS} />
        </div>
        <div>
          <label className="mb-1 block font-medium text-slate-700">Low Stock Alert At</label>
          <input type="number" step="0.01" value={props.lowThreshold} onChange={(e) => props.setLowThreshold(e.target.value)} className={`${FIELD_CLS} font-mono`} />
        </div>
        <div>
          <label className="mb-1 block font-medium text-slate-700">Units per Pack / Lot</label>
          <input type="number" min="1" step="1" value={props.packSize} onChange={(e) => props.setPackSize(e.target.value)} className={FIELD_CLS} />
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1 block font-medium text-slate-700">Rack / Shelf</label>
          <input value={props.rackLocation} onChange={(e) => props.setRackLocation(e.target.value)} placeholder="Aisle 2 / Shelf B" className={FIELD_CLS} />
        </div>
      </div>

      {props.sector === "PHARMACY" && (
        <div className="space-y-2 border-t border-slate-200 pt-2.5">
          <input value={props.genericComposition} onChange={(e) => props.setGenericComposition(e.target.value)} placeholder="Generic Composition (e.g. Paracetamol 500mg)" className={FIELD_CLS} />
          {!props.isEdit && (
            <div className="grid grid-cols-2 gap-2.5">
              <input value={props.initialBatchNumber} onChange={(e) => props.setInitialBatchNumber(e.target.value)} placeholder="Batch # (Optional)" className={`${FIELD_CLS} font-mono`} />
              <input type="date" value={props.initialExpiryDate} onChange={(e) => props.setInitialExpiryDate(e.target.value)} className={FIELD_CLS} />
            </div>
          )}
        </div>
      )}

      {props.sector === "CAFE" && (
        <label className="flex items-center gap-2 text-slate-700">
          <input type="checkbox" checked={props.isMenuItem} onChange={(e) => props.setIsMenuItem(e.target.checked)} className="accent-teal-700" />
          Show on Quick-Tap Cafe / Kitchen POS Grid
        </label>
      )}
    </div>
  );
}
