/**
 * Shared test utilities booting Fastify in memory against the PostgreSQL test DB.
 */
import type { StoreSector } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../app.js";
import { prisma } from "../lib/prisma.js";

export async function resetDatabase(): Promise<void> {
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE
      "ScanEvent", "ScanSession", "CashRegisterShift", "Expense",
      "CreditPayment", "StockMovement", "SaleItemBatchAllocation",
      "SaleItem", "Sale", "Customer", "SupplierPayment", "StockInItem",
      "StockIn", "ProductBatch", "Product", "Supplier",
      "GlobalBarcodeCatalog", "StoreMembership", "Store", "User"
    CASCADE
  `);
}

export async function createTestApp(): Promise<FastifyInstance> {
  const app = await buildApp();
  await app.ready();
  return app;
}

export async function registerFixture(
  app: FastifyInstance,
  email: string,
  storeName: string,
  sector: StoreSector,
) {
  const res = await app.inject({
    method: "POST",
    url: "/api/v1/auth/register/",
    payload: {
      email,
      password: "Password123!",
      name: "Owner Test",
      storeName,
      sector,
    },
  });
  if (res.statusCode !== 201) {
    throw new Error(`Register fixture failed: ${res.statusCode} ${res.body}`);
  }
  const body = res.json() as {
    accessToken: string;
    stores: Array<{ storeId: string }>;
  };
  return {
    token: body.accessToken,
    storeId: body.stores[0]!.storeId,
    headers: {
      authorization: `Bearer ${body.accessToken}`,
      "x-store-id": body.stores[0]!.storeId,
    },
  };
}
