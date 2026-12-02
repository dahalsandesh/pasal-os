"use client";

/**
 * Dual-ledger screen managing Customer Udharo (with WhatsApp reminders) and
 * Supplier Sahuji Khata payables with inline party creation & settlements.
 */
import { MessageCircle, Plus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { SettlePartyModal } from "@/components/khata/SettlePartyModal";
import { AppShell } from "@/components/layout/AppShell";
import { useToast } from "@/components/ui/ToastProvider";
import { apiFetch, getActiveStore, loadStoredSession } from "@/lib/api-client";
import { useLocale } from "@/lib/i18n";
import type { CustomerItem, StoreSummary, SupplierItem } from "@/lib/types";

export default function KhataPage() {
  const { notify } = useToast();
  const { t } = useLocale();
  const [store, setStore] = useState<StoreSummary | null>(null);
  const [tab, setTab] = useState<"customers" | "suppliers">("customers");
  const [customers, setCustomers] = useState<CustomerItem[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierItem[]>([]);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [settling, setSettling] = useState<{
    kind: "customer" | "supplier";
    id: string;
    name: string;
    balance: string;
  } | null>(null);

  const loadParties = useCallback(async (active: StoreSummary) => {
    const cust = await apiFetch<{ customers: CustomerItem[] }>("/customers/").catch(() => ({
      customers: [],
    }));
    setCustomers(cust.customers);
    if (active.role !== "CASHIER") {
      const sup = await apiFetch<{ suppliers: SupplierItem[] }>("/suppliers/").catch(() => ({
        suppliers: [],
      }));
      setSuppliers(sup.suppliers);
    } else {
      setSuppliers([]);
    }
  }, []);

  useEffect(() => {
    const active = getActiveStore(loadStoredSession());
    if (active) {
      setStore(active);
      void loadParties(active);
    }
  }, [loadParties]);

  const handleCreateParty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !store) return;
    try {
      await apiFetch(tab === "customers" ? "/customers/" : "/suppliers/", {
        method: "POST",
        body: JSON.stringify({ name: newName.trim(), phone: newPhone.trim() }),
      });
      notify(
        "success",
        tab === "customers" ? "Customer added" : "Supplier added",
        newName.trim(),
      );
      setNewName("");
      setNewPhone("");
      void loadParties(store);
    } catch (err) {
      notify("error", "Create failed", err instanceof Error ? err.message : "Could not add party");
    }
  };

  return (
    <AppShell
      onStoreChanged={(next) => {
        setStore(next);
        void loadParties(next);
      }}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTab("customers")}
              className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
                tab === "customers"
                  ? "bg-[#0f766e] text-white shadow-xs"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {t("cust_udharo")} ({customers.length})
            </button>
            {store?.role !== "CASHIER" && (
              <button
                type="button"
                onClick={() => setTab("suppliers")}
                className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
                  tab === "suppliers"
                    ? "bg-[#0f766e] text-white shadow-xs"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {t("sup_sahuji")} ({suppliers.length})
              </button>
            )}
          </div>

          <form onSubmit={handleCreateParty} className="flex flex-wrap items-center gap-2 text-xs">
            <input
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={tab === "customers" ? "Customer Name" : "Distributor / Sahuji"}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 placeholder:text-slate-400 outline-none focus:border-teal-600"
            />
            <input
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="Phone (98...)"
              className="w-32 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-slate-900 placeholder:text-slate-400 outline-none focus:border-teal-600"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f766e] px-3.5 py-2 font-semibold text-white shadow-xs hover:bg-[#115e59]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Party
            </button>
          </form>
        </div>

        {tab === "customers" ? (
          customers.length === 0 ? (
            <EmptyLedger label="No credit customers added yet." />
          ) : (
            <div className="grid gap-3.5 md:grid-cols-2">
              {customers.map((c) => {
                const due = Number(c.creditBalance);
                return (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
                  >
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{c.name}</div>
                      <div className="mt-0.5 text-xs tabular-nums text-slate-500">
                        {c.phone || "No phone"}
                      </div>
                      <div
                        className={`mt-2 text-sm font-semibold tabular-nums ${
                          due > 0 ? "text-amber-700" : "text-slate-400"
                        }`}
                      >
                        Due: NPR {due.toFixed(2)}
                      </div>
                    </div>
                    <div className="flex flex-col gap-2 text-xs">
                      {c.phone && due > 0 && (
                        <a
                          href={c.whatsappReminderUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          WhatsApp
                        </a>
                      )}
                      {store?.role !== "ACCOUNTANT" && (
                        <button
                          type="button"
                          disabled={due <= 0}
                          onClick={() =>
                            setSettling({
                              kind: "customer",
                              id: c.id,
                              name: c.name,
                              balance: c.creditBalance,
                            })
                          }
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          Receive Cash
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : suppliers.length === 0 ? (
          <EmptyLedger label="No suppliers or distributors added yet." />
        ) : (
          <div className="grid gap-3.5 md:grid-cols-2">
            {suppliers.map((s) => {
              const payable = Number(s.payableBalance);
              return (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
                >
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{s.name}</div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      {s.phone || s.address || "Distributor"}
                    </div>
                    <div
                      className={`mt-2 text-sm font-semibold tabular-nums ${
                        payable > 0 ? "text-teal-700" : "text-slate-400"
                      }`}
                    >
                      Payable: NPR {payable.toFixed(2)}
                    </div>
                  </div>
                  {(store?.role === "OWNER" || store?.role === "MANAGER") && (
                    <button
                      type="button"
                      disabled={payable <= 0}
                      onClick={() =>
                        setSettling({
                          kind: "supplier",
                          id: s.id,
                          name: s.name,
                          balance: s.payableBalance,
                        })
                      }
                      className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Pay Sahuji
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {settling && store && (
        <SettlePartyModal
          kind={settling.kind}
          partyId={settling.id}
          partyName={settling.name}
          currentBalance={settling.balance}
          onSettled={() => {
            setSettling(null);
            void loadParties(store);
          }}
          onClose={() => setSettling(null)}
        />
      )}
    </AppShell>
  );
}

function EmptyLedger({ label }: { label: string }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white py-12 text-center text-xs text-slate-500">
      {label}
    </div>
  );
}
