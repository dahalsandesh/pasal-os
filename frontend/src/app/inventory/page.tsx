"use client";

/**
 * Inventory workspace supporting Day-1 onboarding, barcode-less item filtering & linking,
 * per-row +Stock shortcuts, mobile responsive cards, and live cross-tab synchronization.
 */
import { Barcode, PackagePlus, Pencil, QrCode } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { EmptyCatalogCard } from "@/components/inventory/EmptyCatalogCard";
import { InventoryMobileList } from "@/components/inventory/InventoryMobileList";
import { InventoryOverlays } from "@/components/inventory/InventoryOverlays";
import { InventoryToolbar, type InvFilter } from "@/components/inventory/InventoryToolbar";
import { AppShell } from "@/components/layout/AppShell";
import { ProductThumb } from "@/components/ui/CodeGraphics";
import { useToast } from "@/components/ui/ToastProvider";
import { usePosKeyboard } from "@/hooks/usePosKeyboard";
import { apiFetch, getActiveStore, loadStoredSession } from "@/lib/api-client";
import type { BarcodeLookupResponse, ProductItem, StoreSummary, SupplierItem } from "@/lib/types";

export default function InventoryPage() {
  const { notify } = useToast();
  const searchRef = useRef<HTMLInputElement | null>(null);
  const [store, setStore] = useState<StoreSummary | null>(null);
  const [items, setItems] = useState<ProductItem[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierItem[]>([]);
  const [filter, setFilter] = useState<InvFilter>("all");
  const [query, setQuery] = useState("");
  const [modalProduct, setModalProduct] = useState<ProductItem | "new" | null>(null);
  const [stockInProductId, setStockInProductId] = useState<string | null>(null);
  const [showStockIn, setShowStockIn] = useState(false);
  const [linkProduct, setLinkProduct] = useState<ProductItem | null>(null);
  const [unknownLookup, setUnknownLookup] = useState<BarcodeLookupResponse | null>(null);
  const [showCsv, setShowCsv] = useState(false);
  const [showMovements, setShowMovements] = useState(false);
  const [showPurchaseReturn, setShowPurchaseReturn] = useState(false);
  const [camOpen, setCamOpen] = useState(false);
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
  const showExpiry = Boolean(store?.enableBatchExpiry || store?.sector === "PHARMACY");
  const isSimple = store?.simpleMode ?? true;
  const expiredCount = items.filter((p) => p.hasExpiredStock).length;
  const lowCount = items.filter((p) => Number(p.totalStock) <= Number(p.lowStockThreshold)).length;
  const missingBarcodeCount = items.filter((p) => !p.barcode).length;

  const handleInventoryScan = useCallback(async (code: string) => {
    const clean = code.trim();
    if (!clean) return;
    setCamOpen(false);
    try {
      const lookup = await apiFetch<BarcodeLookupResponse>(`/products/lookup/?barcode=${encodeURIComponent(clean)}`);
      if (lookup.foundInStore && lookup.product) {
        if (canManage) {
          setStockInProductId(lookup.product.id);
          setShowStockIn(true);
        } else {
          setFilter("all");
          setQuery(lookup.product.barcode || lookup.product.sku);
        }
        notify("info", `Found: ${lookup.product.name}`, canManage ? "Ready to add stock" : undefined);
      } else {
        setUnknownLookup(lookup);
      }
    } catch {
      setFilter("all");
      setQuery(clean);
    }
  }, [canManage, notify]);

  const anyModalOpen = Boolean(modalProduct || showStockIn || linkProduct || unknownLookup || showCsv || showMovements || showPurchaseReturn || camOpen || batchProduct || labelProduct);
  usePosKeyboard({ searchRef, modalOpen: anyModalOpen, onBarcodeScan: (code) => void handleInventoryScan(code) });

  return (
    <AppShell
      onStoreChanged={(next) => {
        setStore(next);
        setFilter("all");
        void loadData(next, "all", query);
      }}
    >
      <div className="space-y-4">
        <InventoryToolbar
          filter={filter}
          query={query}
          searchRef={searchRef}
          canManage={canManage}
          isSimple={isSimple}
          showExpiry={showExpiry}
          showReturn={(showExpiry || !isSimple || Boolean(store?.enableWholesale) || store?.sector === "CLOTHING") && items.length > 0}
          counts={{ low: lowCount, missingBarcode: missingBarcodeCount, expired: expiredCount }}
          onFilter={setFilter}
          onQuery={setQuery}
          onOpenCam={() => setCamOpen(true)}
          onOpenMovements={() => setShowMovements(true)}
          onOpenReturn={() => setShowPurchaseReturn(true)}
          onOpenStockIn={() => { setStockInProductId(null); setShowStockIn(true); }}
          onOpenCsv={() => setShowCsv(true)}
          onOpenAdd={() => setModalProduct("new")}
        />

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
                enableBatchExpiry={showExpiry}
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
                      {showExpiry && <th className="px-4 py-3">Expiry / Batch</th>}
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
                            {showExpiry && (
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

      <InventoryOverlays
        store={store}
        items={items}
        suppliers={suppliers}
        canManage={canManage}
        showExpiry={showExpiry}
        modalProduct={modalProduct}
        showStockIn={showStockIn}
        stockInProductId={stockInProductId}
        linkProduct={linkProduct}
        showCsv={showCsv}
        batchProduct={batchProduct}
        labelProduct={labelProduct}
        showMovements={showMovements}
        showPurchaseReturn={showPurchaseReturn}
        camOpen={camOpen}
        unknownLookup={unknownLookup}
        onReload={() => store && void loadData(store, filter, query)}
        onCloseProductModal={() => setModalProduct(null)}
        onOpenStockIn={() => { setStockInProductId(null); setShowStockIn(true); }}
        onCloseStockIn={() => { setShowStockIn(false); setStockInProductId(null); }}
        onCloseLink={() => setLinkProduct(null)}
        onCloseCsv={() => setShowCsv(false)}
        onCloseBatch={() => setBatchProduct(null)}
        onCloseLabel={() => setLabelProduct(null)}
        onCloseMovements={() => setShowMovements(false)}
        onCloseReturn={() => setShowPurchaseReturn(false)}
        onOpenCam={() => setCamOpen(true)}
        onCloseCam={() => setCamOpen(false)}
        onCamDetected={(code) => void handleInventoryScan(code)}
        onCloseUnknown={() => setUnknownLookup(null)}
        onOpenAdd={() => setModalProduct("new")}
      />
    </AppShell>
  );
}
