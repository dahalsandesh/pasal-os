"use client";

/**
 * Inventory catalog view supporting sector-aware filters (Pharmacy Expiry vs Cafe Menu),
 * live search, Stock-In logging, CSV import, and role-safe cost column visibility.
 */
import { Boxes, Plus, Search, Upload } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { CsvImportModal } from "@/components/inventory/CsvImportModal";
import { ProductBatchesModal } from "@/components/inventory/ProductBatchesModal";
import { ProductCreateModal } from "@/components/inventory/ProductCreateModal";
import { QuickStockInModal } from "@/components/inventory/QuickStockInModal";
import { AppShell } from "@/components/layout/AppShell";
import { apiFetch, getActiveStore, loadStoredSession } from "@/lib/api-client";
import type { ProductItem, StoreSummary, SupplierItem } from "@/lib/types";

type InvFilter = "all" | "low_stock" | "expiring_soon" | "expired" | "menu_only";

export default function InventoryPage() {
  const [store, setStore] = useState<StoreSummary | null>(null);
  const [items, setItems] = useState<ProductItem[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierItem[]>([]);
  const [filter, setFilter] = useState<InvFilter>("all");
  const [query, setQuery] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [showStockIn, setShowStockIn] = useState(false);
  const [showCsv, setShowCsv] = useState(false);
  const [batchProduct, setBatchProduct] = useState<ProductItem | null>(null);

  const loadData = useCallback(async (active: StoreSummary, f: InvFilter, q: string) => {
    const params = new URLSearchParams({ filter: f });
    if (q.trim()) params.set("q", q.trim());
    const prodRes = await apiFetch<{ items: ProductItem[] }>(`/products/?${params.toString()}`);
    setItems(prodRes.items);
    if (active.role !== "CASHIER") {
      const supRes = await apiFetch<{ suppliers: SupplierItem[] }>("/suppliers/");
      setSuppliers(supRes.suppliers);
    }
  }, []);

  useEffect(() => {
    const active = getActiveStore(loadStoredSession());
    if (active) {
      setStore(active);
      void loadData(active, filter, query);
    }
  }, [filter, query, loadData]);

  const canManage = store?.role !== "CASHIER";
  const filterTabs: Array<{ id: InvFilter; label: string; show: boolean }> = [
    { id: "all", label: "All Items", show: true },
    { id: "low_stock", label: "Low Stock", show: true },
    { id: "expiring_soon", label: "Expiring 60d", show: store?.sector === "PHARMACY" },
    { id: "expired", label: "Expired Batches", show: store?.sector === "PHARMACY" },
    { id: "menu_only", label: "Cafe Menu", show: store?.sector === "CAFE" },
  ];

  return (
    <AppShell
      onStoreChanged={(next) => {
        setStore(next);
        setFilter("all");
        void loadData(next, "all", query);
      }}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {filterTabs
              .filter((t) => t.show)
              .map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                    filter === tab.id
                      ? "bg-emerald-500 text-black"
                      : "border border-[#2b3444] bg-[#161b22] text-[#9aa5b5]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
          </div>

          {canManage && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowStockIn(true)}
                className="flex items-center gap-1.5 rounded-xl bg-sky-500 px-3 py-1.5 text-xs font-bold text-black"
              >
                <Boxes className="h-3.5 w-3.5" />
                Stock-In
              </button>
              <button
                type="button"
                onClick={() => setShowCsv(true)}
                className="flex items-center gap-1.5 rounded-xl border border-[#2b3444] bg-[#161b22] px-3 py-1.5 text-xs text-white"
              >
                <Upload className="h-3.5 w-3.5" />
                CSV
              </button>
              <button
                type="button"
                onClick={() => setShowCreate(true)}
                className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-bold text-black"
              >
                <Plus className="h-3.5 w-3.5" />
                Product
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-[#2b3444] bg-[#161b22] px-3.5 py-2">
          <Search className="h-4 w-4 text-[#9aa5b5]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by product name, SKU, barcode..."
            className="w-full bg-transparent text-xs text-white outline-none"
          />
        </div>

        <div className="overflow-x-auto rounded-2xl border border-[#2b3444] bg-[#161b22]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#2b3444] text-[11px] uppercase text-[#9aa5b5]">
              <tr>
                <th className="px-4 py-3">Item / SKU</th>
                <th className="px-4 py-3">Barcode</th>
                <th className="px-4 py-3 text-right">Stock</th>
                {store?.role !== "CASHIER" && <th className="px-4 py-3 text-right">Cost</th>}
                <th className="px-4 py-3 text-right">Sell NPR</th>
                {store?.sector === "PHARMACY" && <th className="px-4 py-3">Next Expiry</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2b3444]">
              {items.map((p) => {
                const low = Number(p.totalStock) <= Number(p.lowStockThreshold);
                return (
                  <tr key={p.id} className="hover:bg-[#1d232d]/60">
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-white">{p.name}</div>
                      <div className="text-[11px] text-[#9aa5b5]">
                        {p.sku} • {p.category}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-[#9aa5b5]">
                      {p.barcode || "—"}
                    </td>
                    <td
                      className={`px-4 py-2.5 text-right font-mono font-bold ${
                        low ? "text-amber-400" : "text-emerald-400"
                      }`}
                    >
                      {Number(p.totalStock)} {p.baseUnit}
                    </td>
                    {store?.role !== "CASHIER" && (
                      <td className="px-4 py-2.5 text-right font-mono text-[#9aa5b5]">
                        {p.costPrice ? Number(p.costPrice).toFixed(2) : "—"}
                      </td>
                    )}
                    <td className="px-4 py-2.5 text-right font-mono font-bold text-white">
                      {Number(p.sellingPrice).toFixed(2)}
                    </td>
                    {store?.sector === "PHARMACY" && (
                      <td className="px-4 py-2.5">
                        <button
                          type="button"
                          onClick={() => setBatchProduct(p)}
                          className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                            p.hasExpiredStock
                              ? "bg-rose-500/20 text-rose-300"
                              : "bg-sky-500/15 text-sky-300"
                          }`}
                        >
                          {p.nearestExpiryDate
                            ? new Date(p.nearestExpiryDate).toLocaleDateString()
                            : "View Batches"}
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {showCreate && store && (
        <ProductCreateModal
          sector={store.sector}
          onCreated={() => {
            setShowCreate(false);
            void loadData(store, filter, query);
          }}
          onClose={() => setShowCreate(false)}
        />
      )}
      {showStockIn && store && (
        <QuickStockInModal
          sector={store.sector}
          products={items}
          suppliers={suppliers}
          onSuccess={() => {
            setShowStockIn(false);
            void loadData(store, filter, query);
          }}
          onClose={() => setShowStockIn(false)}
        />
      )}
      {showCsv && store && (
        <CsvImportModal
          onImported={() => {
            setShowCsv(false);
            void loadData(store, filter, query);
          }}
          onClose={() => setShowCsv(false)}
        />
      )}
      {batchProduct && (
        <ProductBatchesModal product={batchProduct} onClose={() => setBatchProduct(null)} />
      )}
    </AppShell>
  );
}
