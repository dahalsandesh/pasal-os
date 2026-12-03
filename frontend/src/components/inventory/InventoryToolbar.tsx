"use client";

/**
 * Filter pills and action toolbar for Inventory Management, hiding advanced Audit/CSV
 * actions when Store Simple Mode is enabled.
 */
import { Boxes, Camera, History, Plus, RotateCcw, Search, Upload } from "lucide-react";
import type { RefObject } from "react";
import { useLocale } from "@/lib/i18n";

export type InvFilter = "all" | "low_stock" | "missing_barcode" | "expiring_soon" | "expired";

export function InventoryToolbar({
  filter,
  query,
  searchRef,
  canManage,
  isSimple,
  showExpiry,
  showReturn,
  counts,
  onFilter,
  onQuery,
  onOpenCam,
  onOpenMovements,
  onOpenReturn,
  onOpenStockIn,
  onOpenCsv,
  onOpenAdd,
}: {
  filter: InvFilter;
  query: string;
  searchRef?: RefObject<HTMLInputElement | null>;
  canManage: boolean;
  isSimple: boolean;
  showExpiry: boolean;
  showReturn: boolean;
  counts: { low: number; missingBarcode: number; expired: number };
  onFilter: (f: InvFilter) => void;
  onQuery: (q: string) => void;
  onOpenCam: () => void;
  onOpenMovements: () => void;
  onOpenReturn: () => void;
  onOpenStockIn: () => void;
  onOpenCsv: () => void;
  onOpenAdd: () => void;
}) {
  const { t } = useLocale();
  const filterTabs: Array<{ id: InvFilter; label: string; show: boolean }> = [
    { id: "all", label: "All Items", show: true },
    { id: "low_stock", label: `Low Stock (${counts.low})`, show: true },
    { id: "missing_barcode", label: `No Barcode (${counts.missingBarcode})`, show: true },
    { id: "expiring_soon", label: "Expiring 60d", show: showExpiry },
    { id: "expired", label: counts.expired > 0 ? `Expired (${counts.expired})` : "Expired", show: showExpiry },
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {filterTabs.filter((x) => x.show).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onFilter(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                filter === tab.id ? "bg-[#0f766e] text-white shadow-xs" : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        {canManage && (
          <div className="flex flex-wrap items-center gap-2">
            {!isSimple && (
              <button type="button" onClick={onOpenMovements} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                <History className="h-3.5 w-3.5 text-slate-500" />
                {t("stock_ledger")}
              </button>
            )}
            {showReturn && (
              <button type="button" onClick={onOpenReturn} className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100">
                <RotateCcw className="h-3.5 w-3.5" />
                Return
              </button>
            )}
            <button type="button" onClick={onOpenStockIn} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              <Boxes className="h-3.5 w-3.5 text-teal-700" />
              {t("stock_in")}
            </button>
            {!isSimple && (
              <button type="button" onClick={onOpenCsv} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                <Upload className="h-3.5 w-3.5 text-slate-500" />
                CSV
              </button>
            )}
            <button type="button" onClick={onOpenAdd} className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f766e] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#115e59]">
              <Plus className="h-3.5 w-3.5" />
              {t("add_product")}
            </button>
          </div>
        )}
      </div>

      <div className="flex h-10 items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 shadow-xs focus-within:border-teal-600">
        <Search className="h-4 w-4 text-slate-400" />
        <input
          ref={searchRef}
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder="Filter by product name, SKU, barcode, or scan USB barcode..."
          className="w-full bg-transparent text-xs text-slate-900 placeholder:text-slate-400 outline-none"
        />
        <button type="button" onClick={onOpenCam} title="Scan barcode via camera" className="inline-flex shrink-0 items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-2 py-1 text-[11px] font-semibold text-teal-800 hover:bg-teal-100">
          <Camera className="h-3.5 w-3.5" />
          Cam
        </button>
      </div>
    </div>
  );
}
