/**
 * Idempotent database seed populating Platform Superadmin and rich Nepal demo workspaces
 * (Pharmacy, Kirana, Clothing Wholesale, Stationery, General Mart) with images, barcodes, and expiry batches.
 */
import { Prisma, PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { DEMO_STORES, GLOBAL_BARCODES, type SeedStoreSpec } from "./seed-data.js";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("Demo@1234", 10);

  for (const gb of GLOBAL_BARCODES) {
    await prisma.globalBarcodeCatalog.upsert({
      where: { barcode: gb.barcode },
      update: { name: gb.name, brand: gb.brand, category: gb.category, baseUnit: gb.baseUnit, originCountry: gb.originCountry, imageUrl: gb.imageUrl },
      create: gb,
    });
  }

  if (process.env.NODE_ENV !== "production" || process.env.SEED_DEFAULT_SUPERADMIN === "true") {
    await prisma.user.upsert({
      where: { email: "superadmin@pasalos.np" },
      update: { isSuperadmin: true },
      create: {
        email: "superadmin@pasalos.np",
        name: "PasalOS Superadmin",
        phone: "9800000000",
        passwordHash,
        isSuperadmin: true,
      },
    });
  }

  for (const cfg of DEMO_STORES) {
    await seedSingleStore(cfg, passwordHash);
  }

  console.log("PasalOS rich Nepali demo & superadmin seed completed cleanly.");
}

async function syncProductsAndBatches(tx: Prisma.TransactionClient, storeId: string, cfg: SeedStoreSpec) {
  const skuToProduct = new Map<string, { id: string; name: string; cost: string; sell: string }>();
  const existingProducts = await tx.product.findMany({
    where: { storeId },
    include: { batches: true },
  });
  const bySku = new Map(existingProducts.map((item) => [item.sku, item]));
  const byBarcode = new Map(existingProducts.filter((item) => item.barcode).map((item) => [item.barcode!, item]));

  for (const p of cfg.products) {
    const existingBySku = bySku.get(p.sku) ?? null;

    if (existingBySku) {
      const barcodeTaken = p.barcode ? byBarcode.get(p.barcode) ?? null : null;
      const safeBarcode = barcodeTaken && barcodeTaken.id !== existingBySku.id ? existingBySku.barcode : p.barcode;

      const updated = await tx.product.update({
        where: { id: existingBySku.id },
        data: {
          name: p.name,
          barcode: safeBarcode,
          category: p.category,
          baseUnit: p.baseUnit ?? existingBySku.baseUnit,
          packSize: p.packSize ?? existingBySku.packSize,
          variant: p.variant ?? "",
          wholesalePrice: p.wholesalePrice ? new Prisma.Decimal(p.wholesalePrice) : null,
          imageUrl: p.imageUrl ?? "",
          genericComposition: p.genericComposition ?? existingBySku.genericComposition,
          manufacturer: p.manufacturer ?? existingBySku.manufacturer,
        },
      });
      skuToProduct.set(p.sku, { id: updated.id, name: updated.name, cost: p.costPrice, sell: p.sellingPrice });

      if (p.batches && p.batches.length > 0 && existingBySku.batches.length === 0) {
        await tx.productBatch.createMany({
          data: p.batches.map((b) => ({
            storeId,
            productId: updated.id,
            batchNumber: b.batchNumber,
            expiryDate: new Date(Date.now() + b.offsetDays * 24 * 60 * 60 * 1000),
            quantityRemaining: new Prisma.Decimal(b.qty),
            costPrice: new Prisma.Decimal(b.cost),
          })),
        });
      }
      continue;
    }

    const barcodeTaken = p.barcode ? byBarcode.get(p.barcode) ?? null : null;
    const assignedBarcode = barcodeTaken ? null : p.barcode;

    const prod = await tx.product.create({
      data: {
        storeId,
        sku: p.sku,
        barcode: assignedBarcode,
        name: p.name,
        category: p.category,
        baseUnit: p.baseUnit ?? "pcs",
        packSize: p.packSize ?? 1,
        variant: p.variant ?? "",
        costPrice: new Prisma.Decimal(p.costPrice),
        sellingPrice: new Prisma.Decimal(p.sellingPrice),
        wholesalePrice: p.wholesalePrice ? new Prisma.Decimal(p.wholesalePrice) : null,
        mrp: p.mrp ? new Prisma.Decimal(p.mrp) : null,
        totalStock: new Prisma.Decimal(p.totalStock),
        lowStockThreshold: new Prisma.Decimal(p.lowStockThreshold ?? "5.00"),
        rackLocation: p.rackLocation ?? "",
        genericComposition: p.genericComposition ?? "",
        manufacturer: p.manufacturer ?? "",
        imageUrl: p.imageUrl ?? "",
      },
    });
    skuToProduct.set(p.sku, { id: prod.id, name: prod.name, cost: p.costPrice, sell: p.sellingPrice });
    if (assignedBarcode) byBarcode.set(assignedBarcode, { ...prod, batches: [] });

    if (p.batches && p.batches.length > 0) {
      await tx.productBatch.createMany({
        data: p.batches.map((b) => ({
          storeId,
          productId: prod.id,
          batchNumber: b.batchNumber,
          expiryDate: new Date(Date.now() + b.offsetDays * 24 * 60 * 60 * 1000),
          quantityRemaining: new Prisma.Decimal(b.qty),
          costPrice: new Prisma.Decimal(b.cost),
        })),
      });
    }
  }

  return skuToProduct;
}

async function seedSingleStore(cfg: SeedStoreSpec, passwordHash: string) {
  const existingUser = await prisma.user.findUnique({
    where: { email: cfg.email },
    include: { memberships: { include: { store: true } } },
  });

  if (existingUser && existingUser.memberships.length > 0) {
    if (cfg.isSuperadmin && !existingUser.isSuperadmin) {
      await prisma.user.update({ where: { id: existingUser.id }, data: { isSuperadmin: true } });
    }
    const primaryStore = existingUser.memberships[0]!.store;
    await prisma.$transaction(
      async (tx) => {
        await tx.store.update({
          where: { id: primaryStore.id },
          data: {
            qrMerchantCode: primaryStore.qrMerchantCode || cfg.qrMerchantCode,
            qrProviderLabel: primaryStore.qrProviderLabel || cfg.qrProviderLabel,
            bankName: primaryStore.bankName || cfg.bankName,
            bankAccountName: primaryStore.bankAccountName || cfg.bankAccountName,
            bankAccountNumber: primaryStore.bankAccountNumber || cfg.bankAccountNumber,
            enableWholesale: Boolean(cfg.enableWholesale || primaryStore.enableWholesale),
            enableBatchExpiry: Boolean(cfg.enableBatchExpiry || primaryStore.enableBatchExpiry),
          },
        });
        await syncProductsAndBatches(tx, primaryStore.id, cfg);
      },
      { maxWait: 15000, timeout: 60000 },
    );
    return;
  }

  await prisma.$transaction(async (tx) => {
    const user = existingUser ?? (await tx.user.create({
      data: {
        email: cfg.email,
        name: cfg.ownerName,
        phone: cfg.phone,
        passwordHash,
        isSuperadmin: Boolean(cfg.isSuperadmin),
      },
    }));

    const store = await tx.store.create({
      data: {
        name: cfg.storeName,
        sector: cfg.sector,
        phone: cfg.phone,
        address: cfg.address,
        qrMerchantCode: cfg.qrMerchantCode,
        qrProviderLabel: cfg.qrProviderLabel,
        bankName: cfg.bankName,
        bankAccountName: cfg.bankAccountName,
        bankAccountNumber: cfg.bankAccountNumber,
        simpleMode: true,
        enableWholesale: Boolean(cfg.enableWholesale),
        enableBatchExpiry: Boolean(cfg.enableBatchExpiry),
      },
    });

    await tx.storeMembership.create({
      data: { userId: user.id, storeId: store.id, role: "OWNER" },
    });

    const skuToProduct = await syncProductsAndBatches(tx, store.id, cfg);

    let firstCustomerId: string | null = null;
    for (const c of cfg.customers) {
      const createdCust = await tx.customer.create({
        data: { storeId: store.id, name: c.name, phone: c.phone, creditBalance: new Prisma.Decimal(c.balance) },
      });
      if (!firstCustomerId) firstCustomerId = createdCust.id;
    }

    for (const s of cfg.suppliers) {
      await tx.supplier.create({
        data: { storeId: store.id, name: s.name, phone: s.phone, payableBalance: new Prisma.Decimal(s.balance) },
      });
    }

    for (const ex of cfg.expenses) {
      await tx.expense.create({
        data: { storeId: store.id, category: ex.category, title: ex.title, amount: new Prisma.Decimal(ex.amount), paidFromDrawer: true, recordedById: user.id },
      });
    }

    await tx.cashRegisterShift.create({
      data: { storeId: store.id, openedById: user.id, openingCash: new Prisma.Decimal("2500.00"), status: "OPEN", openedAt: new Date(new Date().setHours(7, 30, 0, 0)) },
    });

    await tx.scanSession.create({
      data: { storeId: store.id, userId: user.id, label: "Main Counter POS", active: true },
    });

    let invSeq = 1001;
    for (const saleSpec of cfg.sampleSales) {
      const prod = skuToProduct.get(saleSpec.sku);
      if (!prod) continue;
      const qtyDec = new Prisma.Decimal(saleSpec.qty);
      const priceDec = new Prisma.Decimal(prod.sell);
      const lineTotal = qtyDec.mul(priceDec);
      const saleDate = new Date(Date.now() - (saleSpec.daysAgo ?? 0) * 24 * 60 * 60 * 1000);

      await tx.sale.create({
        data: {
          storeId: store.id,
          invoiceNumber: invSeq++,
          cashierId: user.id,
          customerId: saleSpec.paymentMethod === "CREDIT_UDHARO" ? firstCustomerId : null,
          paymentMethod: saleSpec.paymentMethod,
          cashAmount: saleSpec.paymentMethod === "CASH" ? lineTotal : new Prisma.Decimal("0.00"),
          digitalAmount: saleSpec.paymentMethod === "QR_DIGITAL" ? lineTotal : new Prisma.Decimal("0.00"),
          creditAmount: saleSpec.paymentMethod === "CREDIT_UDHARO" ? lineTotal : new Prisma.Decimal("0.00"),
          subtotal: lineTotal,
          discount: new Prisma.Decimal("0.00"),
          totalAmount: lineTotal,
          source: "WEB_POS",
          status: "COMPLETED",
          createdAt: saleDate,
          items: {
            create: [{ productId: prod.id, productName: prod.name, quantity: qtyDec, unitPrice: priceDec, unitCost: new Prisma.Decimal(prod.cost), lineTotal }],
          },
        },
      });
    }

    await tx.store.update({ where: { id: store.id }, data: { nextInvoiceSeq: invSeq } });
  }, { maxWait: 15000, timeout: 60000 });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
