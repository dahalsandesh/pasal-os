"use client";

/**
 * Day-Close cash register shift reconciliation widget calculating expected drawer
 * balance from opening float + cash sales + cash udharo collections - drawer expenses.
 */
import { Banknote } from "lucide-react";
import { useState } from "react";
import { apiFetch } from "@/lib/api-client";
import type { CashShiftSummary } from "@/lib/types";

export function DayShiftCard({
  activeShift,
  recentShifts,
  onChanged,
}: {
  activeShift: CashShiftSummary | null;
  recentShifts: CashShiftSummary[];
  onChanged: () => void;
}) {
  const [openingCash, setOpeningCash] = useState("2000");
  const [actualCash, setActualCash] = useState("");
  const [busy, setBusy] = useState(false);

  const handleOpen = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch("/shifts/open/", {
        method: "POST",
        body: JSON.stringify({ openingCash }),
      });
      onChanged();
    } finally {
      setBusy(false);
    }
  };

  const handleClose = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeShift) return;
    setBusy(true);
    try {
      await apiFetch(`/shifts/${activeShift.id}/close/`, {
        method: "POST",
        body: JSON.stringify({ actualCash }),
      });
      setActualCash("");
      onChanged();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[#2b3444] bg-[#161b22] p-4">
      <div className="mb-3 flex items-center gap-2 text-sm font-bold text-white">
        <Banknote className="h-4 w-4 text-emerald-400" />
        Cash Register &amp; Day Close
      </div>

      {activeShift ? (
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#1d232d] p-3 font-mono">
            <div>
              <div className="text-[#9aa5b5]">Opening Float</div>
              <div className="font-bold text-white">NPR {activeShift.openingCash}</div>
            </div>
            <div>
              <div className="text-[#9aa5b5]">Expected Drawer</div>
              <div className="font-bold text-emerald-400">NPR {activeShift.expectedCash}</div>
            </div>
            <div>Cash Sales: {activeShift.cashSales}</div>
            <div>Cash Udharo In: {activeShift.cashUdharoCollected}</div>
            <div>Drawer Kharcha: -{activeShift.cashExpenses}</div>
            <div>Supplier Cash: -{activeShift.cashSupplierPayments}</div>
          </div>

          <form onSubmit={handleClose} className="flex gap-2">
            <input
              required
              type="number"
              step="0.01"
              value={actualCash}
              onChange={(e) => setActualCash(e.target.value)}
              placeholder="Actual Counted Cash (NPR)"
              className="flex-1 rounded-xl border border-[#2b3444] bg-[#1d232d] px-3 py-2 font-mono text-white"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-amber-500 px-4 py-2 font-bold text-black"
            >
              Close Day
            </button>
          </form>
        </div>
      ) : (
        <div className="space-y-3 text-xs">
          <form onSubmit={handleOpen} className="flex gap-2">
            <input
              required
              type="number"
              step="0.01"
              value={openingCash}
              onChange={(e) => setOpeningCash(e.target.value)}
              placeholder="Opening Cash (NPR)"
              className="flex-1 rounded-xl border border-[#2b3444] bg-[#1d232d] px-3 py-2 font-mono text-white"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-emerald-500 px-4 py-2 font-bold text-black"
            >
              Open Counter Shift
            </button>
          </form>

          {recentShifts.slice(0, 3).map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between rounded-xl bg-[#1d232d] px-3 py-2 font-mono text-[11px]"
            >
              <span>{new Date(s.openedAt).toLocaleDateString()}</span>
              <span>Exp: {s.expectedCash ?? "—"} / Act: {s.actualCash ?? "—"}</span>
              <span
                className={
                  Number(s.discrepancy ?? 0) === 0 ? "text-emerald-400" : "text-amber-300"
                }
              >
                Diff: {s.discrepancy ?? "0.00"}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
