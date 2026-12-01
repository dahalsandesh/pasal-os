"use client";

/**
 * Cafe-only open table tab manager allowing servers to park active carts onto table
 * numbers, append orders across courses, and close tables into finalized sales.
 */
import { Coffee, PlusCircle } from "lucide-react";
import { useState } from "react";
import type { PaymentMethod, SaleRecord } from "@/lib/types";
import type { CartLineDraft } from "@/lib/print-slip";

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
    <div className="rounded-2xl border border-[#2b3444] bg-[#161b22] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Coffee className="h-4 w-4 text-amber-400" />
          Open Cafe Table Tabs ({tabs.length})
        </div>
        <div className="flex items-center gap-2">
          <input
            value={tableName}
            onChange={(e) => setTableName(e.target.value)}
            placeholder="Table # / Cabin"
            className="w-28 rounded-lg border border-[#2b3444] bg-[#1d232d] px-2.5 py-1 text-xs text-white"
          />
          <button
            type="button"
            disabled={busy || cartLines.length === 0}
            onClick={handlePark}
            className="flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 text-xs font-bold text-black disabled:opacity-50"
          >
            <PlusCircle className="h-3.5 w-3.5" />
            Park Cart to Tab
          </button>
        </div>
      </div>

      {tabs.length === 0 ? (
        <p className="text-xs text-[#9aa5b5]">No active table orders right now.</p>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {tabs.map((tab) => (
            <div
              key={tab.id}
              className="rounded-xl border border-[#2b3444] bg-[#1d232d] p-3 text-xs"
            >
              <div className="mb-1 flex items-center justify-between">
                <span className="font-bold text-white">{tab.tableLabel || "Table"}</span>
                <span className="font-mono font-bold text-emerald-400">
                  NPR {Number(tab.totalAmount).toFixed(2)}
                </span>
              </div>
              <p className="mb-2 truncate text-[11px] text-[#9aa5b5]">
                {tab.items.map((i) => `${Number(i.quantity)}x ${i.productName}`).join(", ")}
              </p>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => onCloseTab(tab.id, "CASH")}
                  className="flex-1 rounded-lg bg-emerald-500 py-1 text-[11px] font-bold text-black"
                >
                  Close Cash
                </button>
                <button
                  type="button"
                  onClick={() => onCloseTab(tab.id, "QR_DIGITAL")}
                  className="flex-1 rounded-lg border border-[#2b3444] bg-[#161b22] py-1 text-[11px] font-semibold text-sky-300"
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
