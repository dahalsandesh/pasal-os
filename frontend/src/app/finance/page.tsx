"use client";

/**
 * Store financial pulse view showing daily KPIs (Net Profit shown to Owner only),
 * Kharcha expense logging, Day-Close cash register reconciliation, and invoice voiding.
 */
import { Receipt } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { DayShiftCard } from "@/components/finance/DayShiftCard";
import { PartialReturnModal } from "@/components/finance/PartialReturnModal";
import { SalesHistoryCard } from "@/components/finance/SalesHistoryCard";
import { AppShell } from "@/components/layout/AppShell";
import { ThermalSlipModal } from "@/components/pos/ThermalSlipModal";
import { useToast } from "@/components/ui/ToastProvider";
import { useLocale } from "@/lib/i18n";
import { apiFetch, getActiveStore, loadStoredSession } from "@/lib/api-client";
import type {
  CashShiftSummary,
  DashboardMetrics,
  ExpenseItem,
  SaleRecord,
  StoreSummary,
} from "@/lib/types";

export default function FinancePage() {
  const { notify } = useToast();
  const { t } = useLocale();
  const [store, setStore] = useState<StoreSummary | null>(null);
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [expenses, setExpenses] = useState<ExpenseItem[]>([]);
  const [sales, setSales] = useState<SaleRecord[]>([]);
  const [activeShift, setActiveShift] = useState<CashShiftSummary | null>(null);
  const [recentShifts, setRecentShifts] = useState<CashShiftSummary[]>([]);
  const [printSale, setPrintSale] = useState<SaleRecord | null>(null);
  const [returnSale, setReturnSale] = useState<SaleRecord | null>(null);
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
    if (!active) return;
    setStore(active);
    void loadFinance(active);

    if (typeof BroadcastChannel === "undefined") return;
    const ch = new BroadcastChannel("pasalos_store_events");
    ch.onmessage = () => void loadFinance(active);
    return () => ch.close();
  }, [loadFinance]);

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store) return;
    try {
      await apiFetch("/expenses/", {
        method: "POST",
        body: JSON.stringify({
          category: expCat,
          title: expTitle.trim(),
          amount: expAmount,
          paidFromDrawer: true,
        }),
      });
      notify("success", "Expense recorded", `${expTitle.trim()} (NPR ${expAmount})`);
      setExpTitle("");
      setExpAmount("");
      void loadFinance(store);
    } catch (err) {
      notify("error", "Expense failed", err instanceof Error ? err.message : "Could not record expense");
    }
  };

  return (
    <AppShell
      onStoreChanged={(next) => {
        setStore(next);
        void loadFinance(next);
      }}
    >
      <div className="space-y-5">
        {metrics && (
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
            <KpiCard
              label={t("today_sales")}
              value={`NPR ${metrics.todayRevenue}`}
              sub={`${metrics.todaySalesCount} bills`}
              accent="text-teal-700"
            />
            <KpiCard
              label="Cash / QR"
              value={`NPR ${metrics.todayCash}`}
              sub={`QR: NPR ${metrics.todayDigital}`}
            />
            <KpiCard
              label={t("cust_udharo")}
              value={`NPR ${metrics.totalCustomerUdharo}`}
              sub={`Low Stock Alerts: ${metrics.lowStockCount}`}
              accent="text-amber-700"
            />
            {metrics.todayNetProfit !== undefined ? (
              <KpiCard
                label={t("net_profit")}
                value={`NPR ${metrics.todayNetProfit}`}
                sub={`Expenses: NPR ${metrics.todayExpenses}`}
                accent="text-emerald-700"
              />
            ) : (
              <KpiCard
                label="Today's Expenses"
                value={`NPR ${metrics.todayExpenses}`}
                sub={`Expiring 30d: ${metrics.expiringSoonCount}`}
              />
            )}
          </div>
        )}

        {metrics && (store?.enableBatchExpiry || store?.sector === "PHARMACY") && ((metrics.expiring90Count ?? 0) > 0 || (metrics.expiredBatchCount ?? 0) > 0 || metrics.expiringSoonCount > 0) && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
            <span className="font-semibold">Batch Expiry Watch</span>
            <div className="flex flex-wrap gap-3 font-medium">
              <span className="text-rose-700">Expired: {metrics.expiredBatchCount ?? 0}</span>
              <span>Expiring ≤ 30d: {metrics.expiringSoonCount}</span>
              <span>Expiring ≤ 90d: {metrics.expiring90Count ?? 0}</span>
            </div>
          </div>
        )}

        {store && store.role !== "INVENTORY" && (
          <>
            {store.role !== "ACCOUNTANT" && (
              <div className="grid gap-4 lg:grid-cols-2">
              <DayShiftCard
                activeShift={activeShift}
                recentShifts={recentShifts}
                onChanged={() => void loadFinance(store)}
              />

              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                <h3 className="mb-3.5 flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Receipt className="h-4 w-4 text-teal-700" />
                  {t("record_kharcha")}
                </h3>
                <form onSubmit={handleAddExpense} className="mb-3.5 flex flex-wrap gap-2 text-xs">
                  <select
                    value={expCat}
                    onChange={(e) => setExpCat(e.target.value as typeof expCat)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-slate-900 outline-none focus:border-teal-600"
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
                    placeholder="Expense description"
                    className="min-w-32 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 placeholder:text-slate-400 outline-none focus:border-teal-600"
                  />
                  <input
                    required
                    type="number"
                    step="0.01"
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    placeholder="NPR"
                    className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono tabular-nums text-slate-900 outline-none focus:border-teal-600"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-[#0f766e] px-4 py-2 font-semibold text-white hover:bg-[#115e59]"
                  >
                    Log
                  </button>
                </form>

                <div className="max-h-44 space-y-2 overflow-y-auto text-xs">
                  {expenses.length === 0 ? (
                    <div className="py-6 text-center text-slate-400">No expenses logged today.</div>
                  ) : (
                    expenses.slice(0, 8).map((ex) => (
                      <div
                        key={ex.id}
                        className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
                      >
                        <span className="text-slate-700">
                          {ex.title} <span className="text-slate-400">({ex.category})</span>
                        </span>
                        <span className="font-semibold tabular-nums text-rose-700">
                          -NPR {Number(ex.amount).toFixed(2)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
            )}

            <SalesHistoryCard
              sales={sales}
              role={store.role}
              onPrint={(sale) => setPrintSale(sale)}
              onReturn={(sale) => setReturnSale(sale)}
              onVoid={async (saleId) => {
                try {
                  await apiFetch(`/sales/${saleId}/void/`, {
                    method: "POST",
                    body: JSON.stringify({ reason: "Voided from Web POS" }),
                  });
                  notify("warning", "Sale voided", "Stock quantities & ledger reversed");
                  void loadFinance(store);
                } catch (err) {
                  notify(
                    "error",
                    "Void failed",
                    err instanceof Error ? err.message : "Could not void sale",
                  );
                }
              }}
            />
          </>
        )}
      </div>

      {printSale && store && (
        <ThermalSlipModal sale={printSale} store={store} onClose={() => setPrintSale(null)} />
      )}
      {returnSale && store && (
        <PartialReturnModal
          sale={returnSale}
          onReturned={() => {
            setReturnSale(null);
            void loadFinance(store);
          }}
          onClose={() => setReturnSale(null)}
        />
      )}
    </AppShell>
  );
}

function KpiCard({
  label,
  value,
  sub,
  accent = "text-slate-900",
}: {
  label: string;
  value: string;
  sub: string;
  accent?: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </div>
      <div className={`mt-1.5 text-lg font-semibold tabular-nums ${accent}`}>{value}</div>
      <div className="mt-0.5 text-[11px] text-slate-500">{sub}</div>
    </div>
  );
}
