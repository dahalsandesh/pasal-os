"use client";

/**
 * Sticky mobile cart bar + modal overlays for Unknown Barcode Link/Create,
 * Out-of-Stock Quick Restock, and Printable/WhatsApp Thermal Receipts.
 */
import { QuickStockInModal } from "@/components/inventory/QuickStockInModal";
import { ThermalSlipModal } from "@/components/pos/ThermalSlipModal";
import { UnknownBarcodeModal } from "@/components/pos/UnknownBarcodeModal";
import type {
  BarcodeLookupResponse,
  ProductItem,
  SaleRecord,
  StoreSummary,
  SupplierItem,
} from "@/lib/types";

export function PosOverlays({
  store,
  products,
  suppliers,
  canManage,
  cartCount,
  cartTotal,
  unknownLookup,
  restockProductId,
  completedSale,
  onUnknownClose,
  onUnknownCreated,
  onRestockClose,
  onRestockDone,
  onSlipClose,
}: {
  store: StoreSummary | null;
  products: ProductItem[];
  suppliers: SupplierItem[];
  canManage: boolean;
  cartCount: number;
  cartTotal: number;
  unknownLookup: BarcodeLookupResponse | null;
  restockProductId: string | null;
  completedSale: SaleRecord | null;
  onUnknownClose: () => void;
  onUnknownCreated: (created: ProductItem) => void;
  onRestockClose: () => void;
  onRestockDone: (productId: string) => void;
  onSlipClose: () => void;
}) {
  return (
    <>
      {cartCount > 0 && (
        <div className="fixed right-3 bottom-16 left-3 z-20 flex items-center justify-between rounded-xl border border-teal-700 bg-teal-800 px-4 py-2.5 text-xs text-white shadow-lg lg:hidden">
          <div>
            <span className="font-semibold">{cartCount} items</span> • NPR {cartTotal.toFixed(2)}
          </div>
          <a href="#pos-checkout-section" className="rounded-lg bg-white px-3 py-1 font-bold text-teal-900">
            Review &amp; Bill
          </a>
        </div>
      )}

      {unknownLookup && store && (
        <UnknownBarcodeModal
          lookup={unknownLookup}
          existingProducts={products}
          canEditInventory={canManage}
          onCreated={onUnknownCreated}
          onClose={onUnknownClose}
        />
      )}

      {restockProductId && store && (
        <QuickStockInModal
          sector={store.sector}
          enableBatchExpiry={Boolean(store.enableBatchExpiry)}
          products={products}
          suppliers={suppliers}
          initialProductId={restockProductId}
          onSuccess={() => onRestockDone(restockProductId)}
          onClose={onRestockClose}
        />
      )}

      {completedSale && store && (
        <ThermalSlipModal sale={completedSale} store={store} onClose={onSlipClose} />
      )}
    </>
  );
}
