/**
 * Integration tests covering starter catalog seeding (Kirana + Clothing Wholesale),
 * barcode linking via PATCH /products/:id/, mobile null Stock-In safety, WHOLESALE
 * checkout tier enforcement, and structured bank QR store settings.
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

describe("Starter Onboarding, Barcode Link, Clothing Wholesale & Bank QR Settings", () => {
  it("seeds starter catalog with unbarcoded items, links barcodes cleanly, and accepts null mobile stock-in fields", async () => {
    const auth = await registerFixture(app, "starter@test.np", "New Shop", "GROCERY");

    const seedRes = await app.inject({
      method: "POST",
      url: "/api/v1/products/seed-starter/",
      headers: auth.headers,
    });
    expect(seedRes.statusCode).toBe(200);
    expect((seedRes.json() as { created: number }).created).toBeGreaterThanOrEqual(5);

    const missingRes = await app.inject({
      method: "GET",
      url: "/api/v1/products/?filter=missing_barcode",
      headers: auth.headers,
    });
    expect(missingRes.statusCode).toBe(200);
    const unbarcoded = (missingRes.json() as { items: Array<{ id: string }> }).items;
    expect(unbarcoded.length).toBeGreaterThan(0);

    const linkRes = await app.inject({
      method: "PATCH",
      url: `/api/v1/products/${unbarcoded[0]!.id}/`,
      headers: auth.headers,
      payload: { barcode: "8909998887771", totalStock: 75 },
    });
    expect(linkRes.statusCode).toBe(200);
    expect((linkRes.json() as { barcode: string; totalStock: string }).barcode).toBe("8909998887771");
    expect((linkRes.json() as { totalStock: string }).totalStock).toBe("75.00");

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
        items: [{ productId: quickProd.id, quantity: 12, unitCost: 18, batchNumber: null, expiryDate: null }],
      },
    });
    expect(mobileStockIn.statusCode).toBe(201);

    const refreshed = await prisma.product.findUniqueOrThrow({ where: { id: quickProd.id } });
    expect(Number(refreshed.totalStock)).toBe(12);
  });

  it("supports CLOTHING wholesale starter, server-authoritative WHOLESALE tier, and bank QR config", async () => {
    const auth = await registerFixture(app, "cloth@test.np", "New Road Apparel", "CLOTHING");

    const seedRes = await app.inject({
      method: "POST",
      url: "/api/v1/products/seed-starter/",
      headers: auth.headers,
    });
    expect(seedRes.statusCode).toBe(200);
    expect((seedRes.json() as { created: number }).created).toBeGreaterThanOrEqual(5);

    const listRes = await app.inject({
      method: "GET",
      url: "/api/v1/products/",
      headers: auth.headers,
    });
    const tee = (listRes.json() as { items: Array<{ id: string; sellingPrice: string; wholesalePrice: string }> }).items[0]!;
    expect(Number(tee.wholesalePrice)).toBeLessThan(Number(tee.sellingPrice));

    const wholesaleSale = await app.inject({
      method: "POST",
      url: "/api/v1/sales/checkout/",
      headers: auth.headers,
      payload: {
        items: [{ productId: tee.id, quantity: 6 }],
        paymentMethod: "CASH",
        priceTier: "WHOLESALE",
      },
    });
    expect(wholesaleSale.statusCode).toBe(201);
    expect(Number(wholesaleSale.json().totalAmount)).toBeCloseTo(Number(tee.wholesalePrice) * 6, 2);

    const bankPatch = await app.inject({
      method: "PATCH",
      url: "/api/v1/store/settings/",
      headers: auth.headers,
      payload: {
        bankName: "Nabil Bank",
        bankAccountName: "New Road Apparel Pvt Ltd",
        bankAccountNumber: "0110017500123",
        qrAutoFillRemarks: false,
      },
    });
    expect(bankPatch.statusCode).toBe(200);
    expect(bankPatch.json().store.bankName).toBe("Nabil Bank");
    expect(bankPatch.json().store.qrAutoFillRemarks).toBe(false);
  });

  it("handles Purchase Return to supplier atomically and defaults store module toggles by sector", async () => {
    const auth = await registerFixture(app, "pharma-ret@test.np", "Himal Meds", "PHARMACY");
    const settingsRes = await app.inject({
      method: "GET",
      url: "/api/v1/store/settings/",
      headers: auth.headers,
    });
    expect(settingsRes.statusCode).toBe(200);
    const store = (settingsRes.json() as { store: { enableBatchExpiry: boolean; enableWholesale: boolean; simpleMode: boolean } }).store;
    expect(store.enableBatchExpiry).toBe(true);
    expect(store.enableWholesale).toBe(false);
    expect(store.simpleMode).toBe(true);

    const supRes = await app.inject({
      method: "POST",
      url: "/api/v1/suppliers/",
      headers: auth.headers,
      payload: { name: "Deurali Pharma Dist", phone: "9801112233" },
    });
    const supId = (supRes.json() as { id: string }).id;

    const prodRes = await app.inject({
      method: "POST",
      url: "/api/v1/products/",
      headers: auth.headers,
      payload: { name: "Azithro 500mg", costPrice: 100, sellingPrice: 130, totalStock: 0 },
    });
    const prodId = (prodRes.json() as { id: string }).id;

    const stockIn = await app.inject({
      method: "POST",
      url: "/api/v1/stock-in/",
      headers: auth.headers,
      payload: {
        supplierId: supId,
        paidAmount: 0,
        paymentMethod: "CREDIT_UDHARO",
        items: [{ productId: prodId, quantity: 10, unitCost: 100, batchNumber: "B-RET1", expiryDate: "2027-06-01" }],
      },
    });
    expect(stockIn.statusCode).toBe(201);

    const batchesRes = await app.inject({
      method: "GET",
      url: `/api/v1/products/${prodId}/batches/`,
      headers: auth.headers,
    });
    const batchId = (batchesRes.json() as { batches: Array<{ id: string }> }).batches[0]!.id;

    const retRes = await app.inject({
      method: "POST",
      url: "/api/v1/inventory/purchase-return/",
      headers: auth.headers,
      payload: {
        productId: prodId,
        supplierId: supId,
        batchId,
        quantity: 4,
        unitCost: 100,
        reason: "Near expiry manufacturer return",
      },
    });
    expect(retRes.statusCode).toBe(201);
    const body = retRes.json() as { totalStock: string; returnedQty: string; supplierPayableBalance: string };
    expect(body.totalStock).toBe("6.00");
    expect(body.returnedQty).toBe("4.00");
    expect(body.supplierPayableBalance).toBe("600.00");
  });

  it("saves compressed product data images safely and tracks expiry batches even without manual batch #", async () => {
    const auth = await registerFixture(app, "kirana-exp@test.np", "Patan Kirana", "GROCERY");
    const sampleTinyPng =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=";

    const createRes = await app.inject({
      method: "POST",
      url: "/api/v1/products/",
      headers: auth.headers,
      payload: {
        name: "Amul Taaza 1L",
        costPrice: 115,
        sellingPrice: 140,
        totalStock: 10,
        imageUrl: sampleTinyPng,
        initialExpiryDate: "2027-03-15",
      },
    });
    expect(createRes.statusCode).toBe(201);
    const created = createRes.json() as { id: string; imageUrl: string; nearestExpiryDate: string | null };
    expect(created.imageUrl).toBe(sampleTinyPng);
    expect(created.nearestExpiryDate).toBe("2027-03-15");

    const svgReject = await app.inject({
      method: "POST",
      url: "/api/v1/products/",
      headers: auth.headers,
      payload: {
        name: "Unsafe SVG",
        costPrice: 10,
        sellingPrice: 20,
        imageUrl: "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=",
      },
    });
    expect(svgReject.statusCode).toBe(400);

    const stockInRes = await app.inject({
      method: "POST",
      url: "/api/v1/stock-in/",
      headers: auth.headers,
      payload: {
        items: [{ productId: created.id, quantity: 5, unitCost: 116, expiryDate: "2027-01-10" }],
      },
    });
    expect(stockInRes.statusCode).toBe(201);

    const listRes = await app.inject({
      method: "GET",
      url: "/api/v1/products/",
      headers: auth.headers,
    });
    const listed = (listRes.json() as { items: Array<{ id: string; nearestExpiryDate: string | null }> }).items.find(
      (i) => i.id === created.id,
    );
    expect(listed?.nearestExpiryDate).toBe("2027-01-10");
  });
});
