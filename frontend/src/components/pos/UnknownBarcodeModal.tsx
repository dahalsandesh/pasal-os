"use client";

/**
 * Clean inline modal prompting quick item registration when a scanned barcode is missing
 * from store inventory, pre-filling GS1 origin and community catalog hits.
 */
import { PackagePlus, X } from "lucide-react";
import { useState } from "react";
import { apiFetch } from "@/lib/api-client";
import type { BarcodeLookupResponse, ProductItem } from "@/lib/types";

export function UnknownBarcodeModal({
  lookup,
  canEditInventory,
  onCreated,
  onClose,
}: {
  lookup: BarcodeLookupResponse;
  canEditInventory: boolean;
  onCreated: (product: ProductItem) => void;
  onClose: () => void;
}) {
  const suggestion = lookup.globalSuggestion;
  const [name, setName] = useState(suggestion?.name || "");
  const [sku, setSku] = useState(`BC-${lookup.barcode.slice(-6)}`);
  const [costPrice, setCostPrice] = useState("0");
  const [sellingPrice, setSellingPrice] = useState("");
  const [initialStock, setInitialStock] = useState("10");
  const [imageUrl, setImageUrl] = useState(suggestion?.imageUrl || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const created = await apiFetch<ProductItem>("/products/", {
        method: "POST",
        body: JSON.stringify({
          barcode: lookup.barcode,
          sku: sku.trim(),
          name: name.trim(),
          category: suggestion?.category || "General",
          baseUnit: suggestion?.baseUnit || "pcs",
          costPrice,
          sellingPrice,
          totalStock: initialStock,
          imageUrl: imageUrl.trim(),
        }),
      });
      onCreated(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save product");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <PackagePlus className="h-4 w-4 text-teal-700" />
            Unregistered Barcode
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
          <div className="font-mono font-bold text-teal-800">{lookup.barcode}</div>
          <div className="mt-1 text-slate-500">
            GS1 Origin: <span className="font-medium text-slate-800">{lookup.gs1OriginCountry}</span>{" "}
            | Source: <span className="font-medium text-slate-800">{lookup.source}</span>
          </div>
        </div>

        {!canEditInventory ? (
          <p className="text-xs text-amber-700">
            This item is not yet in inventory. Ask an Owner or Inventory staff member to add it.
          </p>
        ) : (
          <form onSubmit={handleSave} className="space-y-3 text-xs">
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Product Name"
              className="h-10 w-full rounded-lg border border-slate-300 px-3 text-slate-900 focus:border-teal-600 focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                required
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="SKU"
                className="h-10 rounded-lg border border-slate-300 px-3 text-slate-900"
              />
              <input
                required
                type="number"
                step="0.01"
                value={initialStock}
                onChange={(e) => setInitialStock(e.target.value)}
                placeholder="Opening Qty"
                className="h-10 rounded-lg border border-slate-300 px-3 text-slate-900"
              />
              <input
                type="number"
                step="0.01"
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
                placeholder="Cost (NPR)"
                className="h-10 rounded-lg border border-slate-300 px-3 text-slate-900"
              />
              <input
                required
                type="number"
                step="0.01"
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                placeholder="Selling Price (NPR)"
                className="h-10 rounded-lg border border-slate-300 px-3 text-slate-900"
              />
            </div>

            <input
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="Product Image URL (Optional — saves R2 storage)"
              className="h-10 w-full rounded-lg border border-slate-300 px-3 text-slate-900 focus:border-teal-600 focus:outline-none"
            />

            {error && <div className="text-rose-600">{error}</div>}

            <button
              type="submit"
              disabled={saving}
              className="h-10 w-full rounded-lg bg-teal-700 font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save & Add to Active Bill"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
