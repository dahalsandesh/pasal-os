"use client";

/**
 * Day-Close cash register shift reconciliation widget calculating expected drawer
 * balance from opening float + cash sales + cash udharo collections - drawer expenses.
 */
import { Banknote } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/components/ui/ToastProvider";
import { apiFetch } from "@/lib/api-client";
import { useLocale } from "@/lib/i18n";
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
  const { notify } = useToast();
  const { t } = useLocale();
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
      notify("success", "Counter shift opened", `Opening float NPR ${openingCash}`);
      onChanged();
    } catch (err) {
      notify("error", "Open shift failed", err instanceof Error ? err.message : "Could not open shift");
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
      notify("success", "Day shift closed", `Counted drawer NPR ${actualCash}`);
      setActualCash("");
      onChanged();
    } catch (err) {
      notify("error", "Close shift failed", err instanceof Error ? err.message : "Could not close shift");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Banknote className="h-4 w-4 text-teal-700" />
          {t("cash_register")}
        </div>
        <span
          className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
            activeShift
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-slate-200 bg-slate-100 text-slate-600"
          }`}
        >
          {activeShift ? "Shift Open" : "Closed"}
        </span>
      </div>

      {activeShift ? (
        <div className="space-y-3.5 text-xs">
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 tabular-nums">
            <div>
              <div className="text-[11px] text-slate-500">Opening Float</div>
              <div className="mt-0.5 font-bold text-slate-900">NPR {activeShift.openingCash}</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Expected Drawer</div>
              <div className="mt-0.5 font-bold text-teal-700">NPR {activeShift.expectedCash}</div>
            </div>
            <div className="text-slate-600">Cash Sales: {activeShift.cashSales}</div>
            <div className="text-slate-600">Receivables Collected: {activeShift.cashUdharoCollected}</div>
            <div className="text-rose-600">Drawer Expenses: -{activeShift.cashExpenses}</div>
            <div className="text-rose-600">Supplier Payments: -{activeShift.cashSupplierPayments}</div>
          </div>

          <form onSubmit={handleClose} className="flex gap-2">
            <input
              required
              type="number"
              step="0.01"
              value={actualCash}
              onChange={(e) => setActualCash(e.target.value)}
              placeholder="Actual Counted Cash (NPR)"
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono tabular-nums text-slate-900 outline-none focus:border-teal-600"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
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
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono tabular-nums text-slate-900 outline-none focus:border-teal-600"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[#0f766e] px-4 py-2 font-semibold text-white hover:bg-[#115e59] disabled:opacity-50"
            >
              Open Shift
            </button>
          </form>

          {recentShifts.slice(0, 3).map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] tabular-nums text-slate-600"
            >
              <span>{new Date(s.openedAt).toLocaleDateString()}</span>
              <span>
                Exp {s.expectedCash ?? "—"} / Act {s.actualCash ?? "—"}
              </span>
              <span
                className={`font-semibold ${
                  Number(s.discrepancy ?? 0) === 0 ? "text-emerald-700" : "text-amber-700"
                }`}
              >
                Diff {s.discrepancy ?? "0.00"}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
