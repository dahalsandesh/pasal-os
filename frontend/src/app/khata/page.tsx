"use client";

/**
 * Dual-ledger screen managing Customer Udharo (with WhatsApp reminders) and
 * Supplier Sahuji Khata payables with inline party creation & settlements.
 */
import { MessageCircle, Plus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { SettlePartyModal } from "@/components/khata/SettlePartyModal";
import { AppShell } from "@/components/layout/AppShell";
import { apiFetch, getActiveStore, loadStoredSession } from "@/lib/api-client";
import type { CustomerItem, StoreSummary, SupplierItem } from "@/lib/types";

export default function KhataPage() {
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
    await apiFetch(tab === "customers" ? "/customers/" : "/suppliers/", {
      method: "POST",
      body: JSON.stringify({ name: newName.trim(), phone: newPhone.trim() }),
    });
    setNewName("");
    setNewPhone("");
    void loadParties(store);
  };

  return (
    <AppShell
      onStoreChanged={(next) => {
        setStore(next);
        void loadParties(next);
      }}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTab("customers")}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold ${
                tab === "customers"
                  ? "bg-emerald-500 text-black"
                  : "border border-[#2b3444] bg-[#161b22] text-[#9aa5b5]"
              }`}
            >
              Customer Udharo ({customers.length})
            </button>
            {store?.role !== "CASHIER" && (
              <button
                type="button"
                onClick={() => setTab("suppliers")}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold ${
                  tab === "suppliers"
                    ? "bg-emerald-500 text-black"
                    : "border border-[#2b3444] bg-[#161b22] text-[#9aa5b5]"
                }`}
              >
                Supplier Sahuji ({suppliers.length})
              </button>
            )}
          </div>

          <form onSubmit={handleCreateParty} className="flex flex-wrap items-center gap-2 text-xs">
            <input
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={tab === "customers" ? "Customer Name" : "Distributor / Sahuji"}
              className="rounded-xl border border-[#2b3444] bg-[#161b22] px-3 py-1.5 text-white"
            />
            <input
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="Phone (98...)"
              className="rounded-xl border border-[#2b3444] bg-[#161b22] px-3 py-1.5 text-white"
            />
            <button
              type="submit"
              className="flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-1.5 font-bold text-black"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </form>
        </div>

        {tab === "customers" ? (
          <div className="grid gap-3 md:grid-cols-2">
            {customers.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between rounded-2xl border border-[#2b3444] bg-[#161b22] p-4"
              >
                <div>
                  <div className="text-sm font-bold text-white">{c.name}</div>
                  <div className="text-xs text-[#9aa5b5]">{c.phone || "No phone"}</div>
                  <div className="mt-1 font-mono text-sm font-bold text-amber-400">
                    Due: NPR {c.creditBalance}
                  </div>
                </div>
                <div className="flex flex-col gap-1.5 text-xs">
                  {c.phone && Number(c.creditBalance) > 0 && (
                    <a
                      href={c.whatsappReminderUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-center gap-1 rounded-lg bg-emerald-500/15 px-3 py-1.5 font-semibold text-emerald-400"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      WhatsApp
                    </a>
                  )}
                  <button
                    type="button"
                    disabled={Number(c.creditBalance) <= 0}
                    onClick={() =>
                      setSettling({
                        kind: "customer",
                        id: c.id,
                        name: c.name,
                        balance: c.creditBalance,
                      })
                    }
                    className="rounded-lg border border-[#2b3444] bg-[#1d232d] px-3 py-1.5 font-semibold text-white disabled:opacity-40"
                  >
                    Receive Cash
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {suppliers.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between rounded-2xl border border-[#2b3444] bg-[#161b22] p-4"
              >
                <div>
                  <div className="text-sm font-bold text-white">{s.name}</div>
                  <div className="text-xs text-[#9aa5b5]">{s.phone || s.address || "Distributor"}</div>
                  <div className="mt-1 font-mono text-sm font-bold text-sky-300">
                    Payable: NPR {s.payableBalance}
                  </div>
                </div>
                {store?.role === "OWNER" && (
                  <button
                    type="button"
                    disabled={Number(s.payableBalance) <= 0}
                    onClick={() =>
                      setSettling({
                        kind: "supplier",
                        id: s.id,
                        name: s.name,
                        balance: s.payableBalance,
                      })
                    }
                    className="rounded-lg border border-[#2b3444] bg-[#1d232d] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40"
                  >
                    Pay Sahuji
                  </button>
                )}
              </div>
            ))}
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
