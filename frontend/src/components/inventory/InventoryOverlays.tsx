"use client";

/**
 * Sticky quick-action scan/stock dock + modal overlays for Inventory Management.
 */
import { Boxes, Plus } from "lucide-react";
import { CsvImportModal } from "@/components/inventory/CsvImportModal";
import { InventoryMovementsModal } from "@/components/inventory/InventoryMovementsModal";
import { LabelPrintModal } from "@/components/inventory/LabelPrintModal";
import { LinkBarcodeModal } from "@/components/inventory/LinkBarcodeModal";
import { ProductBatchesModal } from "@/components/inventory/ProductBatchesModal";
import { ProductCreateModal } from "@/components/inventory/ProductCreateModal";
import { PurchaseReturnModal } from "@/components/inventory/PurchaseReturnModal";
import { QuickStockInModal } from "@/components/inventory/QuickStockInModal";
import { UnknownBarcodeModal } from "@/components/pos/UnknownBarcodeModal";
import { FloatingQuickActions } from "@/components/ui/FloatingQuickActions";
import { WebCameraScannerModal } from "@/components/ui/WebCameraScannerModal";
import type { BarcodeLookupResponse, ProductItem, StoreSummary, SupplierItem } from "@/lib/types";

export function InventoryOverlays({
  store,
  items,
  suppliers,
  canManage,
  showExpiry,
  modalProduct,
  showStockIn,
  stockInProductId,
  linkProduct,
  showCsv,
  batchProduct,
  labelProduct,
  showMovements,
  showPurchaseReturn,
  camOpen,
  unknownLookup,
  onReload,
  onCloseProductModal,
  onOpenStockIn,
  onCloseStockIn,
  onCloseLink,
  onCloseCsv,
  onCloseBatch,
  onCloseLabel,
  onCloseMovements,
  onCloseReturn,
  onOpenCam,
  onCloseCam,
  onCamDetected,
  onCloseUnknown,
  onOpenAdd,
}: {
  store: StoreSummary | null;
  items: ProductItem[];
  suppliers: SupplierItem[];
  canManage: boolean;
  showExpiry: boolean;
  modalProduct: ProductItem | "new" | null;
  showStockIn: boolean;
  stockInProductId: string | null;
  linkProduct: ProductItem | null;
  showCsv: boolean;
  batchProduct: ProductItem | null;
  labelProduct: ProductItem | null;
  showMovements: boolean;
  showPurchaseReturn: boolean;
  camOpen: boolean;
  unknownLookup: BarcodeLookupResponse | null;
  onReload: () => void;
  onCloseProductModal: () => void;
  onOpenStockIn: () => void;
  onCloseStockIn: () => void;
  onCloseLink: () => void;
  onCloseCsv: () => void;
  onCloseBatch: () => void;
  onCloseLabel: () => void;
  onCloseMovements: () => void;
  onCloseReturn: () => void;
  onOpenCam: () => void;
  onCloseCam: () => void;
  onCamDetected: (code: string) => void;
  onCloseUnknown: () => void;
  onOpenAdd: () => void;
}) {
  return (
    <>
      {modalProduct && store && (
        <ProductCreateModal sector={store.sector} enableBatchExpiry={showExpiry} editingProduct={modalProduct === "new" ? null : modalProduct} onCreated={() => { onCloseProductModal(); onReload(); }} onClose={onCloseProductModal} />
      )}
      {showStockIn && store && (
        <QuickStockInModal sector={store.sector} enableBatchExpiry={showExpiry} products={items} suppliers={suppliers} initialProductId={stockInProductId ?? undefined} onSuccess={() => { onCloseStockIn(); onReload(); }} onClose={onCloseStockIn} />
      )}
      {linkProduct && store && (
        <LinkBarcodeModal product={linkProduct} onLinked={() => { onCloseLink(); onReload(); }} onClose={onCloseLink} />
      )}
      {showCsv && store && (
        <CsvImportModal onImported={() => { onCloseCsv(); onReload(); }} onClose={onCloseCsv} />
      )}
      {batchProduct && store && (
        <ProductBatchesModal product={batchProduct} canManage={canManage} onAdjusted={onReload} onClose={onCloseBatch} />
      )}
      {labelProduct && store && (
        <LabelPrintModal product={labelProduct} storeName={store.storeName} onClose={onCloseLabel} />
      )}
      {showMovements && <InventoryMovementsModal onClose={onCloseMovements} />}
      {showPurchaseReturn && store && (
        <PurchaseReturnModal products={items} suppliers={suppliers} onReturned={() => { onCloseReturn(); onReload(); }} onClose={onCloseReturn} />
      )}
      {camOpen && (
        <WebCameraScannerModal
          title="Scan Item for Stock-In / Create"
          subtitle="Existing items open Stock-In; new barcodes open Create / Link."
          onDetected={onCamDetected}
          onClose={onCloseCam}
        />
      )}
      {unknownLookup && store && (
        <UnknownBarcodeModal
          lookup={unknownLookup}
          existingProducts={items}
          canEditInventory={canManage}
          enableBatchExpiry={showExpiry}
          saveLabel="Save & Add to Catalog"
          onCreated={() => { onCloseUnknown(); onReload(); }}
          onClose={onCloseUnknown}
        />
      )}
      <FloatingQuickActions
        scanLabel="Scan Item"
        onScan={onOpenCam}
        actions={
          canManage
            ? [
                { label: "Stock-In", icon: <Boxes className="h-3.5 w-3.5" />, onClick: onOpenStockIn },
                { label: "Add", variant: "accent", icon: <Plus className="h-3.5 w-3.5" />, onClick: onOpenAdd },
              ]
            : []
        }
      />
    </>
  );
}
