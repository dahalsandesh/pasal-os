/**
 * Demo seed generator populating 3 realistic Nepal retail/F&B stores
 * (Pharmacy with FEFO expiry batches, Kirana Mart with barcodes, Cafe with menu tabs)
 * and a shared non-sensitive GlobalBarcodeCatalog. Idempotent on email & barcode.
 */
import { Prisma, PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const demoPasswordHash = await bcrypt.hash("Demo@1234", 10);

  await prisma.globalBarcodeCatalog.createMany({
    data: [
      {
        barcode: "6937544341594",
        name: "Retail Demo Pack 500g",
        brand: "Standard",
        category: "Grocery",
        baseUnit: "pcs",
        originCountry: "China",
      },
      {
        barcode: "4902430840200",
        name: "Head & Shoulders Shampoo 180ml",
        brand: "Head & Shoulders",
        category: "Personal Care",
        baseUnit: "bottle",
        originCountry: "Japan",
      },
      {
        barcode: "8901491101837",
        name: "Wai Wai Chicken Instant Noodles 75g",
        brand: "Wai Wai",
        category: "Noodles & Snacks",
        baseUnit: "pcs",
        originCountry: "India",
      },
      {
        barcode: "8901058851793",
        name: "Maggi 2-Minute Noodles 70g",
        brand: "Nestle",
        category: "Noodles & Snacks",
        baseUnit: "pcs",
        originCountry: "India",
      },
      {
        barcode: "8901725121211",
        name: "Paracetamol Cetamol 500mg Strip (10 Tabs)",
        brand: "Nepal Pharma",
        category: "Pain & Fever",
        baseUnit: "strip",
        originCountry: "India",
      },
    ],
    skipDuplicates: true,
  });

  // 1. Pharmacy Demo Store (FEFO batches & expiry warnings)
  await seedDemoStore({
    email: "pharmacy@pasalos.np",
    ownerName: "Dr. Aarav Sharma",
    storeName: "Himalayan Care Pharmacy",
    sector: "PHARMACY",
    phone: "9841001122",
    address: "Maharajgunj, Kathmandu",
    passwordHash: demoPasswordHash,
    products: [
      {
        sku: "PH-001",
        barcode: "8901725121211",
        name: "Cetamol 500mg Strip (10 Tabs)",
        category: "Pain & Fever",
        costPrice: "18.00",
        sellingPrice: "25.00",
        totalStock: "45.00",
        genericComposition: "Paracetamol IP 500mg",
        rackLocation: "RACK-A1",
        batches: [
          { batchNumber: "CT-EXPIRED", offsetDays: -15, qty: "5.00", cost: "17.00" },
          { batchNumber: "CT-NEAR", offsetDays: 22, qty: "15.00", cost: "18.00" },
          { batchNumber: "CT-FRESH", offsetDays: 320, qty: "25.00", cost: "18.50" },
        ],
      },
      {
        sku: "PH-002",
        barcode: "8901725990012",
        name: "Amoxicillin 500mg Capsule Strip",
        category: "Antibiotic",
        costPrice: "85.00",
        sellingPrice: "115.00",
        totalStock: "20.00",
        genericComposition: "Amoxicillin Trihydrate 500mg",
        rackLocation: "RACK-B3",
        batches: [{ batchNumber: "AMX-204", offsetDays: 240, qty: "20.00", cost: "85.00" }],
      },
    ],
    customers: [{ name: "Sita Gurung", phone: "9803112233", balance: "450.00" }],
    suppliers: [{ name: "Deurali Janta Distributors", phone: "014412345", balance: "12500.00" }],
  });

  // 2. Grocery / Kirana Store
  await seedDemoStore({
    email: "kirana@pasalos.np",
    ownerName: "Bikash Shrestha",
    storeName: "New Road Kirana & Mart",
    sector: "GROCERY",
    phone: "9851099887",
    address: "New Road, Kathmandu",
    passwordHash: demoPasswordHash,
    products: [
      {
        sku: "KR-001",
        barcode: "8901491101837",
        name: "Wai Wai Chicken 75g",
        category: "Snacks",
        costPrice: "19.00",
        sellingPrice: "25.00",
        totalStock: "120.00",
      },
      {
        sku: "KR-002",
        barcode: "4902430840200",
        name: "Head & Shoulders 180ml",
        category: "Personal Care",
        costPrice: "265.00",
        sellingPrice: "320.00",
        totalStock: "18.00",
      },
      {
        sku: "KR-003",
        barcode: "6937544341594",
        name: "Household Essentials Pack",
        category: "General",
        costPrice: "140.00",
        sellingPrice: "185.00",
        totalStock: "30.00",
      },
    ],
    customers: [{ name: "Ramesh Adhikari", phone: "9841223344", balance: "1250.00" }],
    suppliers: [{ name: "Kalimati Wholesale Traders", phone: "9851002211", balance: "8400.00" }],
  });

  // 3. Cafe / Table Tab Store
  await seedDemoStore({
    email: "cafe@pasalos.np",
    ownerName: "Anjali Tamang",
    storeName: "Thamel Roast & Momo Cafe",
    sector: "CAFE",
    phone: "9813445566",
    address: "Thamel, Kathmandu",
    passwordHash: demoPasswordHash,
    products: [
      {
        sku: "CF-001",
        barcode: null,
        name: "Steam Buff Momo (10 pcs)",
        category: "Kitchen",
        baseUnit: "plate",
        costPrice: "95.00",
        sellingPrice: "180.00",
        totalStock: "60.00",
        isMenuItem: true,
      },
      {
        sku: "CF-002",
        barcode: null,
        name: "Himalayan Americano",
        category: "Coffee",
        baseUnit: "cup",
        costPrice: "40.00",
        sellingPrice: "150.00",
        totalStock: "100.00",
        isMenuItem: true,
      },
    ],
    customers: [],
    suppliers: [],
  });

  console.log("PasalOS demo seed completed cleanly.");
}

async function seedDemoStore(cfg: {
  email: string;
  ownerName: string;
  storeName: string;
  sector: "PHARMACY" | "GROCERY" | "LIQUOR" | "CAFE" | "GENERAL";
  phone: string;
  address: string;
  passwordHash: string;
  products: Array<{
    sku: string;
    barcode: string | null;
    name: string;
    category: string;
    baseUnit?: string;
    costPrice: string;
    sellingPrice: string;
    totalStock: string;
    isMenuItem?: boolean;
    rackLocation?: string;
    genericComposition?: string;
    batches?: Array<{ batchNumber: string; offsetDays: number; qty: string; cost: string }>;
  }>;
  customers: Array<{ name: string; phone: string; balance: string }>;
  suppliers: Array<{ name: string; phone: string; balance: string }>;
}) {
  const existing = await prisma.user.findUnique({ where: { email: cfg.email } });
  if (existing) return;

  await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: { email: cfg.email, name: cfg.ownerName, phone: cfg.phone, passwordHash: cfg.passwordHash },
    });
    const store = await tx.store.create({
      data: { name: cfg.storeName, sector: cfg.sector, phone: cfg.phone, address: cfg.address },
    });
    await tx.storeMembership.create({ data: { userId: user.id, storeId: store.id, role: "OWNER" } });

    for (const p of cfg.products) {
      const prod = await tx.product.create({
        data: {
          storeId: store.id,
          sku: p.sku,
          barcode: p.barcode,
          name: p.name,
          category: p.category,
          baseUnit: p.baseUnit ?? "pcs",
          costPrice: new Prisma.Decimal(p.costPrice),
          sellingPrice: new Prisma.Decimal(p.sellingPrice),
          totalStock: new Prisma.Decimal(p.totalStock),
          isMenuItem: p.isMenuItem ?? false,
          rackLocation: p.rackLocation ?? "",
          genericComposition: p.genericComposition ?? "",
        },
      });
      if (p.batches) {
        for (const b of p.batches) {
          const d = new Date(Date.now() + b.offsetDays * 24 * 60 * 60 * 1000);
          await tx.productBatch.create({
            data: {
              storeId: store.id,
              productId: prod.id,
              batchNumber: b.batchNumber,
              expiryDate: d,
              quantityRemaining: new Prisma.Decimal(b.qty),
              costPrice: new Prisma.Decimal(b.cost),
            },
          });
        }
      }
    }

    for (const c of cfg.customers) {
      await tx.customer.create({
        data: {
          storeId: store.id,
          name: c.name,
          phone: c.phone,
          creditBalance: new Prisma.Decimal(c.balance),
        },
      });
    }

    for (const s of cfg.suppliers) {
      await tx.supplier.create({
        data: {
          storeId: store.id,
          name: s.name,
          phone: s.phone,
          payableBalance: new Prisma.Decimal(s.balance),
        },
      });
    }
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
