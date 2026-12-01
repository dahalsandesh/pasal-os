"use client";

/**
 * Quick-add modal displayed when a scanned barcode does not yet exist in the store,
 * pre-filling GS1 origin country and shared GlobalBarcodeCatalog / Open Food Facts hits.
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-md rounded-2xl border border-[#2b3444] bg-[#161b22] p-5 shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <PackagePlus className="h-4 w-4 text-emerald-400" />
            New Barcode Scanned
          </div>
          <button type="button" onClick={onClose} className="text-[#9aa5b5] hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-3 rounded-xl bg-[#1d232d] p-3 text-xs">
          <div className="font-mono font-bold text-emerald-300">{lookup.barcode}</div>
          <div className="mt-1 text-[#9aa5b5]">
            GS1 Origin: <span className="text-white">{lookup.gs1OriginCountry}</span> • Source:{" "}
            <span className="text-white">{lookup.source}</span>
          </div>
        </div>

        {!canEditInventory ? (
          <p className="text-xs text-amber-300">
            This item is not in store stock. Ask an Owner or Inventory staff to add it first.
          </p>
        ) : (
          <form onSubmit={handleSave} className="space-y-3 text-xs">
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Product Name"
              className="w-full rounded-xl border border-[#2b3444] bg-[#1d232d] px-3 py-2 text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="SKU"
                className="rounded-xl border border-[#2b3444] bg-[#1d232d] px-3 py-2 text-white"
              />
              <input
                required
                type="number"
                step="0.01"
                value={initialStock}
                onChange={(e) => setInitialStock(e.target.value)}
                placeholder="Opening Qty"
                className="rounded-xl border border-[#2b3444] bg-[#1d232d] px-3 py-2 text-white"
              />
              <input
                type="number"
                step="0.01"
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
                placeholder="Cost (NPR)"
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
            </div>

            {error && <div className="text-rose-400">{error}</div>}

            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-xl bg-emerald-500 py-2.5 font-bold text-black hover:bg-emerald-400 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Product & Add to Cart"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
