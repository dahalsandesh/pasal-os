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
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {filterTabs
              .filter((t) => t.show)
              .map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                    filter === tab.id
                      ? "bg-[#0f766e] text-white shadow-xs"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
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
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
              >
                <Boxes className="h-3.5 w-3.5 text-teal-700" />
                Stock-In
              </button>
              <button
                type="button"
                onClick={() => setShowCsv(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
              >
                <Upload className="h-3.5 w-3.5 text-slate-500" />
                CSV
              </button>
              <button
                type="button"
                onClick={() => setShowCreate(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f766e] px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#115e59]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Product
              </button>
            </div>
          )}
        </div>

        <div className="flex h-10 items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 shadow-xs focus-within:border-teal-600">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by product name, SKU, barcode..."
            className="w-full bg-transparent text-xs text-slate-900 placeholder:text-slate-400 outline-none"
          />
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">Item / SKU</th>
                  <th className="px-4 py-3">Barcode</th>
                  <th className="px-4 py-3 text-right">Stock</th>
                  {store?.role !== "CASHIER" && <th className="px-4 py-3 text-right">Cost NPR</th>}
                  <th className="px-4 py-3 text-right">Sell NPR</th>
                  {store?.sector === "PHARMACY" && <th className="px-5 py-3">Next Expiry</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-5 py-12 text-center text-xs text-slate-500"
                    >
                      No products matched this filter. Add items or record Stock-In above.
                    </td>
                  </tr>
                ) : (
                  items.map((p) => {
                    const low = Number(p.totalStock) <= Number(p.lowStockThreshold);
                    return (
                      <tr key={p.id} className="hover:bg-slate-50/80">
                        <td className="px-5 py-3">
                          <div className="font-semibold text-slate-900">{p.name}</div>
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            <span className="font-mono">{p.sku}</span> • {p.category}
                            {p.genericComposition ? ` • ${p.genericComposition}` : ""}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] tabular-nums text-slate-500">
                          {p.barcode || "—"}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span
                            className={`inline-flex rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                              low
                                ? "border-amber-200 bg-amber-50 text-amber-800"
                                : "border-emerald-200 bg-emerald-50 text-emerald-700"
                            }`}
                          >
                            {Number(p.totalStock)} {p.baseUnit}
                          </span>
                        </td>
                        {store?.role !== "CASHIER" && (
                          <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-600">
                            {p.costPrice ? Number(p.costPrice).toFixed(2) : "—"}
                          </td>
                        )}
                        <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-slate-900">
                          {Number(p.sellingPrice).toFixed(2)}
                        </td>
                        {store?.sector === "PHARMACY" && (
                          <td className="px-5 py-3">
                            <button
                              type="button"
                              onClick={() => setBatchProduct(p)}
                              className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold ${
                                p.hasExpiredStock
                                  ? "border-rose-200 bg-rose-50 text-rose-700"
                                  : "border-teal-200 bg-teal-50 text-teal-700 hover:bg-teal-100"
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
                  })
                )}
              </tbody>
            </table>
          </div>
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
