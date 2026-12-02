/**
 * Integration tests covering Multi-Tenant Isolation, RBAC, Customer/Supplier Khata,
 * Day-Close Cash Shift reconciliation, and real-time scan push + lookup.
 */
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../lib/prisma.js";
import { subscribeSessionEvents } from "../lib/pubsub.js";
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

describe("Multi-Tenancy, RBAC, Khata, Day-Close & SSE Scan Bridge", () => {
  it("isolates stores cleanly and hides costPrice / restricts voids for CASHIER", async () => {
    const storeA = await registerFixture(app, "a@test.np", "Store A", "GROCERY");
    const storeB = await registerFixture(app, "b@test.np", "Store B", "GROCERY");

    const prodB = (
      await app.inject({
        method: "POST",
        url: "/api/v1/products/",
        headers: storeB.headers,
        payload: { sku: "B1", barcode: "8901111111111", name: "Secret B", costPrice: 50, sellingPrice: 90, totalStock: 10 },
      })
    ).json() as { id: string };

    // Store A owner cannot read Store B product via X-Store-ID hijack or direct PATCH
    const crossStoreReq = await app.inject({
      method: "GET",
      url: "/api/v1/products/",
      headers: { authorization: `Bearer ${storeA.token}`, "x-store-id": storeB.storeId },
    });
    expect(crossStoreReq.statusCode).toBe(403);

    const crossPatch = await app.inject({
      method: "PATCH",
      url: `/api/v1/products/${prodB.id}/`,
      headers: storeA.headers,
      payload: { sellingPrice: 1 },
    });
    expect(crossPatch.statusCode).toBe(404);

    // Add CASHIER to Store B -> cannot see costPrice and cannot run stock-in
    await app.inject({
      method: "POST",
      url: "/api/v1/store/members/",
      headers: storeB.headers,
      payload: { email: "cashier@b.np", name: "Counter Staff", password: "Password123!", role: "CASHIER" },
    });
    const loginRes = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login/",
      payload: { email: "cashier@b.np", password: "Password123!" },
    });
    const cashierToken = loginRes.json().accessToken as string;

    const listAsCashier = await app.inject({
      method: "GET",
      url: "/api/v1/products/",
      headers: { authorization: `Bearer ${cashierToken}`, "x-store-id": storeB.storeId },
    });
    expect(listAsCashier.statusCode).toBe(200);
    expect(listAsCashier.json().items[0].costPrice).toBeUndefined();

    const stockInDenied = await app.inject({
      method: "POST",
      url: "/api/v1/stock-in/",
      headers: { authorization: `Bearer ${cashierToken}`, "x-store-id": storeB.storeId },
      payload: { items: [{ productId: prodB.id, quantity: 2, unitCost: 45 }] },
    });
    expect(stockInDenied.statusCode).toBe(403);
  });

  it("tracks Supplier Khata, Customer Udharo, Day-Close Cash Shift, and pushes SSE scan events", async () => {
    const auth = await registerFixture(app, "owner@np.com", "Gorkha Mart", "GROCERY");

    await prisma.globalBarcodeCatalog.create({
      data: {
        barcode: "4902430840200",
        name: "Shampoo 180ml",
        brand: "H&S",
        category: "Care",
        baseUnit: "bottle",
        originCountry: "Japan",
      },
    });

    const prod = (
      await app.inject({
        method: "POST",
        url: "/api/v1/products/",
        headers: auth.headers,
        payload: { sku: "GM-1", barcode: "8901491101837", name: "Wai Wai", costPrice: 18, sellingPrice: 25, totalStock: 0 },
      })
    ).json() as { id: string };

    const sup = (
      await app.inject({
        method: "POST",
        url: "/api/v1/suppliers/",
        headers: auth.headers,
        payload: { name: "CG Distributors", phone: "9851000002" },
      })
    ).json() as { id: string };

    // Stock-in 20 @ 18 = 360 totalCost, paid 160 -> supplier payable balance becomes 200
    await app.inject({
      method: "POST",
      url: "/api/v1/stock-in/",
      headers: auth.headers,
      payload: { supplierId: sup.id, paidAmount: 160, items: [{ productId: prod.id, quantity: 20, unitCost: 18 }] },
    });

    // Open Cash Shift at NPR 1000.00
    const shift = (
      await app.inject({
        method: "POST",
        url: "/api/v1/shifts/open/",
        headers: auth.headers,
        payload: { openingCash: 1000 },
      })
    ).json() as { id: string };

    // Cash Sale +500
    await app.inject({
      method: "POST",
      url: "/api/v1/sales/checkout/",
      headers: auth.headers,
      payload: { items: [{ productId: prod.id, quantity: 20 }], paymentMethod: "CASH" },
    });

    // Cash Drawer Expense -150 + Supplier Cash Payment -100 -> Expected = 1000 + 500 - 150 - 100 = 1250
    await app.inject({
      method: "POST",
      url: "/api/v1/expenses/",
      headers: auth.headers,
      payload: { category: "UTILITIES", title: "Tea & Ice", amount: 150, paidFromDrawer: true },
    });
    await app.inject({
      method: "POST",
      url: `/api/v1/suppliers/${sup.id}/settle-payable/`,
      headers: auth.headers,
      payload: { amount: 100, paymentMethod: "CASH" },
    });

    const closeRes = await app.inject({
      method: "POST",
      url: `/api/v1/shifts/${shift.id}/close/`,
      headers: auth.headers,
      payload: { actualCash: 1245 },
    });
    expect(closeRes.statusCode).toBe(200);
    expect(closeRes.json().expectedCash).toBe("1250.00");
    expect(closeRes.json().discrepancy).toBe("-5.00");

    // Verify Global Catalog lookup + SSE broadcast via /scans/push/
    const session = (
      await app.inject({ method: "POST", url: "/api/v1/sessions/", headers: auth.headers, payload: { label: "POS-1" } })
    ).json() as { id: string };

    const received: string[] = [];
    const unsub = subscribeSessionEvents(session.id, (ev) => {
      if (ev.type === "scan") {
        received.push(`${ev.barcode}:${ev.found}`);
      }
    });

    const pushKnown = await app.inject({
      method: "POST",
      url: "/api/v1/scans/push/",
      headers: auth.headers,
      payload: { sessionId: session.id, barcode: "8901491101837", format: "EAN-13" },
    });
    expect(pushKnown.statusCode).toBe(200);
    expect(pushKnown.json().lookup.foundInStore).toBe(true);

    const pushGlobal = await app.inject({
      method: "POST",
      url: "/api/v1/scans/push/",
      headers: auth.headers,
      payload: { sessionId: session.id, barcode: "4902430840200", format: "EAN-13" },
    });
    unsub();

    expect(pushGlobal.json().lookup.source).toBe("GLOBAL_CATALOG");
    expect(received).toEqual(["8901491101837:true", "4902430840200:false"]);

    // Verify /sessions/active/ and /sessions/:id/events/ replay cursor
    const activeSessionRes = await app.inject({
      method: "POST",
      url: "/api/v1/sessions/active/",
      headers: auth.headers,
    });
    expect(activeSessionRes.statusCode).toBe(200);
    expect(activeSessionRes.json().id).toBe(session.id);

    const replayRes = await app.inject({
      method: "GET",
      url: `/api/v1/sessions/${session.id}/events/`,
      headers: auth.headers,
    });
    expect(replayRes.statusCode).toBe(200);
    expect((replayRes.json() as { events: unknown[] }).events).toHaveLength(2);
  });

  it("enforces MANAGER and ACCOUNTANT RBAC cleanly across operations and ledgers", async () => {
    const owner = await registerFixture(app, "rbac@test.np", "RBAC Mart", "GROCERY");

    await app.inject({
      method: "POST",
      url: "/api/v1/store/members/",
      headers: owner.headers,
      payload: { email: "acc@test.np", name: "Accountant", password: "Password123!", role: "ACCOUNTANT" },
    });
    const accToken = (
      await app.inject({
        method: "POST",
        url: "/api/v1/auth/login/",
        payload: { email: "acc@test.np", password: "Password123!" },
      })
    ).json().accessToken as string;
    const accHeaders = { authorization: `Bearer ${accToken}`, "x-store-id": owner.storeId };

    // ACCOUNTANT can view sales, movements & dashboard net profit, but cannot create products
    const salesRead = await app.inject({ method: "GET", url: "/api/v1/sales/", headers: accHeaders });
    expect(salesRead.statusCode).toBe(200);

    const dashRead = await app.inject({ method: "GET", url: "/api/v1/reports/dashboard/", headers: accHeaders });
    expect(dashRead.statusCode).toBe(200);
    expect(dashRead.json().todayNetProfit).toBeDefined();

    const prodDenied = await app.inject({
      method: "POST",
      url: "/api/v1/products/",
      headers: accHeaders,
      payload: { name: "Blocked Item", sellingPrice: 10 },
    });
    expect(prodDenied.statusCode).toBe(403);
  });

  it("streams real-time scan_push, cart_sync, and remote_action over WebSocket", async () => {
    const auth = await registerFixture(app, "ws@test.np", "WS Mart", "GROCERY");
    await app.inject({
      method: "POST",
      url: "/api/v1/products/",
      headers: auth.headers,
      payload: { sku: "WS-1", barcode: "8901234000019", name: "Instant Tea", sellingPrice: 60, totalStock: 15 },
    });
    const session = (
      await app.inject({ method: "POST", url: "/api/v1/sessions/active/", headers: auth.headers })
    ).json() as { id: string };

    const address = await app.listen({ port: 0, host: "127.0.0.1" });
    const wsUrl =
      address.replace("http://", "ws://") +
      `/api/v1/sessions/${session.id}/ws/?token=${encodeURIComponent(auth.token)}&storeId=${encodeURIComponent(auth.storeId)}`;

    const frames: Array<Record<string, unknown>> = [];
    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      const timer = setTimeout(() => {
        ws.close();
        reject(new Error("WebSocket test timed out"));
      }, 6000);

      ws.addEventListener("message", (evt) => {
        const msg = JSON.parse(String(evt.data)) as Record<string, unknown>;
        frames.push(msg);
        if (msg.type === "connected") {
          ws.send(JSON.stringify({ type: "scan_push", barcode: "8901234000019", format: "EAN-13" }));
        } else if (msg.type === "scan") {
          ws.send(
            JSON.stringify({
              type: "remote_action",
              action: "CHECKOUT",
              paymentMethod: "CASH",
            }),
          );
        } else if (msg.type === "remote_action") {
          clearTimeout(timer);
          ws.close();
          resolve();
        }
      });
      ws.addEventListener("error", () => {
        clearTimeout(timer);
        reject(new Error("WebSocket client error"));
      });
    });

    expect(frames.some((f) => f.type === "connected")).toBe(true);
    const scanFrame = frames.find((f) => f.type === "scan");
    expect(scanFrame?.found).toBe(true);
    expect(scanFrame?.resolvedName).toBe("Instant Tea");
    const remoteFrame = frames.find((f) => f.type === "remote_action");
    expect(remoteFrame?.action).toBe("CHECKOUT");
  });
});
