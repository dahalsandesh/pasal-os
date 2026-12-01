"use client";

/**
 * Searchable POS catalog panel pairing USB barcode input with quick-tap item cards
 * (rendering generic compositions when sector === PHARMACY).
 */
import { Barcode, Search } from "lucide-react";
import type { ProductItem, StoreSector } from "@/lib/types";

export function PosProductGrid({
  sector,
  products,
  query,
  barcodeInput,
  onQueryChange,
  onBarcodeChange,
  onBarcodeSubmit,
  onSelectProduct,
}: {
  sector: StoreSector | undefined;
  products: ProductItem[];
  query: string;
  barcodeInput: string;
  onQueryChange: (v: string) => void;
  onBarcodeChange: (v: string) => void;
  onBarcodeSubmit: (code: string) => void;
  onSelectProduct: (p: ProductItem) => void;
}) {
  const filtered = products.filter((p) => {
    if (!query.trim()) {
      return sector === "CAFE" ? p.isMenuItem || products.length <= 20 : true;
    }
    const q = query.trim().toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      (p.barcode?.toLowerCase().includes(q) ?? false) ||
      p.genericComposition.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onBarcodeSubmit(barcodeInput);
          }}
          className="flex items-center gap-2 rounded-xl border border-[#2b3444] bg-[#161b22] px-3 py-2"
        >
          <Barcode className="h-4 w-4 text-emerald-400" />
          <input
            value={barcodeInput}
            onChange={(e) => onBarcodeChange(e.target.value)}
            placeholder="Scan USB Barcode + Enter..."
            className="w-full bg-transparent text-xs text-white outline-none"
          />
        </form>

        <div className="flex items-center gap-2 rounded-xl border border-[#2b3444] bg-[#161b22] px-3 py-2">
          <Search className="h-4 w-4 text-[#9aa5b5]" />
          <input
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Search item, SKU, or generic..."
            className="w-full bg-transparent text-xs text-white outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {filtered.slice(0, 24).map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onSelectProduct(p)}
            className="flex flex-col justify-between rounded-xl border border-[#2b3444] bg-[#161b22] p-3 text-left transition hover:border-emerald-500"
          >
            <div>
              <div className="line-clamp-2 text-xs font-semibold text-white">{p.name}</div>
              {sector === "PHARMACY" && p.genericComposition && (
                <div className="mt-0.5 truncate text-[10px] text-sky-300">
                  {p.genericComposition}
                </div>
              )}
            </div>
            <div className="mt-2 flex items-end justify-between">
              <span className="font-mono text-xs font-bold text-emerald-400">
                NPR {Number(p.sellingPrice).toFixed(0)}
              </span>
              <span className="text-[10px] text-[#9aa5b5]">
                {Number(p.totalStock)} {p.baseUnit}
              </span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
