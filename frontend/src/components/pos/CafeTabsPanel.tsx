"use client";

/**
 * Cafe-only open table tab bar enabling servers to park bills per table/cabin,
 * append additional kitchen rounds, and settle cleanly by Cash or QR.
 */
import { Coffee, PlusCircle } from "lucide-react";
import { useState } from "react";
import type { CartLineDraft } from "@/lib/print-slip";
import type { PaymentMethod, SaleRecord } from "@/lib/types";

export function CafeTabsPanel({
  tabs,
  cartLines,
  onParkCartToTab,
  onCloseTab,
}: {
  tabs: SaleRecord[];
  cartLines: CartLineDraft[];
  onParkCartToTab: (tableLabel: string, existingTabId?: string) => Promise<void>;
  onCloseTab: (tabId: string, paymentMethod: PaymentMethod) => Promise<void>;
}) {
  const [tableName, setTableName] = useState("Table 1");
  const [busy, setBusy] = useState(false);

  const handlePark = async () => {
    if (cartLines.length === 0 || !tableName.trim()) return;
    setBusy(true);
    try {
      const existing = tabs.find(
        (t) => t.tableLabel?.toLowerCase() === tableName.trim().toLowerCase(),
      );
      await onParkCartToTab(tableName.trim(), existing?.id);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Coffee className="h-4 w-4 text-amber-600" />
          Open Table Tabs ({tabs.length})
        </div>
        <div className="flex items-center gap-2">
          <input
            value={tableName}
            onChange={(e) => setTableName(e.target.value)}
            placeholder="Table # / Cabin"
            className="h-9 w-32 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
          />
          <button
            type="button"
            disabled={busy || cartLines.length === 0}
            onClick={handlePark}
            className="flex h-9 items-center gap-1.5 rounded-lg bg-amber-600 px-3 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-45"
          >
            <PlusCircle className="h-3.5 w-3.5" />
            Park Cart
          </button>
        </div>
      </div>

      {tabs.length === 0 ? (
        <p className="text-xs text-slate-500">No active table orders right now.</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {tabs.map((tab) => (
            <div
              key={tab.id}
              className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
            >
              <div className="mb-1 flex items-center justify-between">
                <span className="font-semibold text-slate-900">{tab.tableLabel || "Table"}</span>
                <span className="font-mono font-bold text-teal-700">
                  NPR {Number(tab.totalAmount).toFixed(2)}
                </span>
              </div>
              <p className="mb-2.5 truncate text-[11px] text-slate-500">
                {tab.items.map((i) => `${Number(i.quantity)}x ${i.productName}`).join(", ")}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onCloseTab(tab.id, "CASH")}
                  className="h-8 flex-1 rounded-lg bg-teal-700 text-[11px] font-semibold text-white hover:bg-teal-800"
                >
                  Close Cash
                </button>
                <button
                  type="button"
                  onClick={() => onCloseTab(tab.id, "QR_DIGITAL")}
                  className="h-8 flex-1 rounded-lg border border-slate-300 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Close QR
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
