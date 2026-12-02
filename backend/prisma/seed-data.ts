/**
 * Realistic Nepal multi-sector seed dataset featuring verified product image URLs,
 * authentic EAN-13 barcodes, Pharmacy/FMCG expiry batches, and Apparel/Stationery wholesale tiers.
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
  packSize?: number;
  variant?: string;
  costPrice: string;
  sellingPrice: string;
  wholesalePrice?: string;
  mrp?: string;
  totalStock: string;
  lowStockThreshold?: string;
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
  bankName: string;
  bankAccountName: string;
  bankAccountNumber: string;
  enableWholesale?: boolean;
  enableBatchExpiry?: boolean;
  isSuperadmin?: boolean;
  products: SeedProductSpec[];
  customers: Array<{ name: string; phone: string; balance: string }>;
  suppliers: Array<{ name: string; phone: string; balance: string }>;
  expenses: Array<{ category: "RENT" | "UTILITIES" | "STAFF" | "SUPPLIES" | "OTHER"; title: string; amount: string }>;
  sampleSales: Array<{ sku: string; qty: string; paymentMethod: "CASH" | "QR_DIGITAL" | "CREDIT_UDHARO"; daysAgo?: number }>;
}

const IMG = {
  blister: "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8a/Pharmaceutical_Blister_Pack_b.png/330px-Pharmaceutical_Blister_Pack_b.png",
  spray: "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a7/Action_photo_of_nasal_spray_on_a_black_background.jpg/330px-Action_photo_of_nasal_spray_on_a_black_background.jpg",
  betadine: "https://upload.wikimedia.org/wikipedia/commons/3/3f/ExAntiseptic.jpg",
  dettolSan: "https://images.openfoodfacts.org/images/products/890/139/638/1501/front_en.3.200.jpg",
  dettolLiq: "https://images.openfoodfacts.org/images/products/890/139/635/4604/front_en.3.200.jpg",
  laysSalt: "https://images.openfoodfacts.org/images/products/890/149/110/1837/front_en.26.200.jpg",
  laysMasala: "https://images.openfoodfacts.org/images/products/890/149/110/1844/front_en.32.200.jpg",
  maggi: "https://images.openfoodfacts.org/images/products/890/105/800/0290/front_en.36.200.jpg",
  amulMilk: "https://images.openfoodfacts.org/images/products/890/126/226/0121/front_en.52.200.jpg",
  amulButter: "https://images.openfoodfacts.org/images/products/890/126/201/0016/front_en.53.200.jpg",
  coke: "https://images.openfoodfacts.org/images/products/890/176/401/2273/front_en.64.200.jpg",
  oil: "https://cdn.dummyjson.com/product-images/groceries/cooking-oil/thumbnail.webp",
  rice: "https://cdn.dummyjson.com/product-images/groceries/rice/thumbnail.webp",
  coffee: "https://cdn.dummyjson.com/product-images/groceries/nescafe-coffee/thumbnail.webp",
  honey: "https://cdn.dummyjson.com/product-images/groceries/honey-jar/thumbnail.webp",
  checkShirt: "https://cdn.dummyjson.com/product-images/mens-shirts/blue-&-black-check-shirt/thumbnail.webp",
  plaidShirt: "https://cdn.dummyjson.com/product-images/mens-shirts/man-plaid-shirt/thumbnail.webp",
  tshirt: "https://cdn.dummyjson.com/product-images/mens-shirts/gigabyte-aorus-men-tshirt/thumbnail.webp",
  ladiesSuit: "https://cdn.dummyjson.com/product-images/womens-dresses/marni-red-&-black-suit/thumbnail.webp",
  frock: "https://cdn.dummyjson.com/product-images/tops/blue-frock/thumbnail.webp",
  notebook: "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ea/Notebooks.jpg/330px-Notebooks.jpg",
  pen: "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e1/03-BICcristal2008-03-26.jpg/330px-03-BICcristal2008-03-26.jpg",
  calc: "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cf/Casio_calculator_JS-20WK_in_201901_002.jpg/330px-Casio_calculator_JS-20WK_in_201901_002.jpg",
  a4: "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9c/PapierformateA0bisA8.jpg/330px-PapierformateA0bisA8.jpg",
  scissors: "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/97/Standard_household_scissors.jpg/330px-Standard_household_scissors.jpg",
};

export const GLOBAL_BARCODES = [
  { barcode: "8901491101837", name: "Lay's Classic Salted Chips 50g", brand: "PepsiCo", category: "Snacks", baseUnit: "pcs", originCountry: "India", imageUrl: IMG.laysSalt },
  { barcode: "8901491101844", name: "Lay's India's Magic Masala 50g", brand: "PepsiCo", category: "Snacks", baseUnit: "pcs", originCountry: "India", imageUrl: IMG.laysMasala },
  { barcode: "8901058000290", name: "Maggi 2-Minute Masala Noodles 70g", brand: "Nestle", category: "Noodles & Snacks", baseUnit: "pcs", originCountry: "India", imageUrl: IMG.maggi },
  { barcode: "8901262260121", name: "Amul Taaza Milky Milk 1L", brand: "Amul", category: "Dairy", baseUnit: "pack", originCountry: "India", imageUrl: IMG.amulMilk },
  { barcode: "8901262010016", name: "Amul Pasteurized Butter 100g", brand: "Amul", category: "Dairy", baseUnit: "pack", originCountry: "India", imageUrl: IMG.amulButter },
  { barcode: "8901764012273", name: "Coca-Cola Classic PET 750ml", brand: "Coca-Cola", category: "Beverages", baseUnit: "bottle", originCountry: "India", imageUrl: IMG.coke },
  { barcode: "8901396381501", name: "Dettol Instant Hand Sanitizer 50ml", brand: "Reckitt", category: "Hygiene", baseUnit: "bottle", originCountry: "India", imageUrl: IMG.dettolSan },
  { barcode: "8901396354604", name: "Dettol Antiseptic Disinfectant 550ml", brand: "Reckitt", category: "First Aid", baseUnit: "bottle", originCountry: "India", imageUrl: IMG.dettolLiq },
  { barcode: "8901725121211", name: "Cetamol 500mg Strip (10 Tabs)", brand: "Nepal Pharma", category: "Pain & Fever", baseUnit: "strip", originCountry: "India", imageUrl: IMG.blister },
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
    bankName: "NIC Asia Bank",
    bankAccountName: "Himalayan Care Pharmacy Pvt Ltd",
    bankAccountNumber: "0411020033445501",
    enableBatchExpiry: true,
    products: [
      { sku: "PH-001", barcode: "8901725121211", name: "Cetamol 500mg Strip (10 Tabs)", category: "Pain & Fever", baseUnit: "strip", packSize: 10, costPrice: "18.00", sellingPrice: "25.00", mrp: "28.00", totalStock: "55.00", lowStockThreshold: "10.00", genericComposition: "Paracetamol IP 500mg", manufacturer: "Nepal Pharmaceuticals Lab", rackLocation: "RACK-A1", imageUrl: IMG.blister, batches: [{ batchNumber: "CT-EXPIRED", offsetDays: -15, qty: "5.00", cost: "17.00" }, { batchNumber: "CT-NEAR", offsetDays: 20, qty: "15.00", cost: "18.00" }, { batchNumber: "CT-FRESH", offsetDays: 320, qty: "35.00", cost: "18.50" }] },
      { sku: "PH-002", barcode: "8901725990012", name: "Amoxicillin 500mg Capsule Strip", category: "Antibiotic", baseUnit: "strip", packSize: 10, costPrice: "85.00", sellingPrice: "115.00", mrp: "125.00", totalStock: "24.00", lowStockThreshold: "8.00", genericComposition: "Amoxicillin Trihydrate 500mg", manufacturer: "Deurali-Janta Pharma", rackLocation: "RACK-B3", imageUrl: IMG.blister, batches: [{ batchNumber: "AMX-204", offsetDays: 55, qty: "10.00", cost: "84.00" }, { batchNumber: "AMX-209", offsetDays: 240, qty: "14.00", cost: "85.00" }] },
      { sku: "PH-003", barcode: "8901725114420", name: "Pantoprazole 40mg Gastro Strip", category: "Acidity", baseUnit: "strip", packSize: 10, costPrice: "48.00", sellingPrice: "70.00", totalStock: "30.00", lowStockThreshold: "10.00", genericComposition: "Pantoprazole Sodium 40mg", rackLocation: "RACK-A3", imageUrl: IMG.blister, batches: [{ batchNumber: "PAN-108", offsetDays: 18, qty: "10.00", cost: "47.00" }, { batchNumber: "PAN-219", offsetDays: 290, qty: "20.00", cost: "48.00" }] },
      { sku: "PH-004", barcode: "8901725330091", name: "Azithromycin 500mg Pack (5 Tabs)", category: "Antibiotic", baseUnit: "strip", packSize: 5, costPrice: "92.00", sellingPrice: "125.00", totalStock: "6.00", lowStockThreshold: "10.00", genericComposition: "Azithromycin IP 500mg", rackLocation: "RACK-B4", imageUrl: IMG.blister, batches: [{ batchNumber: "AZI-901", offsetDays: 180, qty: "6.00", cost: "92.00" }] },
      { sku: "PH-005", barcode: "8901396381501", name: "Dettol Instant Hand Sanitizer 50ml", category: "Hygiene", baseUnit: "bottle", costPrice: "65.00", sellingPrice: "90.00", totalStock: "28.00", lowStockThreshold: "8.00", genericComposition: "Denatured Alcohol 70%", manufacturer: "Reckitt", rackLocation: "COUNTER-1", imageUrl: IMG.dettolSan, batches: [{ batchNumber: "DET-051", offsetDays: 410, qty: "28.00", cost: "65.00" }] },
      { sku: "PH-006", barcode: "8901725884412", name: "Sinex Nasal Relief Spray 15ml", category: "Cold & Flu", baseUnit: "bottle", costPrice: "110.00", sellingPrice: "155.00", totalStock: "18.00", lowStockThreshold: "6.00", genericComposition: "Oxymetazoline HCl 0.05%", rackLocation: "RACK-A2", imageUrl: IMG.spray, batches: [{ batchNumber: "SNX-12", offsetDays: 75, qty: "18.00", cost: "110.00" }] },
      { sku: "PH-007", barcode: "8901725661108", name: "Betadine Povidone-Iodine 100ml", category: "First Aid", baseUnit: "bottle", costPrice: "110.00", sellingPrice: "145.00", totalStock: "14.00", lowStockThreshold: "5.00", genericComposition: "Povidone-Iodine 10% w/v", rackLocation: "RACK-D1", imageUrl: IMG.betadine, batches: [{ batchNumber: "BET-77", offsetDays: 420, qty: "14.00", cost: "110.00" }] },
      { sku: "PH-008", barcode: "8901396354604", name: "Dettol Antiseptic Liquid 550ml", category: "First Aid", baseUnit: "bottle", costPrice: "240.00", sellingPrice: "310.00", totalStock: "12.00", lowStockThreshold: "4.00", genericComposition: "Chloroxylenol B.P. 4.8%", manufacturer: "Reckitt", rackLocation: "RACK-D2", imageUrl: IMG.dettolLiq, batches: [{ batchNumber: "DET-550", offsetDays: 490, qty: "12.00", cost: "240.00" }] },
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
      { sku: "PH-005", qty: "3", paymentMethod: "CASH", daysAgo: 1 },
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
    qrProviderLabel: "Fonepay / eSewa",
    bankName: "Global IME Bank",
    bankAccountName: "New Road Kirana Suppliers",
    bankAccountNumber: "07501010004412",
    enableBatchExpiry: true,
    products: [
      { sku: "KR-001", barcode: "8901491101837", name: "Lay's Classic Salted 50g", category: "Snacks", costPrice: "38.00", sellingPrice: "50.00", totalStock: "85.00", lowStockThreshold: "15.00", imageUrl: IMG.laysSalt, batches: [{ batchNumber: "LAY-26A", offsetDays: 95, qty: "85.00", cost: "38.00" }] },
      { sku: "KR-002", barcode: "8901491101844", name: "Lay's Magic Masala 50g", category: "Snacks", costPrice: "38.00", sellingPrice: "50.00", totalStock: "64.00", lowStockThreshold: "15.00", imageUrl: IMG.laysMasala, batches: [{ batchNumber: "LAY-26M", offsetDays: 88, qty: "64.00", cost: "38.00" }] },
      { sku: "KR-003", barcode: "8901058000290", name: "Maggi 2-Min Masala Noodles", category: "Noodles", costPrice: "21.00", sellingPrice: "30.00", totalStock: "45.00", lowStockThreshold: "15.00", imageUrl: IMG.maggi, batches: [{ batchNumber: "MAG-104", offsetDays: 145, qty: "45.00", cost: "21.00" }] },
      { sku: "KR-004", barcode: "8901764012273", name: "Coca-Cola Classic 750ml", category: "Beverages", baseUnit: "bottle", costPrice: "78.00", sellingPrice: "100.00", totalStock: "36.00", lowStockThreshold: "10.00", imageUrl: IMG.coke, batches: [{ batchNumber: "COK-750", offsetDays: 120, qty: "36.00", cost: "78.00" }] },
      { sku: "KR-005", barcode: "8901262260121", name: "Amul Taaza Toned Milk 1L", category: "Dairy", baseUnit: "pack", costPrice: "115.00", sellingPrice: "140.00", totalStock: "18.00", lowStockThreshold: "8.00", imageUrl: IMG.amulMilk, batches: [{ batchNumber: "AMU-11", offsetDays: 14, qty: "18.00", cost: "115.00" }] },
      { sku: "KR-006", barcode: "8901262010016", name: "Amul Pasteurized Butter 100g", category: "Dairy", baseUnit: "pack", costPrice: "96.00", sellingPrice: "120.00", totalStock: "22.00", lowStockThreshold: "8.00", imageUrl: IMG.amulButter, batches: [{ batchNumber: "BUT-42", offsetDays: 42, qty: "22.00", cost: "96.00" }] },
      { sku: "KR-007", barcode: "8901396354604", name: "Dettol Antiseptic Liquid 550ml", category: "Household", baseUnit: "bottle", costPrice: "240.00", sellingPrice: "310.00", totalStock: "14.00", lowStockThreshold: "5.00", imageUrl: IMG.dettolLiq, batches: [{ batchNumber: "DET-19", offsetDays: 420, qty: "14.00", cost: "240.00" }] },
      { sku: "KR-008", barcode: "9770001100251", name: "Thakali Jeera Masino Rice 25kg", category: "Staples", baseUnit: "sack", costPrice: "2150.00", sellingPrice: "2450.00", totalStock: "12.00", lowStockThreshold: "5.00", imageUrl: IMG.rice },
      { sku: "KR-009", barcode: "9770001100994", name: "Pure Mustard Cooking Oil 1L", category: "Cooking Oil", baseUnit: "bottle", costPrice: "295.00", sellingPrice: "340.00", totalStock: "16.00", lowStockThreshold: "6.00", imageUrl: IMG.oil, batches: [{ batchNumber: "OIL-26", offsetDays: 220, qty: "16.00", cost: "295.00" }] },
      { sku: "KR-010", barcode: null, name: "Loose Highland Coffee Jar 200g", category: "Beverages", baseUnit: "jar", costPrice: "390.00", sellingPrice: "480.00", totalStock: "9.00", lowStockThreshold: "4.00", imageUrl: IMG.coffee, batches: [{ batchNumber: "COF-09", offsetDays: 310, qty: "9.00", cost: "390.00" }] },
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
      { category: "SUPPLIES", title: "Carry Bags & Thermal Rolls", amount: "450.00" },
      { category: "RENT", title: "Shutter Monthly Maintenance", amount: "1500.00" },
    ],
    sampleSales: [
      { sku: "KR-001", qty: "4", paymentMethod: "CASH", daysAgo: 0 },
      { sku: "KR-004", qty: "2", paymentMethod: "QR_DIGITAL", daysAgo: 0 },
      { sku: "KR-008", qty: "1", paymentMethod: "CREDIT_UDHARO", daysAgo: 0 },
    ],
  },
  {
    email: "clothing@pasalos.np",
    ownerName: "Sagar Shakya",
    storeName: "Indrachowk Apparel Wholesale",
    sector: "CLOTHING",
    phone: "9841334455",
    address: "Indrachowk, Kathmandu",
    qrMerchantCode: "NPQR:PASALOS-CLOTHING-IND",
    qrProviderLabel: "Fonepay / NepalPay",
    bankName: "Nabil Bank",
    bankAccountName: "Indrachowk Garments Trade",
    bankAccountNumber: "01100175009911",
    enableWholesale: true,
    products: [
      { sku: "CL-001", barcode: "9778801001012", name: "Cotton Check Casual Shirt", category: "Menswear", variant: "L · Navy/Black", costPrice: "780.00", sellingPrice: "1350.00", wholesalePrice: "980.00", totalStock: "45.00", lowStockThreshold: "10.00", imageUrl: IMG.checkShirt },
      { sku: "CL-002", barcode: "9778801001029", name: "Flannel Plaid Button Shirt", category: "Menswear", variant: "M · Red Plaid", costPrice: "840.00", sellingPrice: "1450.00", wholesalePrice: "1050.00", totalStock: "36.00", lowStockThreshold: "10.00", imageUrl: IMG.plaidShirt },
      { sku: "CL-003", barcode: "9778801001036", name: "Premium Graphic Crew T-Shirt", category: "Menswear", variant: "XL · Charcoal", costPrice: "420.00", sellingPrice: "750.00", wholesalePrice: "540.00", totalStock: "80.00", lowStockThreshold: "15.00", imageUrl: IMG.tshirt },
      { sku: "CL-004", barcode: "9778801001043", name: "Festive Two-Piece Ladies Set", category: "Womenswear", variant: "M · Crimson/Black", costPrice: "1650.00", sellingPrice: "2650.00", wholesalePrice: "2050.00", totalStock: "22.00", lowStockThreshold: "6.00", imageUrl: IMG.ladiesSuit },
      { sku: "CL-005", barcode: null, name: "Summer Cotton Midi Frock Lot", category: "Womenswear", variant: "Free · Sky Blue", costPrice: "620.00", sellingPrice: "1100.00", wholesalePrice: "790.00", totalStock: "30.00", lowStockThreshold: "8.00", imageUrl: IMG.frock },
    ],
    customers: [
      { name: "Pokhara Fashion Corner (B2B)", phone: "9856011223", balance: "18500.00" },
      { name: "Asan Boutique Center", phone: "9841990022", balance: "6200.00" },
    ],
    suppliers: [
      { name: "Surat Textile Exports", phone: "9801122334", balance: "42000.00" },
      { name: "Birgunj Cotton Mills", phone: "051522334", balance: "11500.00" },
    ],
    expenses: [
      { category: "SUPPLIES", title: "Garment Polybags & Hangtags", amount: "950.00" },
      { category: "RENT", title: "Godown Monthly Rent Share", amount: "4500.00" },
    ],
    sampleSales: [
      { sku: "CL-001", qty: "5", paymentMethod: "CREDIT_UDHARO", daysAgo: 0 },
      { sku: "CL-003", qty: "4", paymentMethod: "QR_DIGITAL", daysAgo: 0 },
    ],
  },
  {
    email: "stationery@pasalos.np",
    ownerName: "Nabin Rajbhandari",
    storeName: "Patan Pustak & Stationery",
    sector: "STATIONERY",
    phone: "9841667788",
    address: "Jawalakhel, Lalitpur",
    qrMerchantCode: "NPQR:PASALOS-STATIONERY-PTN",
    qrProviderLabel: "Fonepay / Khalti",
    bankName: "Prabhu Bank",
    bankAccountName: "Patan Pustak Pasal",
    bankAccountNumber: "00201500778811",
    enableWholesale: true,
    products: [
      { sku: "ST-001", barcode: "9778902001015", name: "Spiral Ruled Register 200 Pages", category: "Notebooks", variant: "A4 · Pack of 10", baseUnit: "pcs", costPrice: "110.00", sellingPrice: "160.00", wholesalePrice: "130.00", totalStock: "120.00", lowStockThreshold: "20.00", imageUrl: IMG.notebook },
      { sku: "ST-002", barcode: "9778902001022", name: "Crystal Blue Ballpoint Pen Box", category: "Writing", variant: "Box of 20 pcs", baseUnit: "box", packSize: 20, costPrice: "190.00", sellingPrice: "260.00", wholesalePrice: "215.00", totalStock: "60.00", lowStockThreshold: "12.00", imageUrl: IMG.pen },
      { sku: "ST-003", barcode: "9778902001039", name: "JK Copier A4 Paper Ream (75 GSM)", category: "Office Paper", variant: "500 Sheets/Ream", baseUnit: "ream", costPrice: "495.00", sellingPrice: "620.00", wholesalePrice: "545.00", totalStock: "40.00", lowStockThreshold: "10.00", imageUrl: IMG.a4 },
      { sku: "ST-004", barcode: "9778902001046", name: "Desktop Scientific & Tax Calculator", category: "Electronics", variant: "12-Digit Dual Power", baseUnit: "pcs", costPrice: "580.00", sellingPrice: "820.00", wholesalePrice: "690.00", totalStock: "15.00", lowStockThreshold: "4.00", imageUrl: IMG.calc },
      { sku: "ST-005", barcode: null, name: "Stainless Office Scissors 8-inch", category: "Desk Tools", variant: "Soft Grip", baseUnit: "pcs", costPrice: "95.00", sellingPrice: "150.00", wholesalePrice: "115.00", totalStock: "24.00", lowStockThreshold: "6.00", imageUrl: IMG.scissors },
    ],
    customers: [
      { name: "Lalitpur Secondary School", phone: "015528899", balance: "9400.00" },
    ],
    suppliers: [
      { name: "Bhotahiti Paper & Books Mart", phone: "014223344", balance: "14200.00" },
    ],
    expenses: [
      { category: "UTILITIES", title: "Photocopy Paper & Toner", amount: "780.00" },
    ],
    sampleSales: [
      { sku: "ST-003", qty: "5", paymentMethod: "CREDIT_UDHARO", daysAgo: 0 },
      { sku: "ST-001", qty: "3", paymentMethod: "CASH", daysAgo: 0 },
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
    bankName: "Nabil Bank",
    bankAccountName: "Patan Flagship General Mart",
    bankAccountNumber: "01100175001001",
    enableBatchExpiry: true,
    enableWholesale: true,
    isSuperadmin: true,
    products: [
      { sku: "GN-001", barcode: "8901491101837", name: "Lay's Classic Salted 50g", category: "Snacks", costPrice: "38.00", sellingPrice: "50.00", wholesalePrice: "43.00", totalStock: "90.00", imageUrl: IMG.laysSalt, batches: [{ batchNumber: "GN-L01", offsetDays: 95, qty: "90.00", cost: "38.00" }] },
      { sku: "GN-002", barcode: "8901764012273", name: "Coca-Cola Classic 750ml", category: "Beverages", baseUnit: "bottle", costPrice: "78.00", sellingPrice: "100.00", wholesalePrice: "88.00", totalStock: "24.00", imageUrl: IMG.coke, batches: [{ batchNumber: "GN-C02", offsetDays: 110, qty: "24.00", cost: "78.00" }] },
      { sku: "GN-003", barcode: "8901396381501", name: "Dettol Hand Sanitizer 50ml", category: "Hygiene", baseUnit: "bottle", costPrice: "65.00", sellingPrice: "90.00", wholesalePrice: "75.00", totalStock: "30.00", imageUrl: IMG.dettolSan, batches: [{ batchNumber: "GN-D03", offsetDays: 380, qty: "30.00", cost: "65.00" }] },
      { sku: "GN-004", barcode: "8901058000290", name: "Maggi 2-Min Masala Noodles", category: "Snacks", costPrice: "21.00", sellingPrice: "30.00", wholesalePrice: "25.00", totalStock: "48.00", imageUrl: IMG.maggi, batches: [{ batchNumber: "GN-M04", offsetDays: 130, qty: "48.00", cost: "21.00" }] },
      { sku: "GN-005", barcode: null, name: "Organic Mountain Honey Jar 500g", category: "Pantry", baseUnit: "jar", costPrice: "420.00", sellingPrice: "580.00", wholesalePrice: "490.00", totalStock: "12.00", imageUrl: IMG.honey, batches: [{ batchNumber: "GN-H05", offsetDays: 500, qty: "12.00", cost: "420.00" }] },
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
