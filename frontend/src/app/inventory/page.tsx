"use client";

/**
 * Inventory workspace supporting Day-1 onboarding, barcode-less item filtering & linking,
 * per-row +Stock shortcuts, mobile responsive cards, and live cross-tab synchronization.
 */
import { Barcode, Boxes, History, PackagePlus, Pencil, Plus, QrCode, Search, Upload } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { CsvImportModal } from "@/components/inventory/CsvImportModal";
import { EmptyCatalogCard } from "@/components/inventory/EmptyCatalogCard";
import { InventoryMobileList } from "@/components/inventory/InventoryMobileList";
import { InventoryMovementsModal } from "@/components/inventory/InventoryMovementsModal";
import { LabelPrintModal } from "@/components/inventory/LabelPrintModal";
import { LinkBarcodeModal } from "@/components/inventory/LinkBarcodeModal";
import { ProductBatchesModal } from "@/components/inventory/ProductBatchesModal";
import { ProductCreateModal } from "@/components/inventory/ProductCreateModal";
import { QuickStockInModal } from "@/components/inventory/QuickStockInModal";
import { AppShell } from "@/components/layout/AppShell";
import { ProductThumb } from "@/components/ui/CodeGraphics";
import { apiFetch, getActiveStore, loadStoredSession } from "@/lib/api-client";
import { useLocale } from "@/lib/i18n";
import type { ProductItem, StoreSummary, SupplierItem } from "@/lib/types";

type InvFilter = "all" | "low_stock" | "missing_barcode" | "expiring_soon" | "expired" | "menu_only";

export default function InventoryPage() {
  const { t } = useLocale();
  const [store, setStore] = useState<StoreSummary | null>(null);
  const [items, setItems] = useState<ProductItem[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierItem[]>([]);
  const [filter, setFilter] = useState<InvFilter>("all");
  const [query, setQuery] = useState("");
  const [modalProduct, setModalProduct] = useState<ProductItem | "new" | null>(null);
  const [stockInProductId, setStockInProductId] = useState<string | null>(null);
  const [showStockIn, setShowStockIn] = useState(false);
  const [linkProduct, setLinkProduct] = useState<ProductItem | null>(null);
  const [showCsv, setShowCsv] = useState(false);
  const [showMovements, setShowMovements] = useState(false);
  const [batchProduct, setBatchProduct] = useState<ProductItem | null>(null);
  const [labelProduct, setLabelProduct] = useState<ProductItem | null>(null);

  const loadData = useCallback(async (active: StoreSummary, f: InvFilter, q: string) => {
    const params = new URLSearchParams({ filter: f });
    if (q.trim()) params.set("q", q.trim());
    const prodRes = await apiFetch<{ items: ProductItem[] }>(`/products/?${params.toString()}`);
    setItems(prodRes.items);
    if (active.role !== "CASHIER" && active.role !== "ACCOUNTANT") {
      const supRes = await apiFetch<{ suppliers: SupplierItem[] }>("/suppliers/");
      setSuppliers(supRes.suppliers);
    }
  }, []);

  useEffect(() => {
    const active = getActiveStore(loadStoredSession());
    if (!active) return;
    setStore(active);
    void loadData(active, filter, query);

    if (typeof BroadcastChannel === "undefined") return;
    const ch = new BroadcastChannel("pasalos_store_events");
    ch.onmessage = () => void loadData(active, filter, query);
    return () => ch.close();
  }, [filter, query, loadData]);

  const canManage = store?.role === "OWNER" || store?.role === "MANAGER" || store?.role === "INVENTORY";
  const expiredCount = items.filter((p) => p.hasExpiredStock).length;
  const lowCount = items.filter((p) => Number(p.totalStock) <= Number(p.lowStockThreshold)).length;
  const missingBarcodeCount = items.filter((p) => !p.barcode).length;

  const filterTabs: Array<{ id: InvFilter; label: string; show: boolean }> = [
    { id: "all", label: "All Items", show: true },
    { id: "low_stock", label: `Low Stock (${lowCount})`, show: true },
    { id: "missing_barcode", label: `No Barcode (${missingBarcodeCount})`, show: true },
    { id: "expiring_soon", label: "Expiring 60d", show: store?.sector === "PHARMACY" },
    { id: "expired", label: expiredCount > 0 ? `Expired (${expiredCount})` : "Expired", show: store?.sector === "PHARMACY" },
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
            {filterTabs.filter((x) => x.show).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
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
              <button type="button" onClick={() => setShowMovements(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                <History className="h-3.5 w-3.5 text-slate-500" />
                {t("stock_ledger")}
              </button>
              <button type="button" onClick={() => { setStockInProductId(null); setShowStockIn(true); }} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                <Boxes className="h-3.5 w-3.5 text-teal-700" />
                {t("stock_in")}
              </button>
              <button type="button" onClick={() => setShowCsv(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                <Upload className="h-3.5 w-3.5 text-slate-500" />
                CSV
              </button>
              <button type="button" onClick={() => setModalProduct("new")} className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f766e] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#115e59]">
                <Plus className="h-3.5 w-3.5" />
                {t("add_product")}
              </button>
            </div>
          )}
        </div>

        <div className="flex h-10 items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 shadow-xs focus-within:border-teal-600">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by product name, SKU, barcode, or composition..."
            className="w-full bg-transparent text-xs text-slate-900 placeholder:text-slate-400 outline-none"
          />
        </div>

        {store && items.length === 0 && filter === "all" && !query.trim() ? (
          <EmptyCatalogCard
            sector={store.sector}
            canManage={canManage}
            onSeeded={() => void loadData(store, filter, query)}
            onOpenCsv={() => setShowCsv(true)}
            onOpenAdd={() => setModalProduct("new")}
          />
        ) : (
          <>
            {store && (
              <InventoryMobileList
                items={items}
                sector={store.sector}
                canManage={canManage}
                onRestock={(p) => { setStockInProductId(p.id); setShowStockIn(true); }}
                onLinkBarcode={(p) => setLinkProduct(p)}
                onEdit={(p) => setModalProduct(p)}
                onBatches={(p) => setBatchProduct(p)}
                onLabel={(p) => setLabelProduct(p)}
              />
            )}

            <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs md:block">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Item / SKU</th>
                      <th className="px-4 py-3">Barcode</th>
                      <th className="px-4 py-3 text-right">Stock</th>
                      {store?.role !== "CASHIER" && <th className="px-4 py-3 text-right">Cost NPR</th>}
                      <th className="px-4 py-3 text-right">Sell NPR</th>
                      {store?.sector === "PHARMACY" && <th className="px-4 py-3">Expiry / Batch</th>}
                      <th className="px-5 py-3 text-right">Quick Tools</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {items.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-5 py-10 text-center text-slate-500">
                          No products matched this filter.
                        </td>
                      </tr>
                    ) : (
                      items.map((p) => {
                        const low = Number(p.totalStock) <= Number(p.lowStockThreshold);
                        return (
                          <tr key={p.id} className="hover:bg-slate-50/80">
                            <td className="px-5 py-3">
                              <div className="flex items-center gap-3">
                                <ProductThumb imageUrl={p.imageUrl} name={p.name} />
                                <div>
                                  <div className="font-semibold text-slate-900">{p.name}</div>
                                  <div className="mt-0.5 text-[11px] text-slate-500">
                                    <span className="font-mono">{p.sku}</span> • {p.category}
                                    {p.genericComposition ? ` • ${p.genericComposition}` : ""}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                              {p.barcode ? (
                                p.barcode
                              ) : canManage ? (
                                <button
                                  type="button"
                                  onClick={() => setLinkProduct(p)}
                                  className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 font-sans text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                                >
                                  <Barcode className="h-3 w-3" />
                                  Link Barcode
                                </button>
                              ) : (
                                "—"
                              )}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <span className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-semibold tabular-nums ${low ? "border-amber-200 bg-amber-50 text-amber-800" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}>
                                {Number(p.totalStock)} {p.baseUnit}
                              </span>
                            </td>
                            {store?.role !== "CASHIER" && (
                              <td className="px-4 py-3 text-right tabular-nums text-slate-600">
                                {p.costPrice ? Number(p.costPrice).toFixed(2) : "—"}
                              </td>
                            )}
                            <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                              {Number(p.sellingPrice).toFixed(2)}
                            </td>
                            {store?.sector === "PHARMACY" && (
                              <td className="px-4 py-3">
                                <button type="button" onClick={() => setBatchProduct(p)} className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold ${p.hasExpiredStock ? "border-rose-200 bg-rose-50 text-rose-700" : "border-teal-200 bg-teal-50 text-teal-700 hover:bg-teal-100"}`}>
                                  {p.nearestExpiryDate ? new Date(p.nearestExpiryDate).toLocaleDateString() : "Batches"}
                                </button>
                              </td>
                            )}
                            <td className="px-5 py-3 text-right">
                              <div className="inline-flex gap-1.5">
                                {canManage && (
                                  <button type="button" onClick={() => { setStockInProductId(p.id); setShowStockIn(true); }} title="Add Stock" className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2 py-1 text-[11px] font-semibold text-teal-800 hover:bg-teal-100">
                                    <PackagePlus className="h-3.5 w-3.5" />
                                    +Stock
                                  </button>
                                )}
                                <button type="button" onClick={() => setLabelProduct(p)} title="Print Label" className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:text-teal-700">
                                  <QrCode className="h-3.5 w-3.5" />
                                </button>
                                {canManage && (
                                  <button type="button" onClick={() => setModalProduct(p)} title="Edit Item" className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:text-slate-900">
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>

      {modalProduct && store && (
        <ProductCreateModal sector={store.sector} editingProduct={modalProduct === "new" ? null : modalProduct} onCreated={() => { setModalProduct(null); void loadData(store, filter, query); }} onClose={() => setModalProduct(null)} />
      )}
      {showStockIn && store && (
        <QuickStockInModal sector={store.sector} products={items} suppliers={suppliers} initialProductId={stockInProductId ?? undefined} onSuccess={() => { setShowStockIn(false); setStockInProductId(null); void loadData(store, filter, query); }} onClose={() => { setShowStockIn(false); setStockInProductId(null); }} />
      )}
      {linkProduct && store && (
        <LinkBarcodeModal product={linkProduct} onLinked={() => { setLinkProduct(null); void loadData(store, filter, query); }} onClose={() => setLinkProduct(null)} />
      )}
      {showCsv && store && (
        <CsvImportModal onImported={() => { setShowCsv(false); void loadData(store, filter, query); }} onClose={() => setShowCsv(false)} />
      )}
      {batchProduct && store && (
        <ProductBatchesModal product={batchProduct} canManage={canManage} onAdjusted={() => void loadData(store, filter, query)} onClose={() => setBatchProduct(null)} />
      )}
      {labelProduct && store && (
        <LabelPrintModal product={labelProduct} storeName={store.storeName} onClose={() => setLabelProduct(null)} />
      )}
      {showMovements && <InventoryMovementsModal onClose={() => setShowMovements(false)} />}
    </AppShell>
  );
}
