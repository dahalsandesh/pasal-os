"use client";

/**
 * Dual-mode modal when scanning an unregistered barcode:
 * Tab 1 creates a new item with Opening Stock defaulted >0 (auto-SKU).
 * Tab 2 links the barcode onto an existing unbarcoded store product in one click.
 */
import { Barcode, Link2, PackagePlus, Search, X } from "lucide-react";
import { useState } from "react";
import { apiFetch, broadcastStoreChange } from "@/lib/api-client";
import type { BarcodeLookupResponse, ProductItem } from "@/lib/types";

export function UnknownBarcodeModal({
  lookup,
  existingProducts,
  canEditInventory,
  onCreated,
  onClose,
}: {
  lookup: BarcodeLookupResponse;
  existingProducts: ProductItem[];
  canEditInventory: boolean;
  onCreated: (product: ProductItem) => void;
  onClose: () => void;
}) {
  const suggestion = lookup.globalSuggestion;
  const unbarcodedCount = existingProducts.filter((p) => !p.barcode).length;
  const [tab, setTab] = useState<"new" | "link">("new");
  const [name, setName] = useState(suggestion?.name || "");
  const [costPrice, setCostPrice] = useState("0");
  const [sellingPrice, setSellingPrice] = useState("");
  const [initialStock, setInitialStock] = useState("10");
  const [imageUrl, setImageUrl] = useState(suggestion?.imageUrl || "");
  const [linkQuery, setLinkQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sortedExisting = [...existingProducts]
    .sort((a, b) => Number(Boolean(a.barcode)) - Number(Boolean(b.barcode)))
    .filter((p) => {
      if (!linkQuery.trim()) return true;
      const q = linkQuery.trim().toLowerCase();
      return p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
    });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const created = await apiFetch<ProductItem>("/products/", {
        method: "POST",
        body: JSON.stringify({
          barcode: lookup.barcode,
          name: name.trim(),
          category: suggestion?.category || "General",
          baseUnit: suggestion?.baseUnit || "pcs",
          costPrice: costPrice || "0",
          sellingPrice,
          totalStock: initialStock || "1",
          imageUrl: imageUrl.trim(),
        }),
      });
      broadcastStoreChange("INVENTORY");
      onCreated(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save product");
    } finally {
      setSaving(false);
    }
  };

  const handleLinkExisting = async (prod: ProductItem) => {
    setSaving(true);
    setError(null);
    try {
      const nextStock = Number(prod.totalStock) <= 0 ? 10 : undefined;
      const updated = await apiFetch<ProductItem>(`/products/${prod.id}/`, {
        method: "PATCH",
        body: JSON.stringify({
          barcode: lookup.barcode,
          ...(nextStock !== undefined ? { totalStock: nextStock } : {}),
        }),
      });
      broadcastStoreChange("INVENTORY");
      onCreated(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to link barcode");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Barcode className="h-4 w-4 text-teal-700" />
            Unregistered Barcode
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-3 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs">
          <div className="font-mono font-bold text-teal-800">{lookup.barcode}</div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            GS1 Origin: <span className="font-medium text-slate-800">{lookup.gs1OriginCountry}</span> •{" "}
            {lookup.source}
          </div>
        </div>

        {!canEditInventory ? (
          <p className="text-xs text-amber-700">
            This item is not yet in inventory. Ask an Owner, Manager, or Inventory staff member to add or link it.
          </p>
        ) : (
          <>
            <div className="mb-3 grid grid-cols-2 gap-1.5 rounded-lg bg-slate-100 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setTab("new")}
                className={`flex items-center justify-center gap-1 rounded-md py-1.5 ${
                  tab === "new" ? "bg-white text-teal-800 shadow-xs" : "text-slate-600"
                }`}
              >
                <PackagePlus className="h-3.5 w-3.5" />
                Create New
              </button>
              <button
                type="button"
                onClick={() => setTab("link")}
                className={`flex items-center justify-center gap-1 rounded-md py-1.5 ${
                  tab === "link" ? "bg-white text-teal-800 shadow-xs" : "text-slate-600"
                }`}
              >
                <Link2 className="h-3.5 w-3.5" />
                Link Existing ({unbarcodedCount})
              </button>
            </div>

            {tab === "new" ? (
              <form onSubmit={handleCreate} className="space-y-3 text-xs">
                <input
                  required
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Product Name *"
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 text-slate-900 focus:border-teal-600 focus:outline-none"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-600">Selling Price (NPR) *</label>
                    <input
                      required
                      type="number"
                      step="0.01"
                      value={sellingPrice}
                      onChange={(e) => setSellingPrice(e.target.value)}
                      placeholder="25"
                      className="h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-600">Opening Qty *</label>
                    <input
                      required
                      type="number"
                      step="0.01"
                      min="1"
                      value={initialStock}
                      onChange={(e) => setInitialStock(e.target.value)}
                      className="h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-600">Cost (Optional)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={costPrice}
                      onChange={(e) => setCostPrice(e.target.value)}
                      className="h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-600">Image URL (Optional)</label>
                    <input
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      placeholder="https://..."
                      className="h-10 w-full rounded-lg border border-slate-300 px-3 text-slate-900"
                    />
                  </div>
                </div>

                {error && <div className="text-rose-600">{error}</div>}

                <button
                  type="submit"
                  disabled={saving}
                  className="h-10 w-full rounded-lg bg-teal-700 font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save & Add to Active Bill"}
                </button>
              </form>
            ) : (
              <div className="space-y-2.5 text-xs">
                <div className="flex h-9 items-center gap-2 rounded-lg border border-slate-300 px-2.5">
                  <Search className="h-3.5 w-3.5 text-slate-400" />
                  <input
                    value={linkQuery}
                    onChange={(e) => setLinkQuery(e.target.value)}
                    placeholder="Find unbarcoded product..."
                    className="w-full bg-transparent text-slate-900 outline-none"
                  />
                </div>
                <div className="max-h-56 space-y-1.5 overflow-y-auto">
                  {sortedExisting.slice(0, 25).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      disabled={saving}
                      onClick={() => void handleLinkExisting(p)}
                      className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-left hover:border-teal-500 hover:bg-teal-50/50"
                    >
                      <div>
                        <div className="font-semibold text-slate-900">{p.name}</div>
                        <div className="text-[11px] text-slate-500">
                          NPR {Number(p.sellingPrice).toFixed(0)} • Stock: {Number(p.totalStock)} {p.baseUnit}
                        </div>
                      </div>
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                          !p.barcode ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {!p.barcode ? "Link Barcode" : "Replace"}
                      </span>
                    </button>
                  ))}
                  {sortedExisting.length === 0 && (
                    <p className="py-6 text-center text-slate-400">No matching products found.</p>
                  )}
                </div>
                {error && <div className="text-rose-600">{error}</div>}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
