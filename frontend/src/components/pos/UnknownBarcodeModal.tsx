"use client";

/**
 * Dual-mode modal when scanning an unregistered barcode:
 * Tab 1 creates a new item with photo picker, optional expiry, and Opening Stock >0.
 * Tab 2 links the barcode onto an existing unbarcoded store product in one click.
 */
import { Barcode, Link2, PackagePlus, Search } from "lucide-react";
import { useState } from "react";
import { ImagePickerField } from "@/components/ui/ImagePickerField";
import { ModalFrame } from "@/components/ui/ModalFrame";
import { apiFetch, broadcastStoreChange } from "@/lib/api-client";
import type { BarcodeLookupResponse, ProductItem } from "@/lib/types";

export function UnknownBarcodeModal({
  lookup,
  existingProducts,
  canEditInventory,
  enableBatchExpiry = false,
  saveLabel = "Save & Add to Active Bill",
  onCreated,
  onClose,
}: {
  lookup: BarcodeLookupResponse;
  existingProducts: ProductItem[];
  canEditInventory: boolean;
  enableBatchExpiry?: boolean;
  saveLabel?: string;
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
  const [expiryDate, setExpiryDate] = useState("");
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
          ...(expiryDate ? { initialExpiryDate: expiryDate } : {}),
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
    <ModalFrame
      maxWidth="md"
      title={
        <>
          <Barcode className="h-4 w-4 text-teal-700" />
          <span>Unregistered Barcode</span>
        </>
      }
      subtitle={`${lookup.barcode} • ${lookup.gs1OriginCountry}`}
      footer={
        canEditInventory && tab === "new" ? (
          <button
            type="submit"
            form="unknown-barcode-form"
            disabled={saving}
            className="h-10 w-full rounded-lg bg-[#0f766e] text-xs font-semibold text-white hover:bg-[#115e59] disabled:opacity-50"
          >
            {saving ? "Saving..." : saveLabel}
          </button>
        ) : undefined
      }
      onClose={onClose}
    >
      {!canEditInventory ? (
        <p className="text-xs text-amber-700">
          This item is not yet in inventory. Ask an Owner, Manager, or Inventory staff member to add or link it.
        </p>
      ) : (
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-slate-100 p-1 font-semibold">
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
            <form id="unknown-barcode-form" onSubmit={handleCreate} className="space-y-3">
              <ImagePickerField compact label={name} value={imageUrl} onChange={setImageUrl} />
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
                  <input required type="number" step="0.01" value={sellingPrice} onChange={(e) => setSellingPrice(e.target.value)} placeholder="25" className="h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-slate-900" />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-600">Opening Qty *</label>
                  <input required type="number" step="0.01" min="1" value={initialStock} onChange={(e) => setInitialStock(e.target.value)} className="h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-slate-900" />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-600">Cost (Optional)</label>
                  <input type="number" step="0.01" value={costPrice} onChange={(e) => setCostPrice(e.target.value)} className="h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-slate-900" />
                </div>
                {enableBatchExpiry && (
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-600">Expiry Date (Opt.)</label>
                    <input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} className="h-10 w-full rounded-lg border border-slate-300 px-2.5 text-slate-900" />
                  </div>
                )}
              </div>
              {error && <div className="text-rose-600">{error}</div>}
            </form>
          ) : (
            <div className="space-y-2.5">
              <div className="flex h-9 items-center gap-2 rounded-lg border border-slate-300 px-2.5">
                <Search className="h-3.5 w-3.5 text-slate-400" />
                <input value={linkQuery} onChange={(e) => setLinkQuery(e.target.value)} placeholder="Find existing product..." className="w-full bg-transparent text-slate-900 outline-none" />
              </div>
              <div className="space-y-1.5">
                {sortedExisting.slice(0, 30).map((p) => (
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
                    <span className={`rounded px-2 py-0.5 text-[10px] font-semibold ${!p.barcode ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-600"}`}>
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
        </div>
      )}
    </ModalFrame>
  );
}
