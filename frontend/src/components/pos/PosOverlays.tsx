"use client";

/**
 * Sticky thumb-reachable POS quick-scan dock + modal overlays for Continuous Camera Scanning,
 * Unknown Barcode Link/Create, Out-of-Stock Quick Restock, and Printable/WhatsApp Thermal Receipts.
 */
import { Receipt } from "lucide-react";
import { QuickStockInModal } from "@/components/inventory/QuickStockInModal";
import { ThermalSlipModal } from "@/components/pos/ThermalSlipModal";
import { UnknownBarcodeModal } from "@/components/pos/UnknownBarcodeModal";
import { FloatingQuickActions } from "@/components/ui/FloatingQuickActions";
import { WebCameraScannerModal } from "@/components/ui/WebCameraScannerModal";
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
  camOpen,
  lastScanFeedback,
  unknownLookup,
  restockProductId,
  completedSale,
  onOpenCam,
  onCloseCam,
  onCamDetected,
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
  camOpen: boolean;
  lastScanFeedback: string | null;
  unknownLookup: BarcodeLookupResponse | null;
  restockProductId: string | null;
  completedSale: SaleRecord | null;
  onOpenCam: () => void;
  onCloseCam: () => void;
  onCamDetected: (code: string) => void;
  onUnknownClose: () => void;
  onUnknownCreated: (created: ProductItem) => void;
  onRestockClose: () => void;
  onRestockDone: (productId: string) => void;
  onSlipClose: () => void;
}) {
  const showExpiry = Boolean(store?.enableBatchExpiry || store?.sector === "PHARMACY");
  const scannerPaused = Boolean(unknownLookup || restockProductId || completedSale);

  return (
    <>
      <FloatingQuickActions
        scanLabel={cartCount > 0 ? "Scan Next" : "Camera Scan"}
        statusText={cartCount > 0 ? `${cartCount} items • NPR ${cartTotal.toFixed(0)}` : undefined}
        onScan={onOpenCam}
        actions={
          cartCount > 0
            ? [
                {
                  label: `Bill (${cartCount})`,
                  variant: "accent",
                  icon: <Receipt className="h-3.5 w-3.5" />,
                  onClick: () =>
                    document.getElementById("pos-checkout-section")?.scrollIntoView({ behavior: "smooth" }),
                },
              ]
            : []
        }
      />

      {camOpen && (
        <WebCameraScannerModal
          title="POS Barcode Scanner"
          subtitle="Keep scanning multiple items or toggle Single Scan."
          allowContinuous
          defaultContinuous
          paused={scannerPaused}
          lastFeedback={lastScanFeedback}
          onDetected={onCamDetected}
          onClose={onCloseCam}
        />
      )}

      {unknownLookup && store && (
        <UnknownBarcodeModal
          lookup={unknownLookup}
          existingProducts={products}
          canEditInventory={canManage}
          enableBatchExpiry={showExpiry}
          saveLabel="Save & Add to Active Bill"
          onCreated={onUnknownCreated}
          onClose={onUnknownClose}
        />
      )}

      {restockProductId && store && (
        <QuickStockInModal
          sector={store.sector}
          enableBatchExpiry={showExpiry}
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
