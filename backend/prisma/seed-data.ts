/**
 * Realistic multi-sector Nepal seed dataset (Pharmacy FEFO batches, Kirana grocery,
 * Cafe table tabs, Liquor outlet, Superadmin account, and shared barcode catalog).
 */
import type { StoreSector } from "@prisma/client";

export interface SeedBatchSpec {
  batchNumber: string;
  offsetDays: number;
  qty: string;
  cost: string;
}

export interface SeedProductSpec {
  sku: string;
  barcode: string | null;
  name: string;
  category: string;
  baseUnit?: string;
  costPrice: string;
  sellingPrice: string;
  mrp?: string;
  totalStock: string;
  lowStockThreshold?: string;
  isMenuItem?: boolean;
  rackLocation?: string;
  genericComposition?: string;
  manufacturer?: string;
  imageUrl?: string;
  batches?: SeedBatchSpec[];
}

export interface SeedStoreSpec {
  email: string;
  ownerName: string;
  storeName: string;
  sector: StoreSector;
  phone: string;
  address: string;
  qrMerchantCode: string;
  qrProviderLabel: string;
  isSuperadmin?: boolean;
  products: SeedProductSpec[];
  customers: Array<{ name: string; phone: string; balance: string }>;
  suppliers: Array<{ name: string; phone: string; balance: string }>;
  expenses: Array<{ category: "RENT" | "UTILITIES" | "STAFF" | "SUPPLIES" | "OTHER"; title: string; amount: string }>;
  sampleSales: Array<{
    sku: string;
    qty: string;
    paymentMethod: "CASH" | "QR_DIGITAL" | "CREDIT_UDHARO";
    daysAgo?: number;
  }>;
  openTabs?: Array<{ tableLabel: string; items: Array<{ sku: string; qty: string }> }>;
}

export const GLOBAL_BARCODES = [
  { barcode: "8901725121211", name: "Cetamol 500mg Strip (10 Tabs)", brand: "Nepal Pharma", category: "Pain & Fever", baseUnit: "strip", originCountry: "India" },
  { barcode: "8901491101837", name: "Wai Wai Chicken Instant Noodles 75g", brand: "Chaudhary Group", category: "Noodles & Snacks", baseUnit: "pcs", originCountry: "India" },
  { barcode: "8901058851793", name: "Maggi 2-Minute Noodles 70g", brand: "Nestle", category: "Noodles & Snacks", baseUnit: "pcs", originCountry: "India" },
  { barcode: "4902430840200", name: "Head & Shoulders Smooth Shampoo 180ml", brand: "Head & Shoulders", category: "Personal Care", baseUnit: "bottle", originCountry: "Japan" },
  { barcode: "6937544341594", name: "Household Essentials Utility Pack", brand: "Standard", category: "General", baseUnit: "pcs", originCountry: "China" },
  { barcode: "8901030704123", name: "Pepsodent Germicheck Toothpaste 150g", brand: "Hindustan Unilever", category: "Oral Care", baseUnit: "pcs", originCountry: "India" },
  { barcode: "8901262150125", name: "Amul Taaza Fresh Toned Milk 1L", brand: "Amul", category: "Dairy", baseUnit: "pack", originCountry: "India" },
  { barcode: "8901499001122", name: "Current 2x Spicy Noodles 100g", brand: "Yashoda Foods", category: "Noodles & Snacks", baseUnit: "pcs", originCountry: "Nepal" },
];

export const DEMO_STORES: SeedStoreSpec[] = [
  {
    email: "pharmacy@pasalos.np",
    ownerName: "Dr. Aarav Sharma",
    storeName: "Himalayan Care Pharmacy",
    sector: "PHARMACY",
    phone: "9841001122",
    address: "Maharajgunj, Kathmandu",
    qrMerchantCode: "NPQR:PASALOS-PHARMA-KTM",
    qrProviderLabel: "Fonepay / NepalQR",
    products: [
      { sku: "PH-001", barcode: "8901725121211", name: "Cetamol 500mg Strip (10 Tabs)", category: "Pain & Fever", baseUnit: "strip", costPrice: "18.00", sellingPrice: "25.00", mrp: "28.00", totalStock: "55.00", lowStockThreshold: "10.00", genericComposition: "Paracetamol IP 500mg", manufacturer: "Nepal Pharmaceuticals Lab", rackLocation: "RACK-A1", batches: [{ batchNumber: "CT-EXPIRED", offsetDays: -15, qty: "5.00", cost: "17.00" }, { batchNumber: "CT-NEAR", offsetDays: 20, qty: "15.00", cost: "18.00" }, { batchNumber: "CT-FRESH", offsetDays: 320, qty: "35.00", cost: "18.50" }] },
      { sku: "PH-002", barcode: "8901725990012", name: "Amoxicillin 500mg Capsule Strip", category: "Antibiotic", baseUnit: "strip", costPrice: "85.00", sellingPrice: "115.00", mrp: "125.00", totalStock: "24.00", lowStockThreshold: "8.00", genericComposition: "Amoxicillin Trihydrate 500mg", manufacturer: "Deurali-Janta Pharma", rackLocation: "RACK-B3", batches: [{ batchNumber: "AMX-204", offsetDays: 240, qty: "24.00", cost: "85.00" }] },
      { sku: "PH-003", barcode: "8901725114420", name: "Pantoprazole 40mg Gastro Strip", category: "Acidity", baseUnit: "strip", costPrice: "48.00", sellingPrice: "70.00", totalStock: "30.00", lowStockThreshold: "10.00", genericComposition: "Pantoprazole Sodium 40mg", rackLocation: "RACK-A3", batches: [{ batchNumber: "PAN-108", offsetDays: 18, qty: "10.00", cost: "47.00" }, { batchNumber: "PAN-219", offsetDays: 290, qty: "20.00", cost: "48.00" }] },
      { sku: "PH-004", barcode: "8901725330091", name: "Azithromycin 500mg Pack (5 Tabs)", category: "Antibiotic", baseUnit: "strip", costPrice: "92.00", sellingPrice: "125.00", totalStock: "6.00", lowStockThreshold: "10.00", genericComposition: "Azithromycin IP 500mg", rackLocation: "RACK-B4", batches: [{ batchNumber: "AZI-901", offsetDays: 180, qty: "6.00", cost: "92.00" }] },
      { sku: "PH-005", barcode: "8901725772201", name: "ORS Jivan Jal Rehydration Sachet", category: "Electrolytes", baseUnit: "sachet", costPrice: "12.00", sellingPrice: "20.00", totalStock: "80.00", lowStockThreshold: "15.00", genericComposition: "WHO Oral Rehydration Salts", rackLocation: "RACK-C1", batches: [{ batchNumber: "ORS-411", offsetDays: 390, qty: "80.00", cost: "12.00" }] },
      { sku: "PH-006", barcode: "8901725884412", name: "Sinex Cold & Nasal Relief Strip", category: "Cold & Flu", baseUnit: "strip", costPrice: "32.00", sellingPrice: "45.00", totalStock: "18.00", lowStockThreshold: "8.00", genericComposition: "Paracetamol + Chlorpheniramine", rackLocation: "RACK-A2", batches: [{ batchNumber: "SNX-12", offsetDays: 140, qty: "18.00", cost: "32.00" }] },
      { sku: "PH-007", barcode: "8901725661108", name: "Betadine Povidone-Iodine 100ml", category: "First Aid", baseUnit: "bottle", costPrice: "110.00", sellingPrice: "145.00", totalStock: "14.00", lowStockThreshold: "5.00", genericComposition: "Povidone-Iodine 10% w/v", rackLocation: "RACK-D1", batches: [{ batchNumber: "BET-77", offsetDays: 420, qty: "14.00", cost: "110.00" }] },
      { sku: "PH-008", barcode: "8901725550023", name: "Digital Clinical Thermometer", category: "Devices", baseUnit: "pcs", costPrice: "140.00", sellingPrice: "220.00", totalStock: "4.00", lowStockThreshold: "5.00", genericComposition: "Digital Temp Probe", rackLocation: "COUNTER-1", batches: [{ batchNumber: "DEV-2026", offsetDays: 720, qty: "4.00", cost: "140.00" }] },
    ],
    customers: [
      { name: "Sita Gurung", phone: "9803112233", balance: "450.00" },
      { name: "Hari Prasad Thapa", phone: "9841556677", balance: "1280.00" },
      { name: "Prakash Adhikari", phone: "9851188990", balance: "0.00" },
    ],
    suppliers: [
      { name: "Deurali Janta Distributors", phone: "014412345", balance: "12500.00" },
      { name: "Lomus Pharma Wholesale", phone: "014489900", balance: "4800.00" },
    ],
    expenses: [
      { category: "UTILITIES", title: "Fridge & Counter Electricity", amount: "850.00" },
      { category: "STAFF", title: "Evening Staff Tea & Tiffin", amount: "320.00" },
    ],
    sampleSales: [
      { sku: "PH-001", qty: "4", paymentMethod: "CASH", daysAgo: 0 },
      { sku: "PH-002", qty: "2", paymentMethod: "QR_DIGITAL", daysAgo: 0 },
      { sku: "PH-005", qty: "5", paymentMethod: "CASH", daysAgo: 1 },
    ],
  },
  {
    email: "kirana@pasalos.np",
    ownerName: "Bikash Shrestha",
    storeName: "New Road Kirana & Mart",
    sector: "GROCERY",
    phone: "9851099887",
    address: "New Road, Kathmandu",
    qrMerchantCode: "NPQR:PASALOS-KIRANA-KTH",
    qrProviderLabel: "eSewa / Fonepay",
    products: [
      { sku: "KR-001", barcode: "8901491101837", name: "Wai Wai Chicken 75g", category: "Noodles & Snacks", costPrice: "18.50", sellingPrice: "25.00", totalStock: "120.00", lowStockThreshold: "20.00" },
      { sku: "KR-002", barcode: "8901499001122", name: "Current 2x Spicy Noodles 100g", category: "Noodles & Snacks", costPrice: "40.00", sellingPrice: "50.00", totalStock: "64.00", lowStockThreshold: "15.00" },
      { sku: "KR-003", barcode: "8901058851793", name: "Maggi Masala Noodles 70g", category: "Noodles & Snacks", costPrice: "21.00", sellingPrice: "30.00", totalStock: "45.00", lowStockThreshold: "15.00" },
      { sku: "KR-004", barcode: "4902430840200", name: "Head & Shoulders Shampoo 180ml", category: "Personal Care", baseUnit: "bottle", costPrice: "265.00", sellingPrice: "320.00", totalStock: "18.00", lowStockThreshold: "6.00" },
      { sku: "KR-005", barcode: "8901030704123", name: "Pepsodent Toothpaste 150g", category: "Oral Care", costPrice: "98.00", sellingPrice: "130.00", totalStock: "22.00", lowStockThreshold: "8.00" },
      { sku: "KR-006", barcode: "8901262150125", name: "Amul Taaza Toned Milk 1L", category: "Dairy", baseUnit: "pack", costPrice: "115.00", sellingPrice: "140.00", totalStock: "12.00", lowStockThreshold: "10.00" },
      { sku: "KR-007", barcode: "6937544341594", name: "Household Essentials Pack", category: "General", costPrice: "140.00", sellingPrice: "185.00", totalStock: "28.00", lowStockThreshold: "8.00" },
      { sku: "KR-008", barcode: "9770001100251", name: "Thakali Jeera Masino Rice 25kg", category: "Staples", baseUnit: "sack", costPrice: "2150.00", sellingPrice: "2450.00", totalStock: "7.00", lowStockThreshold: "10.00" },
      { sku: "KR-009", barcode: "9770001100994", name: "Pure Mustard Oil 1L Bottle", category: "Cooking Oil", baseUnit: "bottle", costPrice: "295.00", sellingPrice: "340.00", totalStock: "16.00", lowStockThreshold: "6.00" },
      { sku: "KR-010", barcode: "9770001100512", name: "Tokla Gold CTC Tea 500g", category: "Beverages", baseUnit: "pack", costPrice: "210.00", sellingPrice: "260.00", totalStock: "5.00", lowStockThreshold: "8.00" },
    ],
    customers: [
      { name: "Ramesh Adhikari", phone: "9841223344", balance: "1250.00" },
      { name: "Mina Maharjan", phone: "9813778899", balance: "680.00" },
    ],
    suppliers: [
      { name: "Kalimati Wholesale Traders", phone: "9851002211", balance: "8400.00" },
      { name: "Chaudhary FMCG Depot", phone: "015522110", balance: "3200.00" },
    ],
    expenses: [
      { category: "SUPPLIES", title: "Carry Bags & Thermal Paper Rolls", amount: "450.00" },
      { category: "RENT", title: "Shutter Monthly Maintenance", amount: "1500.00" },
    ],
    sampleSales: [
      { sku: "KR-001", qty: "6", paymentMethod: "CASH", daysAgo: 0 },
      { sku: "KR-004", qty: "1", paymentMethod: "QR_DIGITAL", daysAgo: 0 },
      { sku: "KR-008", qty: "1", paymentMethod: "CREDIT_UDHARO", daysAgo: 0 },
    ],
  },
  {
    email: "cafe@pasalos.np",
    ownerName: "Anjali Tamang",
    storeName: "Thamel Roast & Momo Cafe",
    sector: "CAFE",
    phone: "9813445566",
    address: "Thamel, Kathmandu",
    qrMerchantCode: "NPQR:PASALOS-CAFE-THM",
    qrProviderLabel: "Fonepay / Khalti",
    products: [
      { sku: "CF-001", barcode: null, name: "Steam Buff Momo (10 pcs)", category: "Kitchen", baseUnit: "plate", costPrice: "95.00", sellingPrice: "180.00", totalStock: "60.00", isMenuItem: true },
      { sku: "CF-002", barcode: null, name: "Jhol Veg Momo (10 pcs)", category: "Kitchen", baseUnit: "plate", costPrice: "75.00", sellingPrice: "160.00", totalStock: "50.00", isMenuItem: true },
      { sku: "CF-003", barcode: null, name: "Himalayan Americano", category: "Coffee", baseUnit: "cup", costPrice: "40.00", sellingPrice: "150.00", totalStock: "100.00", isMenuItem: true },
      { sku: "CF-004", barcode: null, name: "Double Shot Cappuccino", category: "Coffee", baseUnit: "cup", costPrice: "55.00", sellingPrice: "190.00", totalStock: "90.00", isMenuItem: true },
      { sku: "CF-005", barcode: null, name: "Masala Chiya (Spiced Tea)", category: "Tea", baseUnit: "cup", costPrice: "18.00", sellingPrice: "60.00", totalStock: "150.00", isMenuItem: true },
      { sku: "CF-006", barcode: null, name: "Chicken Chowmein", category: "Kitchen", baseUnit: "plate", costPrice: "110.00", sellingPrice: "240.00", totalStock: "45.00", isMenuItem: true },
      { sku: "CF-007", barcode: null, name: "Iced Caramel Latte", category: "Cold Drinks", baseUnit: "glass", costPrice: "68.00", sellingPrice: "230.00", totalStock: "70.00", isMenuItem: true },
    ],
    customers: [{ name: "Suman Lama (Regular)", phone: "9808112233", balance: "340.00" }],
    suppliers: [{ name: "Ilam Bean Roasters", phone: "9851229988", balance: "2900.00" }],
    expenses: [{ category: "SUPPLIES", title: "Fresh Vegetables & Coriander", amount: "620.00" }],
    sampleSales: [
      { sku: "CF-001", qty: "2", paymentMethod: "QR_DIGITAL", daysAgo: 0 },
      { sku: "CF-004", qty: "3", paymentMethod: "CASH", daysAgo: 0 },
    ],
    openTabs: [
      { tableLabel: "Table 2", items: [{ sku: "CF-001", qty: "2" }, { sku: "CF-003", qty: "1" }] },
      { tableLabel: "Garden 4", items: [{ sku: "CF-005", qty: "3" }, { sku: "CF-006", qty: "1" }] },
    ],
  },
  {
    email: "dahalsandesh55@gmail.com",
    ownerName: "Sandesh Dahal",
    storeName: "Patan Flagship General Mart",
    sector: "GENERAL",
    phone: "9841000001",
    address: "Mangalbazar, Lalitpur",
    qrMerchantCode: "NPQR:PASALOS-FLAGSHIP-PTN",
    qrProviderLabel: "Fonepay / NepalQR",
    isSuperadmin: true,
    products: [
      { sku: "GN-001", barcode: "8901491101837", name: "Wai Wai Chicken 75g", category: "Snacks", costPrice: "18.50", sellingPrice: "25.00", totalStock: "90.00" },
      { sku: "GN-002", barcode: "4902430840200", name: "Head & Shoulders Shampoo 180ml", category: "Personal Care", baseUnit: "bottle", costPrice: "265.00", sellingPrice: "320.00", totalStock: "15.00" },
      { sku: "GN-003", barcode: "6937544341594", name: "Household Essentials Pack", category: "Home", costPrice: "140.00", sellingPrice: "185.00", totalStock: "24.00" },
      { sku: "GN-004", barcode: "8901030704123", name: "Pepsodent Germicheck 150g", category: "Personal Care", costPrice: "98.00", sellingPrice: "130.00", totalStock: "32.00" },
    ],
    customers: [{ name: "Bishal Maharjan", phone: "9841778800", balance: "500.00" }],
    suppliers: [{ name: "Patan Central Distributors", phone: "015524411", balance: "4200.00" }],
    expenses: [{ category: "UTILITIES", title: "Counter Internet Fiber", amount: "1200.00" }],
    sampleSales: [
      { sku: "GN-001", qty: "4", paymentMethod: "CASH", daysAgo: 0 },
      { sku: "GN-003", qty: "2", paymentMethod: "QR_DIGITAL", daysAgo: 0 },
    ],
  },
];
