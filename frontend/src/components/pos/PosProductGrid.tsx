"use client";

/**
 * Searchable POS item grid pairing USB barcode wedge input with clean clickable cards.
 */
import { Barcode, Camera, Search } from "lucide-react";
import { useState, type RefObject } from "react";
import { ProductThumb } from "@/components/ui/CodeGraphics";
import { WebCameraScannerModal } from "@/components/ui/WebCameraScannerModal";
import type { PriceTier, ProductItem, StoreSector } from "@/lib/types";

export function PosProductGrid({
  sector,
  priceTier = "RETAIL",
  products,
  query,
  barcodeInput,
  barcodeRef,
  searchRef,
  onQueryChange,
  onBarcodeChange,
  onBarcodeSubmit,
  onSelectProduct,
}: {
  sector: StoreSector | undefined;
  priceTier?: PriceTier;
  products: ProductItem[];
  query: string;
  barcodeInput: string;
  barcodeRef?: RefObject<HTMLInputElement | null>;
  searchRef?: RefObject<HTMLInputElement | null>;
  onQueryChange: (v: string) => void;
  onBarcodeChange: (v: string) => void;
  onBarcodeSubmit: (code: string) => void;
  onSelectProduct: (p: ProductItem) => void;
}) {
  const [camOpen, setCamOpen] = useState(false);

  const filtered = products.filter((p) => {
    if (!query.trim()) {
      return true;
    }
    const q = query.trim().toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      (p.barcode?.toLowerCase().includes(q) ?? false) ||
      (p.variant?.toLowerCase().includes(q) ?? false) ||
      p.genericComposition.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-3.5">
      <div className="grid gap-3 sm:grid-cols-2">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onBarcodeSubmit(barcodeInput);
          }}
          className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 shadow-xs focus-within:border-teal-600"
        >
          <Barcode className="h-4 w-4 text-teal-700" />
          <input
            ref={barcodeRef}
            value={barcodeInput}
            onChange={(e) => onBarcodeChange(e.target.value)}
            placeholder="Scan Barcode (F8) + Enter..."
            className="w-full bg-transparent text-xs text-slate-900 placeholder:text-slate-400 outline-none"
          />
          <button
            type="button"
            onClick={() => setCamOpen(true)}
            title="Scan with Phone / Mac Camera"
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-2 py-1 text-[11px] font-semibold text-teal-800 hover:bg-teal-100"
          >
            <Camera className="h-3.5 w-3.5" />
            Cam
          </button>
        </form>

        <div className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 shadow-xs focus-within:border-teal-600">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            ref={searchRef}
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Search name, SKU, or generic (/)..."
            className="w-full bg-transparent text-xs text-slate-900 placeholder:text-slate-400 outline-none"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-white py-12 text-center text-xs text-slate-500">
          No matching items found. Add items under Inventory or scan a new barcode.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {filtered.slice(0, 24).map((p) => {
            const low = Number(p.totalStock) <= Number(p.lowStockThreshold);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectProduct(p)}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3.5 text-left shadow-xs transition hover:border-teal-500 hover:shadow-sm"
              >
                <div className="flex items-start gap-2.5">
                  <ProductThumb imageUrl={p.imageUrl} name={p.name} />
                  <div className="min-w-0 flex-1">
                    <div className="line-clamp-2 text-xs font-semibold text-slate-900">{p.name}</div>
                    {sector === "PHARMACY" && p.genericComposition ? (
                      <div className="mt-0.5 truncate text-[11px] font-medium text-teal-700">
                        {p.genericComposition}
                      </div>
                    ) : p.variant ? (
                      <div className="mt-0.5 truncate text-[11px] font-medium text-teal-700">
                        {p.variant}
                      </div>
                    ) : p.manufacturer ? (
                      <div className="mt-0.5 truncate text-[11px] text-slate-400">
                        {p.manufacturer}
                      </div>
                    ) : null}
                  </div>
                </div>
                <div className="mt-3 flex items-end justify-between border-t border-slate-100 pt-2">
                  <span className="text-xs font-semibold tabular-nums text-slate-900">
                    NPR {Number(priceTier === "WHOLESALE" && p.wholesalePrice ? p.wholesalePrice : p.sellingPrice).toFixed(0)}
                    {priceTier === "WHOLESALE" && p.wholesalePrice && (
                      <span className="ml-1 text-[10px] font-medium text-teal-700">WS</span>
                    )}
                  </span>
                  <span
                    className={`text-[11px] font-medium ${
                      low ? "text-amber-700" : "text-slate-500"
                    }`}
                  >
                    {Number(p.totalStock)} {p.baseUnit}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
      {camOpen && (
        <WebCameraScannerModal
          title="Scan Item Barcode"
          onDetected={(code) => {
            setCamOpen(false);
            onBarcodeSubmit(code);
          }}
          onClose={() => setCamOpen(false)}
        />
      )}
    </div>
  );
}
