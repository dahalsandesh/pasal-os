"use client";

/**
 * Responsive mobile phone inventory card layout providing thumb-friendly restock,
 * barcode linking, batch expiry inspection, and item edits without horizontal table scroll.
 */
import { Barcode, PackagePlus, Pencil, QrCode } from "lucide-react";
import { ProductThumb } from "@/components/ui/CodeGraphics";
import type { ProductItem, StoreSector } from "@/lib/types";

export function InventoryMobileList({
  items,
  sector,
  enableBatchExpiry = false,
  canManage,
  onRestock,
  onLinkBarcode,
  onEdit,
  onBatches,
  onLabel,
}: {
  items: ProductItem[];
  sector: StoreSector;
  enableBatchExpiry?: boolean;
  canManage: boolean;
  onRestock: (p: ProductItem) => void;
  onLinkBarcode: (p: ProductItem) => void;
  onEdit: (p: ProductItem) => void;
  onBatches: (p: ProductItem) => void;
  onLabel: (p: ProductItem) => void;
}) {
  return (
    <div className="space-y-2.5 md:hidden">
      {items.map((p) => {
        const low = Number(p.totalStock) <= Number(p.lowStockThreshold);
        return (
          <div key={p.id} className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <ProductThumb imageUrl={p.imageUrl} name={p.name} />
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-slate-900">{p.name}</div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    NPR {Number(p.sellingPrice).toFixed(2)} •{" "}
                    <span className={low ? "font-semibold text-amber-700" : "font-semibold text-emerald-700"}>
                      {Number(p.totalStock)} {p.baseUnit}
                    </span>
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                    {p.barcode || "No barcode linked"}
                    {(enableBatchExpiry || sector === "PHARMACY") && (p.hasExpiredStock || p.nearestExpiryDate) && (
                      <span className={`ml-1.5 font-sans font-semibold ${p.hasExpiredStock ? "text-rose-600" : "text-teal-700"}`}>
                        • {p.hasExpiredStock ? "Expired batch" : `Exp ${p.nearestExpiryDate}`}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onLabel(p)}
                className="rounded-lg border border-slate-200 p-1.5 text-slate-600"
                aria-label="Print label"
              >
                <QrCode className="h-3.5 w-3.5" />
              </button>
            </div>

            {canManage && (
              <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-2.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => onRestock(p)}
                  className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1.5 font-semibold text-teal-800"
                >
                  <PackagePlus className="h-3.5 w-3.5" />
                  + Stock
                </button>
                {!p.barcode && (
                  <button
                    type="button"
                    onClick={() => onLinkBarcode(p)}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 font-semibold text-amber-800"
                  >
                    <Barcode className="h-3.5 w-3.5" />
                    Link Barcode
                  </button>
                )}
                {(sector === "PHARMACY" || enableBatchExpiry) && (
                  <button
                    type="button"
                    onClick={() => onBatches(p)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium text-slate-700"
                  >
                    Batches
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onEdit(p)}
                  className="ml-auto inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700"
                >
                  <Pencil className="h-3 w-3" />
                  Edit
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
