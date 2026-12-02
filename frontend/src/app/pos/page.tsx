"use client";

/**
 * Primary Web POS workspace connecting WebSocket remote scans/checkout triggers,
 * out-of-stock quick rescue, empty catalog onboarding, mobile sticky cart bar, and thermal slips.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EmptyCatalogCard } from "@/components/inventory/EmptyCatalogCard";
import { AppShell } from "@/components/layout/AppShell";
import { CafeTabsPanel } from "@/components/pos/CafeTabsPanel";
import { PosBridgeBanner } from "@/components/pos/PosBridgeBanner";
import { PosCartPanel } from "@/components/pos/PosCartPanel";
import { PosOverlays } from "@/components/pos/PosOverlays";
import { PosProductGrid } from "@/components/pos/PosProductGrid";
import { useToast } from "@/components/ui/ToastProvider";
import { usePosKeyboard } from "@/hooks/usePosKeyboard";
import { apiFetch, broadcastStoreChange, getActiveStore, loadStoredSession } from "@/lib/api-client";
import { buildLiveCartSnapshot, switchCartPriceTier, type CartLineDraft } from "@/lib/print-slip";
import type {
  BarcodeLookupResponse,
  CustomerItem,
  PaymentMethod,
  PriceTier,
  ProductItem,
  SaleRecord,
  SseScanEvent,
  StoreSummary,
  SupplierItem,
} from "@/lib/types";

export default function PosPage() {
  const { notify } = useToast();
  const [store, setStore] = useState<StoreSummary | null>(null);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [customers, setCustomers] = useState<CustomerItem[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierItem[]>([]);
  const [tabs, setTabs] = useState<SaleRecord[]>([]);
  const [query, setQuery] = useState("");
  const [barcodeInput, setBarcodeInput] = useState("");
  const [cart, setCart] = useState<CartLineDraft[]>([]);
  const [priceTier, setPriceTier] = useState<PriceTier>("RETAIL");
  const [unknownLookup, setUnknownLookup] = useState<BarcodeLookupResponse | null>(null);
  const [restockProductId, setRestockProductId] = useState<string | null>(null);
  const [completedSale, setCompletedSale] = useState<SaleRecord | null>(null);
  const [remoteTrigger, setRemoteTrigger] = useState<{
    id: number;
    action: "SHOW_QR" | "CHECKOUT";
    paymentMethod?: "CASH" | "QR_DIGITAL";
  } | null>(null);
  const barcodeRef = useRef<HTMLInputElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

  const canManage = store?.role === "OWNER" || store?.role === "MANAGER" || store?.role === "INVENTORY";

  const loadPosData = useCallback(async (activeStore: StoreSummary) => {
    try {
      const [prodRes, custRes] = await Promise.all([
        apiFetch<{ items: ProductItem[] }>("/products/"),
        apiFetch<{ customers: CustomerItem[] }>("/customers/").catch(() => ({ customers: [] })),
      ]);
      setProducts(prodRes.items);
      setCustomers(custRes.customers);
      if (activeStore.role !== "CASHIER" && activeStore.role !== "ACCOUNTANT") {
        const supRes = await apiFetch<{ suppliers: SupplierItem[] }>("/suppliers/").catch(() => ({ suppliers: [] }));
        setSuppliers(supRes.suppliers);
      }
      if (activeStore.sector === "CAFE") {
        const tabRes = await apiFetch<{ tabs: SaleRecord[] }>("/sales/tabs/");
        setTabs(tabRes.tabs);
      } else {
        setTabs([]);
      }
    } catch (err) {
      notify("error", "Catalog load failed", err instanceof Error ? err.message : undefined);
    }
  }, [notify]);

  useEffect(() => {
    const active = getActiveStore(loadStoredSession());
    if (!active) return;
    setStore(active);
    void loadPosData(active);
    if (typeof BroadcastChannel === "undefined") return;
    const ch = new BroadcastChannel("pasalos_store_events");
    ch.onmessage = () => void loadPosData(active);
    return () => ch.close();
  }, [loadPosData]);

  const addProductToCart = useCallback((product: ProductItem) => {
    if (Number(product.totalStock) <= 0) {
      if (canManage) {
        setRestockProductId(product.id);
        notify("warning", `${product.name} is out of stock`, "Add opening/restock quantity to bill.");
      } else {
        notify("error", `${product.name} has 0 stock`, "Ask Manager/Inventory to restock.");
      }
      return;
    }
    setCart((prev) => {
      const existing = prev.find((l) => l.productId === product.id);
      if (existing) {
        return prev.map((l) => (l.productId === product.id ? { ...l, quantity: l.quantity + 1 } : l));
      }
      return [...prev, {
        productId: product.id,
        name: product.name,
        retailPrice: Number.parseFloat(product.sellingPrice),
        wholesalePrice: product.wholesalePrice ? Number.parseFloat(product.wholesalePrice) : null,
        sellingPrice: Number.parseFloat(
          priceTier === "WHOLESALE" && product.wholesalePrice ? product.wholesalePrice : product.sellingPrice,
        ),
        quantity: 1,
        baseUnit: product.baseUnit,
        packSize: product.packSize,
        variant: product.variant,
      }];
    });
  }, [canManage, notify, priceTier]);

  const handleBarcodeLookup = useCallback(async (code: string) => {
    const clean = code.trim();
    if (!clean) return;
    setBarcodeInput("");
    try {
      const lookup = await apiFetch<BarcodeLookupResponse>(`/products/lookup/?barcode=${encodeURIComponent(clean)}`);
      if (lookup.foundInStore && lookup.product) addProductToCart(lookup.product);
      else setUnknownLookup(lookup);
    } catch (err) {
      notify("error", "Barcode lookup failed", err instanceof Error ? err.message : undefined);
    }
  }, [addProductToCart, notify]);

  usePosKeyboard({
    barcodeRef,
    searchRef,
    modalOpen: Boolean(unknownLookup || completedSale || restockProductId),
    onBarcodeScan: (code) => void handleBarcodeLookup(code),
    onEscape: () => { setUnknownLookup(null); setCompletedSale(null); setRestockProductId(null); },
  });

  const handleRemoteScan = useCallback((event: SseScanEvent) => {
    if (event.found && event.product) addProductToCart(event.product);
    else if (event.barcode) void handleBarcodeLookup(event.barcode);
  }, [addProductToCart, handleBarcodeLookup]);

  const handleRemoteAction = useCallback((event: SseScanEvent) => {
    const act = event.action;
    if (!act) return;
    if (act === "CLEAR_CART") { setCart([]); notify("info", "Cart cleared remotely from Mobile"); }
    else if (act === "ADD_QTY" && event.productId) {
      setCart((prev) => prev.map((l) => (l.productId === event.productId ? { ...l, quantity: l.quantity + 1 } : l)));
    } else if (act === "SUB_QTY" && event.productId) {
      setCart((prev) => prev.map((l) => (l.productId === event.productId ? { ...l, quantity: l.quantity - 1 } : l)).filter((l) => l.quantity > 0));
    } else if (act === "SHOW_QR" || act === "CHECKOUT") {
      setRemoteTrigger({ id: Date.now(), action: act, paymentMethod: event.paymentMethod });
    }
  }, [notify]);

  const handleCheckout = async (payment: {
    paymentMethod: PaymentMethod; discount: number; cashAmount?: number; digitalAmount?: number; creditAmount?: number; customerId?: string;
  }) => {
    try {
      const sale = await apiFetch<SaleRecord>("/sales/checkout/", {
        method: "POST",
        body: JSON.stringify({ items: cart.map((c) => ({ productId: c.productId, quantity: c.quantity })), ...payment, priceTier, source: "WEB_POS" }),
      });
      setCart([]);
      setCompletedSale(sale);
      broadcastStoreChange("SALE");
      notify("success", `Invoice #${sale.invoiceNumber} Saved`, `Total: NPR ${sale.totalAmount}`);
      if (store) void loadPosData(store);
    } catch (err) {
      notify("error", "Checkout error", err instanceof Error ? err.message : undefined);
    }
  };

  const cartSnapshot = useMemo(
    () => buildLiveCartSnapshot(cart, completedSale?.invoiceNumber ?? null),
    [cart, completedSale?.invoiceNumber],
  );

  return (
    <AppShell onStoreChanged={(next) => { setStore(next); setCart([]); void loadPosData(next); }}>
      <div className="space-y-4">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Point of Sale Counter</h1>
          <p className="text-xs text-slate-500">
            {store ? `${store.storeName} • Zero-refresh live billing & mobile sync` : ""}
          </p>
        </div>

        {store && (
          <PosBridgeBanner
            storeId={store.storeId}
            cartSnapshot={cartSnapshot}
            onRemoteScan={handleRemoteScan}
            onRemoteAction={handleRemoteAction}
            onStoreSync={() => void loadPosData(store)}
          />
        )}

        {store && products.length === 0 ? (
          <EmptyCatalogCard sector={store.sector} canManage={canManage} onSeeded={() => void loadPosData(store)} />
        ) : (
          <>
            {store?.sector === "CAFE" && (
              <CafeTabsPanel
                tabs={tabs}
                cartLines={cart}
                onParkCartToTab={async (tableLabel, existingTabId) => {
                  await apiFetch("/sales/tabs/", {
                    method: "POST",
                    body: JSON.stringify({ tabId: existingTabId, tableLabel, items: cart.map((c) => ({ productId: c.productId, quantity: c.quantity })) }),
                  });
                  setCart([]);
                  notify("info", `Parked onto ${tableLabel}`);
                  void loadPosData(store);
                }}
                onCloseTab={async (tabId, method) => {
                  const sale = await apiFetch<SaleRecord>(`/sales/tabs/${tabId}/close/`, { method: "POST", body: JSON.stringify({ paymentMethod: method }) });
                  setCompletedSale(sale);
                  notify("success", `Closed tab #${sale.invoiceNumber}`);
                  void loadPosData(store);
                }}
              />
            )}

            <div className="grid gap-5 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <PosProductGrid
                  sector={store?.sector}
                  priceTier={priceTier}
                  products={products}
                  query={query}
                  barcodeInput={barcodeInput}
                  barcodeRef={barcodeRef}
                  searchRef={searchRef}
                  onQueryChange={setQuery}
                  onBarcodeChange={setBarcodeInput}
                  onBarcodeSubmit={(code) => void handleBarcodeLookup(code)}
                  onSelectProduct={addProductToCart}
                />
              </div>
              <div id="pos-checkout-section" className="lg:col-span-5">
                <PosCartPanel
                  store={store}
                  lines={cart}
                  customers={customers}
                  priceTier={priceTier}
                  onChangePriceTier={(nextTier) => {
                    setPriceTier(nextTier);
                    setCart((prev) => switchCartPriceTier(prev, nextTier));
                  }}
                  remoteTrigger={remoteTrigger}
                  onChangeQty={(productId, delta) =>
                    setCart((prev) =>
                      prev.map((l) => (l.productId === productId ? { ...l, quantity: Math.round((l.quantity + delta) * 100) / 100 } : l)).filter((l) => l.quantity > 0),
                    )
                  }
                  onClear={() => setCart([])}
                  onCheckout={handleCheckout}
                />
              </div>
            </div>
          </>
        )}
      </div>

      <PosOverlays
        store={store}
        products={products}
        suppliers={suppliers}
        canManage={canManage}
        cartCount={cart.length}
        cartTotal={cartSnapshot.total}
        unknownLookup={unknownLookup}
        restockProductId={restockProductId}
        completedSale={completedSale}
        onUnknownClose={() => setUnknownLookup(null)}
        onUnknownCreated={(created) => {
          setUnknownLookup(null);
          addProductToCart(created);
          notify("success", `Saved ${created.name}`);
          if (store) void loadPosData(store);
        }}
        onRestockClose={() => setRestockProductId(null)}
        onRestockDone={(addedId) => {
          setRestockProductId(null);
          if (!store) return;
          void apiFetch<{ items: ProductItem[] }>("/products/").then((res) => {
            setProducts(res.items);
            const target = res.items.find((p) => p.id === addedId);
            if (target && Number(target.totalStock) > 0) addProductToCart(target);
          });
        }}
        onSlipClose={() => setCompletedSale(null)}
      />
    </AppShell>
  );
}
