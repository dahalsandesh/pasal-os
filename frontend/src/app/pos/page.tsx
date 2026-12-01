"use client";

/**
 * Primary Web POS workspace pairing USB scanner / search grid with live SSE phone sync,
 * Cafe table tabs, responsive checkout cart, and Toast alerts.
 */
import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { CafeTabsPanel } from "@/components/pos/CafeTabsPanel";
import { PosBridgeBanner } from "@/components/pos/PosBridgeBanner";
import { PosCartPanel } from "@/components/pos/PosCartPanel";
import { PosProductGrid } from "@/components/pos/PosProductGrid";
import { ThermalSlipModal } from "@/components/pos/ThermalSlipModal";
import { UnknownBarcodeModal } from "@/components/pos/UnknownBarcodeModal";
import { useToast } from "@/components/ui/ToastProvider";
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
  const { notify } = useToast();
  const [store, setStore] = useState<StoreSummary | null>(null);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [customers, setCustomers] = useState<CustomerItem[]>([]);
  const [tabs, setTabs] = useState<SaleRecord[]>([]);
  const [query, setQuery] = useState("");
  const [barcodeInput, setBarcodeInput] = useState("");
  const [cart, setCart] = useState<CartLineDraft[]>([]);
  const [unknownLookup, setUnknownLookup] = useState<BarcodeLookupResponse | null>(null);
  const [completedSale, setCompletedSale] = useState<SaleRecord | null>(null);

  const loadPosData = useCallback(
    async (activeStore: StoreSummary) => {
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
        notify("error", "Catalog load failed", err instanceof Error ? err.message : undefined);
      }
    },
    [notify],
  );

  useEffect(() => {
    const active = getActiveStore(loadStoredSession());
    if (active) {
      setStore(active);
      void loadPosData(active);
    }
  }, [loadPosData]);

  const addProductToCart = useCallback((product: ProductItem) => {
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
        notify("error", "Barcode lookup failed", err instanceof Error ? err.message : undefined);
      }
    },
    [addProductToCart, notify],
  );

  // Capture physical USB / Bluetooth HID barcode scanner bursts even when focus is outside inputs
  useEffect(() => {
    let buffer = "";
    let lastTick = 0;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || unknownLookup || completedSale) {
        return;
      }
      const now = Date.now();
      if (now - lastTick > 90) buffer = "";
      lastTick = now;

      if (e.key === "Enter" && buffer.length >= 4) {
        e.preventDefault();
        const code = buffer;
        buffer = "";
        void handleBarcodeLookup(code);
        return;
      }
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        buffer += e.key;
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleBarcodeLookup, unknownLookup, completedSale]);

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
      notify("success", `Invoice #${sale.invoiceNumber} Saved`, `Total: NPR ${sale.totalAmount}`);
      if (store) void loadPosData(store);
    } catch (err) {
      notify("error", "Checkout error", err instanceof Error ? err.message : undefined);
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-lg font-bold text-slate-900">Point of Sale Counter</h1>
            <p className="text-xs text-slate-500">
              {store ? `${store.storeName} • Fast scan, search & thermal slip` : ""}
            </p>
          </div>
        </div>

        {store && <PosBridgeBanner storeId={store.storeId} onRemoteScan={handleRemoteScan} />}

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
              notify("info", `Parked onto ${tableLabel}`);
              void loadPosData(store);
            }}
            onCloseTab={async (tabId, method) => {
              const sale = await apiFetch<SaleRecord>(`/sales/tabs/${tabId}/close/`, {
                method: "POST",
                body: JSON.stringify({ paymentMethod: method }),
              });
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
              store={store}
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
            notify("success", `Saved ${created.name}`);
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
