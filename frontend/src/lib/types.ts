/**
 * Shared TypeScript DTO contracts matching PasalOS backend REST & SSE responses.
 */
export type StoreSector =
  | "PHARMACY"
  | "GROCERY"
  | "LIQUOR"
  | "CAFE"
  | "CLOTHING"
  | "STATIONERY"
  | "GENERAL";
export type MemberRole = "OWNER" | "MANAGER" | "CASHIER" | "INVENTORY" | "ACCOUNTANT";
export type PaymentMethod = "CASH" | "QR_DIGITAL" | "CREDIT_UDHARO" | "SPLIT";
export type PriceTier = "RETAIL" | "WHOLESALE";

export interface StoreSummary {
  storeId: string;
  storeName: string;
  sector: StoreSector;
  role: MemberRole;
  currency: string;
  useBsDates: boolean;
  panNumber?: string;
  vatEnabled?: boolean;
  taxDisclaimer: string;
  qrMerchantCode?: string;
  qrProviderLabel?: string;
  bankName?: string;
  bankAccountName?: string;
  bankAccountNumber?: string;
  qrAutoFillRemarks?: boolean;
  simpleMode?: boolean;
  enableWholesale?: boolean;
  enableBatchExpiry?: boolean;
  enableStaffRoles?: boolean;
  receiptFooter?: string;
}

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  user: { id: string; email: string; name: string; phone: string; isSuperadmin?: boolean };
  stores: StoreSummary[];
}

export interface ProductItem {
  id: string;
  sku: string;
  barcode: string | null;
  name: string;
  category: string;
  costPrice?: string;
  sellingPrice: string;
  wholesalePrice?: string | null;
  mrp: string | null;
  baseUnit: string;
  packSize: number;
  variant?: string;
  lowStockThreshold: string;
  totalStock: string;
  isMenuItem: boolean;
  rackLocation: string;
  genericComposition: string;
  manufacturer?: string;
  imageUrl?: string;
  nearestExpiryDate: string | null;
  hasExpiredStock: boolean;
}

export interface CustomerItem {
  id: string;
  name: string;
  phone: string;
  creditBalance: string;
  creditLimit: string | null;
  whatsappReminderUrl: string;
}

export interface SupplierItem {
  id: string;
  name: string;
  phone: string;
  address: string;
  payableBalance: string;
}

export interface SaleItemRow {
  id: string;
  productId: string;
  productName: string;
  quantity: string;
  unitPrice: string;
  lineTotal: string;
}

export interface SaleRecord {
  id: string;
  invoiceNumber: number;
  paymentMethod: PaymentMethod;
  cashAmount: string;
  digitalAmount: string;
  creditAmount: string;
  subtotal: string;
  discount: string;
  totalAmount: string;
  source: "WEB_POS" | "PASALOS_MOBILE" | "CAFE_TAB";
  status: "COMPLETED" | "OPEN_TAB" | "VOIDED";
  tableLabel: string | null;
  customer?: { id: string; name: string } | null;
  items: SaleItemRow[];
  createdAt: string;
}

export interface ScanSessionItem {
  id: string;
  label: string;
  active: boolean;
}

export interface LiveCartItemSnapshot {
  productId: string;
  name: string;
  quantity: number;
  sellingPrice: number;
  baseUnit: string;
}

export interface LiveCartSnapshot {
  sessionId: string;
  items: LiveCartItemSnapshot[];
  discount: number;
  subtotal: number;
  total: number;
  paymentMethod: string;
  activeQrPayload?: string | null;
  lastInvoiceNumber?: number | null;
  updatedAt: string;
}

export interface SseScanEvent {
  type: "connected" | "scan" | "cart_sync" | "remote_action" | "store_sync" | "pong";
  eventId?: string;
  sessionId: string;
  barcode?: string;
  format?: string;
  found?: boolean;
  resolvedName?: string;
  product?: ProductItem | null;
  createdAt?: string;
  cartState?: LiveCartSnapshot | null;
  cart?: LiveCartSnapshot;
  action?: "ADD_QTY" | "SUB_QTY" | "CLEAR_CART" | "SHOW_QR" | "CHECKOUT";
  productId?: string;
  paymentMethod?: "CASH" | "QR_DIGITAL";
  kind?: "INVENTORY" | "SALE";
}

export interface DashboardMetrics {
  todaySalesCount: number;
  todayRevenue: string;
  todayCash: string;
  todayDigital: string;
  todayCredit: string;
  todayExpenses: string;
  todayGrossProfit?: string;
  todayNetProfit?: string;
  lowStockCount: number;
  expiringSoonCount: number;
  expiring90Count?: number;
  expiredBatchCount?: number;
  totalCustomerUdharo: string;
  totalSupplierPayable: string;
  topItems: Array<{ name: string; qty: number; revenue: number }>;
}

export interface BarcodeLookupResponse {
  barcode: string;
  foundInStore: boolean;
  source: "STORE_INVENTORY" | "GLOBAL_CATALOG" | "OPEN_FOOD_FACTS" | "UNKNOWN";
  gs1OriginCountry: string;
  product: ProductItem | null;
  globalSuggestion: {
    name: string;
    brand: string;
    category: string;
    baseUnit: string;
    imageUrl?: string;
  } | null;
}

export interface BatchItem {
  id: string;
  batchNumber: string;
  expiryDate: string;
  quantityRemaining: string;
  costPrice: string;
  createdAt: string;
}

export interface ExpenseItem {
  id: string;
  category: "RENT" | "UTILITIES" | "STAFF" | "SUPPLIES" | "OTHER";
  title: string;
  amount: string;
  paidFromDrawer: boolean;
  createdAt: string;
}

export interface CashShiftSummary {
  id: string;
  status: "OPEN" | "CLOSED";
  openingCash: string;
  expectedCash: string | null;
  actualCash: string | null;
  discrepancy: string | null;
  cashSales?: string;
  cashUdharoCollected?: string;
  cashExpenses?: string;
  cashSupplierPayments?: string;
  notes: string;
  openedAt: string;
  closedAt: string | null;
}

export interface AdminOverviewResponse {
  stores: number;
  users: number;
  completedSales: number;
  customers: number;
}

export interface AdminStoreItem {
  id: string;
  name: string;
  sector: StoreSector;
  planTier: "FREE" | "PRO";
  isActive: boolean;
  phone: string;
  address: string;
  createdAt: string;
  _count: {
    memberships: number;
    products: number;
    sales: number;
  };
}

export interface StoreSettingsResponse {
  store: {
    id: string;
    name: string;
    sector: StoreSector;
    phone: string;
    address: string;
    useBsDates: boolean;
    panNumber?: string;
    vatEnabled?: boolean;
    taxDisclaimer: string;
    qrMerchantCode: string;
    qrProviderLabel: string;
    bankName?: string;
    bankAccountName?: string;
    bankAccountNumber?: string;
    qrAutoFillRemarks?: boolean;
    simpleMode?: boolean;
    enableWholesale?: boolean;
    enableBatchExpiry?: boolean;
    enableStaffRoles?: boolean;
    receiptFooter: string;
  };
  role: MemberRole;
  members: Array<{
    id: string;
    role: MemberRole;
    user: { id: string; email: string; name: string };
  }>;
  storage: {
    bucket: string;
    region: string;
    r2Configured: boolean;
    externalUrlPreferred: boolean;
  };
}

export interface StockMovementItem {
  id: string;
  productId: string;
  movementType: "SALE" | "VOID_RETURN" | "STOCK_IN" | "PURCHASE_RETURN" | "ADJUSTMENT";
  quantityDelta: string;
  referenceId: string;
  reason: string;
  createdAt: string;
  product: { name: string; sku: string };
}



