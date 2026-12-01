"use client";

/**
 * Primary Web POS billing counter orchestrating live SSE phone scans, USB scanner input,
 * Cafe table tabs, cart settlement, and print-ready thermal estimate slips.
 */
import { AlertTriangle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { CafeTabsPanel } from "@/components/pos/CafeTabsPanel";
import { PosBridgeBanner } from "@/components/pos/PosBridgeBanner";
import { PosCartPanel } from "@/components/pos/PosCartPanel";
import { PosProductGrid } from "@/components/pos/PosProductGrid";
import { ThermalSlipModal } from "@/components/pos/ThermalSlipModal";
import { UnknownBarcodeModal } from "@/components/pos/UnknownBarcodeModal";
import { apiFetch, getActiveStore, loadStoredSession } from "@/lib/api-client";
import type { CartLineDraft } from "@/lib/print-slip";
import type {
  BarcodeLookupResponse,
  CustomerItem,
  PaymentMethod,
  ProductItem,
  SaleRecord,
  SseScanEvent,
  StoreSummary,
} from "@/lib/types";

export default function PosPage() {
  const [store, setStore] = useState<StoreSummary | null>(null);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [customers, setCustomers] = useState<CustomerItem[]>([]);
  const [tabs, setTabs] = useState<SaleRecord[]>([]);
  const [query, setQuery] = useState("");
  const [barcodeInput, setBarcodeInput] = useState("");
  const [cart, setCart] = useState<CartLineDraft[]>([]);
  const [unknownLookup, setUnknownLookup] = useState<BarcodeLookupResponse | null>(null);
  const [completedSale, setCompletedSale] = useState<SaleRecord | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const loadPosData = useCallback(async (activeStore: StoreSummary) => {
    try {
      const [prodRes, custRes] = await Promise.all([
        apiFetch<{ items: ProductItem[] }>("/products/"),
        apiFetch<{ customers: CustomerItem[] }>("/customers/").catch(() => ({ customers: [] })),
      ]);
      setProducts(prodRes.items);
      setCustomers(custRes.customers);
      if (activeStore.sector === "CAFE") {
        const tabRes = await apiFetch<{ tabs: SaleRecord[] }>("/sales/tabs/");
        setTabs(tabRes.tabs);
      } else {
        setTabs([]);
      }
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : "Failed to load POS catalog");
    }
  }, []);

  useEffect(() => {
    const active = getActiveStore(loadStoredSession());
    if (active) {
      setStore(active);
      void loadPosData(active);
    }
  }, [loadPosData]);

  const addProductToCart = useCallback((product: ProductItem) => {
    setBannerError(null);
    setCart((prev) => {
      const existing = prev.find((l) => l.productId === product.id);
      if (existing) {
        return prev.map((l) =>
          l.productId === product.id ? { ...l, quantity: l.quantity + 1 } : l,
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          sellingPrice: Number.parseFloat(product.sellingPrice),
          quantity: 1,
          baseUnit: product.baseUnit,
        },
      ];
    });
  }, []);

  const handleBarcodeLookup = useCallback(
    async (code: string) => {
      const clean = code.trim();
      if (!clean) return;
      setBarcodeInput("");
      setBannerError(null);
      try {
        const lookup = await apiFetch<BarcodeLookupResponse>(
          `/products/lookup/?barcode=${encodeURIComponent(clean)}`,
        );
        if (lookup.foundInStore && lookup.product) {
          addProductToCart(lookup.product);
        } else {
          setUnknownLookup(lookup);
        }
      } catch (err) {
        setBannerError(err instanceof Error ? err.message : "Barcode lookup error");
      }
    },
    [addProductToCart],
  );

  const handleRemoteScan = useCallback(
    (event: SseScanEvent) => {
      if (event.found && event.product) {
        addProductToCart(event.product);
        return;
      }
      if (event.barcode) {
        void handleBarcodeLookup(event.barcode);
      }
    },
    [addProductToCart, handleBarcodeLookup],
  );

  const handleCheckout = async (payment: {
    paymentMethod: PaymentMethod;
    discount: number;
    cashAmount?: number;
    digitalAmount?: number;
    creditAmount?: number;
    customerId?: string;
  }) => {
    setBannerError(null);
    try {
      const sale = await apiFetch<SaleRecord>("/sales/checkout/", {
        method: "POST",
        body: JSON.stringify({
          items: cart.map((c) => ({ productId: c.productId, quantity: c.quantity })),
          ...payment,
          source: "WEB_POS",
        }),
      });
      setCart([]);
      setCompletedSale(sale);
      if (store) void loadPosData(store);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : "Checkout failed");
    }
  };

  return (
    <AppShell
      onStoreChanged={(next) => {
        setStore(next);
        setCart([]);
        void loadPosData(next);
      }}
    >
      <div className="space-y-4">
        {store && <PosBridgeBanner storeId={store.storeId} onRemoteScan={handleRemoteScan} />}

        {bannerError && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {bannerError}
          </div>
        )}

        {store?.sector === "CAFE" && (
          <CafeTabsPanel
            tabs={tabs}
            cartLines={cart}
            onParkCartToTab={async (tableLabel, existingTabId) => {
              await apiFetch("/sales/tabs/", {
                method: "POST",
                body: JSON.stringify({
                  tabId: existingTabId,
                  tableLabel,
                  items: cart.map((c) => ({ productId: c.productId, quantity: c.quantity })),
                }),
              });
              setCart([]);
              void loadPosData(store);
            }}
            onCloseTab={async (tabId, method) => {
              const sale = await apiFetch<SaleRecord>(`/sales/tabs/${tabId}/close/`, {
                method: "POST",
                body: JSON.stringify({ paymentMethod: method }),
              });
              setCompletedSale(sale);
              void loadPosData(store);
            }}
          />
        )}

        <div className="grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <PosProductGrid
              sector={store?.sector}
              products={products}
              query={query}
              barcodeInput={barcodeInput}
              onQueryChange={setQuery}
              onBarcodeChange={setBarcodeInput}
              onBarcodeSubmit={(code) => void handleBarcodeLookup(code)}
              onSelectProduct={addProductToCart}
            />
          </div>

          <div className="lg:col-span-5">
            <PosCartPanel
              lines={cart}
              customers={customers}
              onChangeQty={(productId, delta) => {
                setCart((prev) =>
                  prev
                    .map((l) =>
                      l.productId === productId ? { ...l, quantity: l.quantity + delta } : l,
                    )
                    .filter((l) => l.quantity > 0),
                );
              }}
              onClear={() => setCart([])}
              onCheckout={handleCheckout}
            />
          </div>
        </div>
      </div>

      {unknownLookup && store && (
        <UnknownBarcodeModal
          lookup={unknownLookup}
          canEditInventory={store.role !== "CASHIER"}
          onCreated={(created) => {
            setUnknownLookup(null);
            addProductToCart(created);
            void loadPosData(store);
          }}
          onClose={() => setUnknownLookup(null)}
        />
      )}

      {completedSale && store && (
        <ThermalSlipModal
          sale={completedSale}
          store={store}
          onClose={() => setCompletedSale(null)}
        />
      )}
    </AppShell>
  );
}
