/**
 * Idempotent database seed populating Platform Superadmin, realistic Nepal retail/F&B
 * stores (Pharmacy FEFO batches, Kirana grocery, Cafe tabs, Patan General Mart),
 * sample invoices, Kharcha expenses, cash drawer shifts, and shared barcodes.
 */
import { Prisma, PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { DEMO_STORES, GLOBAL_BARCODES, type SeedStoreSpec } from "./seed-data.js";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("Demo@1234", 10);

  await prisma.globalBarcodeCatalog.createMany({
    data: GLOBAL_BARCODES,
    skipDuplicates: true,
  });

  // Ensure dedicated platform Superadmin also exists even without demo store ownership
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

  for (const cfg of DEMO_STORES) {
    await seedSingleStore(cfg, passwordHash);
  }

  console.log("PasalOS rich demo & superadmin seed completed cleanly.");
}

async function seedSingleStore(cfg: SeedStoreSpec, passwordHash: string) {
  const existingUser = await prisma.user.findUnique({
    where: { email: cfg.email },
    include: { memberships: { include: { store: true } } },
  });
  if (existingUser) {
    if (cfg.isSuperadmin && !existingUser.isSuperadmin) {
      await prisma.user.update({ where: { id: existingUser.id }, data: { isSuperadmin: true } });
    }
    for (const m of existingUser.memberships) {
      if (!m.store.qrMerchantCode) {
        await prisma.store.update({
          where: { id: m.storeId },
          data: { qrMerchantCode: cfg.qrMerchantCode, qrProviderLabel: cfg.qrProviderLabel },
        });
      }
    }
    return;
  }

  await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: cfg.email,
        name: cfg.ownerName,
        phone: cfg.phone,
        passwordHash,
        isSuperadmin: Boolean(cfg.isSuperadmin),
      },
    });

    const store = await tx.store.create({
      data: {
        name: cfg.storeName,
        sector: cfg.sector,
        phone: cfg.phone,
        address: cfg.address,
        qrMerchantCode: cfg.qrMerchantCode,
        qrProviderLabel: cfg.qrProviderLabel,
      },
    });

    await tx.storeMembership.create({
      data: { userId: user.id, storeId: store.id, role: "OWNER" },
    });

    const skuToProduct = new Map<string, { id: string; name: string; cost: string; sell: string }>();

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
          mrp: p.mrp ? new Prisma.Decimal(p.mrp) : null,
          totalStock: new Prisma.Decimal(p.totalStock),
          lowStockThreshold: new Prisma.Decimal(p.lowStockThreshold ?? "5.00"),
          isMenuItem: p.isMenuItem ?? false,
          rackLocation: p.rackLocation ?? "",
          genericComposition: p.genericComposition ?? "",
          manufacturer: p.manufacturer ?? "",
          imageUrl: p.imageUrl ?? "",
        },
      });
      skuToProduct.set(p.sku, { id: prod.id, name: prod.name, cost: p.costPrice, sell: p.sellingPrice });

      if (p.batches) {
        for (const b of p.batches) {
          await tx.productBatch.create({
            data: {
              storeId: store.id,
              productId: prod.id,
              batchNumber: b.batchNumber,
              expiryDate: new Date(Date.now() + b.offsetDays * 24 * 60 * 60 * 1000),
              quantityRemaining: new Prisma.Decimal(b.qty),
              costPrice: new Prisma.Decimal(b.cost),
            },
          });
        }
      }
    }

    let firstCustomerId: string | null = null;
    for (const c of cfg.customers) {
      const createdCust = await tx.customer.create({
        data: {
          storeId: store.id,
          name: c.name,
          phone: c.phone,
          creditBalance: new Prisma.Decimal(c.balance),
        },
      });
      if (!firstCustomerId) firstCustomerId = createdCust.id;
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

    for (const ex of cfg.expenses) {
      await tx.expense.create({
        data: {
          storeId: store.id,
          category: ex.category,
          title: ex.title,
          amount: new Prisma.Decimal(ex.amount),
          paidFromDrawer: true,
          recordedById: user.id,
        },
      });
    }

    await tx.cashRegisterShift.create({
      data: {
        storeId: store.id,
        openedById: user.id,
        openingCash: new Prisma.Decimal("2500.00"),
        status: "OPEN",
        openedAt: new Date(new Date().setHours(7, 30, 0, 0)),
      },
    });

    await tx.scanSession.create({
      data: {
        storeId: store.id,
        userId: user.id,
        label: "Main Counter POS",
        active: true,
      },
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
            create: [
              {
                productId: prod.id,
                productName: prod.name,
                quantity: qtyDec,
                unitPrice: priceDec,
                unitCost: new Prisma.Decimal(prod.cost),
                lineTotal,
              },
            ],
          },
        },
      });
    }

    if (cfg.openTabs) {
      for (const tab of cfg.openTabs) {
        const lineCreates = [];
        let tabTotal = new Prisma.Decimal("0.00");
        for (const item of tab.items) {
          const prod = skuToProduct.get(item.sku);
          if (!prod) continue;
          const q = new Prisma.Decimal(item.qty);
          const p = new Prisma.Decimal(prod.sell);
          const lt = q.mul(p);
          tabTotal = tabTotal.add(lt);
          lineCreates.push({
            productId: prod.id,
            productName: prod.name,
            quantity: q,
            unitPrice: p,
            unitCost: new Prisma.Decimal(prod.cost),
            lineTotal: lt,
          });
        }
        if (lineCreates.length > 0) {
          await tx.sale.create({
            data: {
              storeId: store.id,
              invoiceNumber: invSeq++,
              cashierId: user.id,
              paymentMethod: "CASH",
              subtotal: tabTotal,
              totalAmount: tabTotal,
              source: "CAFE_TAB",
              status: "OPEN_TAB",
              tableLabel: tab.tableLabel,
              items: { create: lineCreates },
            },
          });
        }
      }
    }

    await tx.store.update({
      where: { id: store.id },
      data: { nextInvoiceSeq: invSeq },
    });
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
