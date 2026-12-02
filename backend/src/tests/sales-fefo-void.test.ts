/**
 * Integration tests covering atomic stock deduction, Pharmacy FEFO batch selection,
 * SaleItem cost-price snapshots, and atomic Void/Return rollback against PostgreSQL.
 */
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../lib/prisma.js";
import { createTestApp, registerFixture, resetDatabase } from "./helpers.js";

let app: FastifyInstance;

beforeAll(async () => {
  app = await createTestApp();
});

afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
});

beforeEach(async () => {
  await resetDatabase();
});

describe("Sales Checkout, Pharmacy FEFO & Atomic Void", () => {
  it("deducts Pharmacy stock strictly by FEFO, skips expired batches, and snapshots unitCost", async () => {
    const auth = await registerFixture(app, "pharma@test.np", "Test Pharma", "PHARMACY");

    // Seed product with 0 stock initially, then load 3 batches: expired, near-expiry, fresh
    const prodRes = await app.inject({
      method: "POST",
      url: "/api/v1/products/",
      headers: auth.headers,
      payload: { sku: "MED-01", barcode: "8901725121211", name: "Cetamol", costPrice: 10, sellingPrice: 25 },
    });
    expect(prodRes.statusCode).toBe(201);
    const product = prodRes.json() as { id: string };

    const dayMs = 24 * 60 * 60 * 1000;
    const isoOffset = (d: number) => new Date(Date.now() + d * dayMs).toISOString().slice(0, 10);

    // Load near-expiry batch (qty 4 @ cost 12) + fresh batch (qty 10 @ cost 15) + expired batch (qty 5 @ cost 8)
    for (const b of [
      { qty: 5, cost: 8, batchNumber: "B-EXP", expiryDate: isoOffset(-10) },
      { qty: 4, cost: 12, batchNumber: "B-NEAR", expiryDate: isoOffset(15) },
      { qty: 10, cost: 15, batchNumber: "B-FRESH", expiryDate: isoOffset(200) },
    ]) {
      const stockRes = await app.inject({
        method: "POST",
        url: "/api/v1/stock-in/",
        headers: auth.headers,
        payload: {
          items: [
            {
              productId: product.id,
              quantity: b.qty,
              unitCost: b.cost,
              batchNumber: b.batchNumber,
              expiryDate: b.expiryDate,
            },
          ],
        },
      });
      expect(stockRes.statusCode).toBe(201);
    }

    // Checkout qty 6 -> must consume all 4 from B-NEAR (@12) + 2 from B-FRESH (@15) -> unitCost = (48+30)/6 = 13.00
    const saleRes = await app.inject({
      method: "POST",
      url: "/api/v1/sales/checkout/",
      headers: auth.headers,
      payload: {
        items: [{ productId: product.id, quantity: 6 }],
        paymentMethod: "CASH",
      },
    });
    expect(saleRes.statusCode).toBe(201);
    const sale = saleRes.json() as {
      id: string;
      totalAmount: string;
      items: Array<{ unitCost: string; unitPrice: string }>;
    };
    expect(sale.totalAmount).toBe("150");
    expect(Number(sale.items[0]!.unitCost)).toBe(13);

    const batchesAfter = await prisma.productBatch.findMany({
      where: { productId: product.id },
      orderBy: { expiryDate: "asc" },
    });
    expect(batchesAfter.map((b) => [b.batchNumber, Number(b.quantityRemaining)])).toEqual([
      ["B-EXP", 5],
      ["B-NEAR", 0],
      ["B-FRESH", 8],
    ]);

    // Attempting to buy 9 (only 8 non-expired remain, plus 5 expired) must fail cleanly
    const expiredFail = await app.inject({
      method: "POST",
      url: "/api/v1/sales/checkout/",
      headers: auth.headers,
      payload: { items: [{ productId: product.id, quantity: 9 }], paymentMethod: "CASH" },
    });
    expect(expiredFail.statusCode).toBe(400);
    expect(expiredFail.json().error).toBe("EXPIRED_STOCK_ONLY");

    // Subsequent cost hike must NOT change historical SaleItem.unitCost snapshot
    await app.inject({
      method: "POST",
      url: "/api/v1/stock-in/",
      headers: auth.headers,
      payload: { items: [{ productId: product.id, quantity: 2, unitCost: 99 }] },
    });
    const historicalItem = await prisma.saleItem.findFirstOrThrow({ where: { saleId: sale.id } });
    expect(Number(historicalItem.unitCost)).toBe(13);
  });

  it("atomically voids completed invoice, restores stock/batches & Udharo, and blocks double void", async () => {
    const auth = await registerFixture(app, "mart@test.np", "Kirana Mart", "GROCERY");

    const prod = (
      await app.inject({
        method: "POST",
        url: "/api/v1/products/",
        headers: auth.headers,
        payload: { sku: "KR-1", name: "Rice 5kg", costPrice: 400, sellingPrice: 500, totalStock: 10 },
      })
    ).json() as { id: string };

    const cust = (
      await app.inject({
        method: "POST",
        url: "/api/v1/customers/",
        headers: auth.headers,
        payload: { name: "Hari", phone: "9841000001" },
      })
    ).json() as { id: string };

    const saleRes = await app.inject({
      method: "POST",
      url: "/api/v1/sales/checkout/",
      headers: auth.headers,
      payload: {
        items: [{ productId: prod.id, quantity: 3 }],
        paymentMethod: "CREDIT_UDHARO",
        customerId: cust.id,
      },
    });
    expect(saleRes.statusCode).toBe(201);
    const saleId = saleRes.json().id as string;

    const voidRes = await app.inject({
      method: "POST",
      url: `/api/v1/sales/${saleId}/void/`,
      headers: auth.headers,
      payload: { reason: "Returned sealed bag" },
    });
    expect(voidRes.statusCode).toBe(200);
    expect(voidRes.json().status).toBe("VOIDED");

    const restoredProd = await prisma.product.findUniqueOrThrow({ where: { id: prod.id } });
    const restoredCust = await prisma.customer.findUniqueOrThrow({ where: { id: cust.id } });
    expect(Number(restoredProd.totalStock)).toBe(10);
    expect(Number(restoredCust.creditBalance)).toBe(0);

    const secondVoid = await app.inject({
      method: "POST",
      url: `/api/v1/sales/${saleId}/void/`,
      headers: auth.headers,
      payload: {},
    });
    expect(secondVoid.statusCode).toBe(400);
    expect(secondVoid.json().error).toBe("ALREADY_VOIDED");
  });

  it("writes off damaged/expired pharmacy batches, saves product image URLs, and updates store QR config", async () => {
    const auth = await registerFixture(app, "adj@test.np", "Pulse Care Pharmacy", "PHARMACY");
    const dayMs = 24 * 60 * 60 * 1000;
    const expiredDate = new Date(Date.now() - 5 * dayMs).toISOString().slice(0, 10);

    const prodRes = await app.inject({
      method: "POST",
      url: "/api/v1/products/",
      headers: auth.headers,
      payload: {
        sku: "PH-99",
        name: "Vitamin D3 Drop",
        costPrice: 50,
        sellingPrice: 80,
        totalStock: 10,
        manufacturer: "Nepal Pharma",
        imageUrl: "https://cdn.example.com/vit-d3.png",
        initialBatchNumber: "VD-OLD",
        initialExpiryDate: expiredDate,
      },
    });
    expect(prodRes.statusCode).toBe(201);
    const prod = prodRes.json() as { id: string; imageUrl: string; manufacturer: string };
    expect(prod.imageUrl).toBe("https://cdn.example.com/vit-d3.png");
    expect(prod.manufacturer).toBe("Nepal Pharma");

    const batchesRes = await app.inject({
      method: "GET",
      url: `/api/v1/products/${prod.id}/batches/`,
      headers: auth.headers,
    });
    const batchId = (batchesRes.json() as { batches: Array<{ id: string }> }).batches[0]!.id;

    const adjRes = await app.inject({
      method: "POST",
      url: `/api/v1/products/${prod.id}/adjust-stock/`,
      headers: auth.headers,
      payload: { batchId, quantity: 4, reason: "EXPIRED", notes: "Removed from shelf" },
    });
    expect(adjRes.statusCode).toBe(200);
    expect(adjRes.json().totalStock).toBe("6.00");

    const storePatch = await app.inject({
      method: "PATCH",
      url: "/api/v1/store/settings/",
      headers: auth.headers,
      payload: { qrMerchantCode: "NPQR:PULSE-99", qrProviderLabel: "eSewa QR", panNumber: "601234567", vatEnabled: true },
    });
    expect(storePatch.statusCode).toBe(200);
    const updatedStore = (storePatch.json() as { store: { qrMerchantCode: string; panNumber: string; vatEnabled: boolean } }).store;
    expect(updatedStore.qrMerchantCode).toBe("NPQR:PULSE-99");
    expect(updatedStore.panNumber).toBe("601234567");
    expect(updatedStore.vatEnabled).toBe(true);
  });

  it("handles partial item returns accurately without voiding the entire invoice", async () => {
    const auth = await registerFixture(app, "ret@test.np", "Return Mart", "GROCERY");
    const prod = (
      await app.inject({
        method: "POST",
        url: "/api/v1/products/",
        headers: auth.headers,
        payload: { sku: "RT-1", name: "Soap Bar", costPrice: 30, sellingPrice: 50, totalStock: 10 },
      })
    ).json() as { id: string };

    const saleRes = await app.inject({
      method: "POST",
      url: "/api/v1/sales/checkout/",
      headers: auth.headers,
      payload: { items: [{ productId: prod.id, quantity: 4 }], paymentMethod: "CASH" },
    });
    expect(saleRes.statusCode).toBe(201);
    const sale = saleRes.json() as { id: string; items: Array<{ id: string }> };

    const retRes = await app.inject({
      method: "POST",
      url: `/api/v1/sales/${sale.id}/return-items/`,
      headers: auth.headers,
      payload: { items: [{ saleItemId: sale.items[0]!.id, quantity: 1 }], reason: "Damaged box" },
    });
    expect(retRes.statusCode).toBe(200);
    expect((retRes.json() as { refundAmount: string; sale: { totalAmount: string; status: string } }).refundAmount).toBe("50.00");
    expect((retRes.json() as { sale: { totalAmount: string; status: string } }).sale.totalAmount).toBe("150");
    expect((retRes.json() as { sale: { status: string } }).sale.status).toBe("COMPLETED");

    const updatedProd = await prisma.product.findUniqueOrThrow({ where: { id: prod.id } });
    expect(Number(updatedProd.totalStock)).toBe(7);
  });

  it("seeds starter catalog with unbarcoded items, links barcodes cleanly, and handles null mobile stock-in fields", async () => {
    const auth = await registerFixture(app, "starter@test.np", "New Shop", "GROCERY");

    // Seed sector starter pack
    const seedRes = await app.inject({
      method: "POST",
      url: "/api/v1/products/seed-starter/",
      headers: auth.headers,
    });
    expect(seedRes.statusCode).toBe(200);
    expect((seedRes.json() as { created: number }).created).toBeGreaterThanOrEqual(5);

    // Filter items missing barcodes
    const missingRes = await app.inject({
      method: "GET",
      url: "/api/v1/products/?filter=missing_barcode",
      headers: auth.headers,
    });
    expect(missingRes.statusCode).toBe(200);
    const unbarcoded = (missingRes.json() as { items: Array<{ id: string; totalStock: string }> }).items;
    expect(unbarcoded.length).toBeGreaterThan(0);

    // Link a barcode AND update stock directly on edit
    const linkRes = await app.inject({
      method: "PATCH",
      url: `/api/v1/products/${unbarcoded[0]!.id}/`,
      headers: auth.headers,
      payload: { barcode: "8909998887771", totalStock: 75 },
    });
    expect(linkRes.statusCode).toBe(200);
    expect((linkRes.json() as { barcode: string; totalStock: string }).barcode).toBe("8909998887771");
    expect((linkRes.json() as { totalStock: string }).totalStock).toBe("75.00");

    // Quick-create without explicit SKU + mobile Stock-In with null optional fields
    const quickRes = await app.inject({
      method: "POST",
      url: "/api/v1/products/",
      headers: auth.headers,
      payload: { name: "Noodles AutoSku", barcode: "8905556667772", costPrice: 0, sellingPrice: 25, totalStock: 0 },
    });
    expect(quickRes.statusCode).toBe(201);
    const quickProd = quickRes.json() as { id: string; sku: string };
    expect(quickProd.sku.length).toBeGreaterThan(0);

    const mobileStockIn = await app.inject({
      method: "POST",
      url: "/api/v1/stock-in/",
      headers: auth.headers,
      payload: {
        supplierId: null,
        referenceNo: null,
        paidAmount: 0,
        paymentMethod: "CREDIT_UDHARO",
        items: [
          { productId: quickProd.id, quantity: 12, unitCost: 18, batchNumber: null, expiryDate: null },
        ],
      },
    });
    expect(mobileStockIn.statusCode).toBe(201);

    const refreshed = await prisma.product.findUniqueOrThrow({ where: { id: quickProd.id } });
    expect(Number(refreshed.totalStock)).toBe(12);
  });
});
