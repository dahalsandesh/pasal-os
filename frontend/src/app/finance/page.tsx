"use client";

/**
 * Store financial pulse view showing daily KPIs (Net Profit shown to Owner only),
 * Kharcha expense logging, Day-Close cash register reconciliation, and invoice voiding.
 */
import { useCallback, useEffect, useState } from "react";
import { DayShiftCard } from "@/components/finance/DayShiftCard";
import { SalesHistoryCard } from "@/components/finance/SalesHistoryCard";
import { AppShell } from "@/components/layout/AppShell";
import { ThermalSlipModal } from "@/components/pos/ThermalSlipModal";
import { apiFetch, getActiveStore, loadStoredSession } from "@/lib/api-client";
import type {
  CashShiftSummary,
  DashboardMetrics,
  ExpenseItem,
  SaleRecord,
  StoreSummary,
} from "@/lib/types";

export default function FinancePage() {
  const [store, setStore] = useState<StoreSummary | null>(null);
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [expenses, setExpenses] = useState<ExpenseItem[]>([]);
  const [sales, setSales] = useState<SaleRecord[]>([]);
  const [activeShift, setActiveShift] = useState<CashShiftSummary | null>(null);
  const [recentShifts, setRecentShifts] = useState<CashShiftSummary[]>([]);
  const [printSale, setPrintSale] = useState<SaleRecord | null>(null);
  const [expTitle, setExpTitle] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [expCat, setExpCat] = useState<"SUPPLIES" | "UTILITIES" | "STAFF" | "RENT" | "OTHER">(
    "SUPPLIES",
  );

  const loadFinance = useCallback(async (active: StoreSummary) => {
    const dash = await apiFetch<DashboardMetrics>("/reports/dashboard/");
    setMetrics(dash);
    if (active.role === "INVENTORY") return;

    const [expRes, salesRes, shiftRes] = await Promise.all([
      apiFetch<{ expenses: ExpenseItem[] }>("/expenses/"),
      apiFetch<{ sales: SaleRecord[] }>("/sales/"),
      apiFetch<{ activeShift: CashShiftSummary | null; recentShifts: CashShiftSummary[] }>(
        "/shifts/current/",
      ),
    ]);
    setExpenses(expRes.expenses);
    setSales(salesRes.sales);
    setActiveShift(shiftRes.activeShift);
    setRecentShifts(shiftRes.recentShifts);
  }, []);

  useEffect(() => {
    const active = getActiveStore(loadStoredSession());
    if (active) {
      setStore(active);
      void loadFinance(active);
    }
  }, [loadFinance]);

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store) return;
    await apiFetch("/expenses/", {
      method: "POST",
      body: JSON.stringify({
        category: expCat,
        title: expTitle.trim(),
        amount: expAmount,
        paidFromDrawer: true,
      }),
    });
    setExpTitle("");
    setExpAmount("");
    void loadFinance(store);
  };

  return (
    <AppShell
      onStoreChanged={(next) => {
        setStore(next);
        void loadFinance(next);
      }}
    >
      <div className="space-y-4">
        {metrics && (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <KpiCard label="Today Sales" value={`NPR ${metrics.todayRevenue}`} sub={`${metrics.todaySalesCount} bills`} />
            <KpiCard label="Cash / QR" value={`NPR ${metrics.todayCash}`} sub={`QR: NPR ${metrics.todayDigital}`} />
            <KpiCard label="Customer Udharo" value={`NPR ${metrics.totalCustomerUdharo}`} sub={`Low Stock: ${metrics.lowStockCount}`} />
            {metrics.todayNetProfit !== undefined ? (
              <KpiCard label="Net Profit Today" value={`NPR ${metrics.todayNetProfit}`} sub={`Kharcha: NPR ${metrics.todayExpenses}`} />
            ) : (
              <KpiCard label="Today Kharcha" value={`NPR ${metrics.todayExpenses}`} sub={`Expiring 30d: ${metrics.expiringSoonCount}`} />
            )}
          </div>
        )}

        {store && store.role !== "INVENTORY" && (
          <>
            <div className="grid gap-4 lg:grid-cols-2">
              <DayShiftCard
                activeShift={activeShift}
                recentShifts={recentShifts}
                onChanged={() => void loadFinance(store)}
              />

              <div className="rounded-2xl border border-[#2b3444] bg-[#161b22] p-4">
                <h3 className="mb-3 text-sm font-bold text-white">Record Kharcha (Expense)</h3>
                <form onSubmit={handleAddExpense} className="mb-3 flex flex-wrap gap-2 text-xs">
                  <select
                    value={expCat}
                    onChange={(e) => setExpCat(e.target.value as typeof expCat)}
                    className="rounded-xl border border-[#2b3444] bg-[#1d232d] px-2.5 py-2 text-white"
                  >
                    <option value="SUPPLIES">Supplies</option>
                    <option value="UTILITIES">Utilities</option>
                    <option value="STAFF">Staff / Tea</option>
                    <option value="RENT">Rent</option>
                    <option value="OTHER">Other</option>
                  </select>
                  <input
                    required
                    value={expTitle}
                    onChange={(e) => setExpTitle(e.target.value)}
                    placeholder="Expense note"
                    className="flex-1 rounded-xl border border-[#2b3444] bg-[#1d232d] px-3 py-2 text-white"
                  />
                  <input
                    required
                    type="number"
                    step="0.01"
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    placeholder="NPR"
                    className="w-24 rounded-xl border border-[#2b3444] bg-[#1d232d] px-2.5 py-2 font-mono text-white"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-emerald-500 px-3.5 py-2 font-bold text-black"
                  >
                    Log
                  </button>
                </form>

                <div className="max-h-40 space-y-1.5 overflow-y-auto text-xs">
                  {expenses.slice(0, 8).map((ex) => (
                    <div
                      key={ex.id}
                      className="flex items-center justify-between rounded-lg bg-[#1d232d] px-3 py-1.5"
                    >
                      <span>{ex.title} ({ex.category})</span>
                      <span className="font-mono font-bold text-rose-300">-NPR {Number(ex.amount).toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <SalesHistoryCard
              sales={sales}
              role={store.role}
              onPrint={(sale) => setPrintSale(sale)}
              onVoid={async (saleId) => {
                await apiFetch(`/sales/${saleId}/void/`, {
                  method: "POST",
                  body: JSON.stringify({ reason: "Voided from Web POS" }),
                });
                void loadFinance(store);
              }}
            />
          </>
        )}
      </div>

      {printSale && store && (
        <ThermalSlipModal sale={printSale} store={store} onClose={() => setPrintSale(null)} />
      )}
    </AppShell>
  );
}

function KpiCard({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-2xl border border-[#2b3444] bg-[#161b22] p-4">
      <div className="text-[11px] font-medium uppercase tracking-wider text-[#9aa5b5]">{label}</div>
      <div className="mt-1 font-mono text-lg font-bold text-emerald-400">{value}</div>
      <div className="mt-0.5 text-[11px] text-[#9aa5b5]">{sub}</div>
    </div>
  );
}
