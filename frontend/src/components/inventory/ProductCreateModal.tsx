"use client";

/**
 * Product creation modal adapting fields cleanly by StoreSector (Pharmacy batch/generic
 * composition/rack fields; Cafe menu-tile toggle; retail unit & threshold controls).
 */
import { X } from "lucide-react";
import { useState } from "react";
import { apiFetch } from "@/lib/api-client";
import type { ProductItem, StoreSector } from "@/lib/types";

export function ProductCreateModal({
  sector,
  onCreated,
  onClose,
}: {
  sector: StoreSector;
  onCreated: (p: ProductItem) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [barcode, setBarcode] = useState("");
  const [category, setCategory] = useState("General");
  const [baseUnit, setBaseUnit] = useState(sector === "PHARMACY" ? "strip" : "pcs");
  const [costPrice, setCostPrice] = useState("0");
  const [sellingPrice, setSellingPrice] = useState("");
  const [totalStock, setTotalStock] = useState("0");
  const [lowThreshold, setLowThreshold] = useState("5");
  const [genericComposition, setGenericComposition] = useState("");
  const [rackLocation, setRackLocation] = useState("");
  const [initialBatchNumber, setInitialBatchNumber] = useState("");
  const [initialExpiryDate, setInitialExpiryDate] = useState("");
  const [isMenuItem, setIsMenuItem] = useState(sector === "CAFE");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const created = await apiFetch<ProductItem>("/products/", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          sku: sku.trim(),
          barcode: barcode.trim() || null,
          category: category.trim() || "General",
          baseUnit: baseUnit.trim() || "pcs",
          costPrice,
          sellingPrice,
          totalStock,
          lowStockThreshold: lowThreshold,
          isMenuItem,
          rackLocation: rackLocation.trim(),
          genericComposition: genericComposition.trim(),
          initialBatchNumber: initialBatchNumber.trim() || undefined,
          initialExpiryDate: initialExpiryDate || undefined,
        }),
      });
      onCreated(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#2b3444] bg-[#161b22] p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">Add Product to Inventory</h3>
          <button type="button" onClick={onClose} className="text-[#9aa5b5] hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="grid gap-2.5 sm:grid-cols-2">
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Product Name"
              className="rounded-xl border border-[#2b3444] bg-[#1d232d] px-3 py-2 text-white"
            />
            <input
              required
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              placeholder="SKU (e.g. MED-101)"
              className="rounded-xl border border-[#2b3444] bg-[#1d232d] px-3 py-2 text-white"
            />
            <input
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              placeholder="Barcode (Optional)"
              className="rounded-xl border border-[#2b3444] bg-[#1d232d] px-3 py-2 font-mono text-white"
            />
            <input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Category"
              className="rounded-xl border border-[#2b3444] bg-[#1d232d] px-3 py-2 text-white"
            />
            <input
              required
              type="number"
              step="0.01"
              value={costPrice}
              onChange={(e) => setCostPrice(e.target.value)}
              placeholder="Cost Price (NPR)"
              className="rounded-xl border border-[#2b3444] bg-[#1d232d] px-3 py-2 text-white"
            />
            <input
              required
              type="number"
              step="0.01"
              value={sellingPrice}
              onChange={(e) => setSellingPrice(e.target.value)}
              placeholder="Selling Price (NPR)"
              className="rounded-xl border border-[#2b3444] bg-[#1d232d] px-3 py-2 text-white"
            />
            <input
              value={baseUnit}
              onChange={(e) => setBaseUnit(e.target.value)}
              placeholder="Unit (pcs, strip, plate)"
              className="rounded-xl border border-[#2b3444] bg-[#1d232d] px-3 py-2 text-white"
            />
            <input
              type="number"
              step="0.01"
              value={totalStock}
              onChange={(e) => setTotalStock(e.target.value)}
              placeholder="Opening Stock Qty"
              className="rounded-xl border border-[#2b3444] bg-[#1d232d] px-3 py-2 text-white"
            />
            <input
              type="number"
              step="0.01"
              value={lowThreshold}
              onChange={(e) => setLowThreshold(e.target.value)}
              placeholder="Low Stock Alert Threshold"
              className="rounded-xl border border-[#2b3444] bg-[#1d232d] px-3 py-2 text-white"
            />
            <input
              value={rackLocation}
              onChange={(e) => setRackLocation(e.target.value)}
              placeholder="Rack / Shelf Location"
              className="rounded-xl border border-[#2b3444] bg-[#1d232d] px-3 py-2 text-white"
            />
          </div>

          {sector === "PHARMACY" && (
            <div className="space-y-2 rounded-xl border border-sky-500/30 bg-sky-500/5 p-3">
              <div className="font-semibold text-sky-300">Pharmacy Composition &amp; FEFO Batch</div>
              <input
                value={genericComposition}
                onChange={(e) => setGenericComposition(e.target.value)}
                placeholder="Generic Composition (e.g. Paracetamol 500mg)"
                className="w-full rounded-lg border border-[#2b3444] bg-[#1d232d] px-3 py-1.5 text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={initialBatchNumber}
                  onChange={(e) => setInitialBatchNumber(e.target.value)}
                  placeholder="Initial Batch #"
                  className="rounded-lg border border-[#2b3444] bg-[#1d232d] px-3 py-1.5 text-white"
                />
                <input
                  type="date"
                  value={initialExpiryDate}
                  onChange={(e) => setInitialExpiryDate(e.target.value)}
                  className="rounded-lg border border-[#2b3444] bg-[#1d232d] px-3 py-1.5 text-white"
                />
              </div>
            </div>
          )}

          {sector === "CAFE" && (
            <label className="flex items-center gap-2 text-white">
              <input
                type="checkbox"
                checked={isMenuItem}
                onChange={(e) => setIsMenuItem(e.target.checked)}
              />
              Show in Quick-Tap Kitchen / Cafe POS Grid
            </label>
          )}

          {error && <div className="text-rose-400">{error}</div>}

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-emerald-500 py-2.5 font-bold text-black hover:bg-emerald-400 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Product"}
          </button>
        </form>
      </div>
    </div>
  );
}
