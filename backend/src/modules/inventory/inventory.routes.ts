/**
 * Product inventory, CSV import, batch listing, and movement history HTTP endpoints.
 */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { notFound } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import { authenticate } from "../../middleware/auth.js";
import { requireStoreRole } from "../../middleware/tenant-rbac.js";
import { adjustProductStockAtomic } from "./inventory-adjust.service.js";
import { importProductsFromCsv } from "./inventory-csv.service.js";
import {
  createStoreProduct,
  listStoreProducts,
  updateStoreProduct,
} from "./inventory.service.js";

const ProductCreateSchema = z.object({
  barcode: z.string().max(128).nullable().optional(),
  sku: z.string().min(1).max(80),
  name: z.string().min(1).max(160),
  category: z.string().max(80).optional(),
  costPrice: z.union([z.number(), z.string()]).default(0),
  sellingPrice: z.union([z.number(), z.string()]),
  mrp: z.union([z.number(), z.string()]).nullable().optional(),
  baseUnit: z.string().max(24).optional(),
  packSize: z.number().int().positive().optional(),
  lowStockThreshold: z.union([z.number(), z.string()]).optional(),
  totalStock: z.union([z.number(), z.string()]).optional(),
  isMenuItem: z.boolean().optional(),
  rackLocation: z.string().max(80).optional(),
  genericComposition: z.string().max(160).optional(),
  manufacturer: z.string().max(120).optional(),
  imageUrl: z
    .string()
    .max(500)
    .refine((v) => !v.trim() || /^https?:\/\//i.test(v.trim()), "Image URL must start with http:// or https://")
    .optional(),
  initialBatchNumber: z.string().max(80).optional(),
  initialExpiryDate: z.string().optional(),
});

const ListQuerySchema = z.object({
  filter: z.enum(["all", "low_stock", "expiring_soon", "expired", "menu_only"]).default("all"),
  q: z.string().optional(),
});

export async function inventoryRoutes(server: FastifyInstance): Promise<void> {
  server.get(
    "/products/",
    { preHandler: [authenticate, requireStoreRole(["OWNER", "CASHIER", "INVENTORY"])] },
    async (request) => {
      const q = ListQuerySchema.parse(request.query);
      const { storeId, sector, role } = request.tenant!;
      const items = await listStoreProducts({ storeId, sector, role, filter: q.filter, query: q.q });
      return { items };
    },
  );

  server.post(
    "/products/",
    { preHandler: [authenticate, requireStoreRole(["OWNER", "INVENTORY"])] },
    async (request, reply) => {
      const body = ProductCreateSchema.parse(request.body);
      const { storeId, userId, role } = request.tenant!;
      const product = await createStoreProduct({ storeId, userId, role, input: body });
      return reply.code(201).send(product);
    },
  );

  server.patch(
    "/products/:id/",
    { preHandler: [authenticate, requireStoreRole(["OWNER", "INVENTORY"])] },
    async (request) => {
      const { id } = request.params as { id: string };
      const body = ProductCreateSchema.partial().parse(request.body);
      return updateStoreProduct({
        storeId: request.tenant!.storeId,
        productId: id,
        role: request.tenant!.role,
        data: body,
      });
    },
  );

  server.delete(
    "/products/:id/",
    { preHandler: [authenticate, requireStoreRole(["OWNER"])] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const existing = await prisma.product.findFirst({
        where: { id, storeId: request.tenant!.storeId },
      });
      if (!existing) throw notFound("Product not found in store");
      await prisma.product.delete({ where: { id: existing.id } });
      return reply.code(204).send();
    },
  );

  server.post(
    "/products/import-csv/",
    { preHandler: [authenticate, requireStoreRole(["OWNER", "INVENTORY"])] },
    async (request) => {
      const body = z.object({ csvText: z.string().min(1) }).parse(request.body);
      const count = await importProductsFromCsv(request.tenant!.storeId, body.csvText);
      return { imported: count };
    },
  );

  server.get(
    "/products/:id/batches/",
    { preHandler: [authenticate, requireStoreRole(["OWNER", "CASHIER", "INVENTORY"])] },
    async (request) => {
      const { id } = request.params as { id: string };
      const batches = await prisma.productBatch.findMany({
        where: { productId: id, storeId: request.tenant!.storeId },
        orderBy: { expiryDate: "asc" },
      });
      return { batches };
    },
  );

  server.post(
    "/products/:id/adjust-stock/",
    { preHandler: [authenticate, requireStoreRole(["OWNER", "INVENTORY"])] },
    async (request) => {
      const { id } = request.params as { id: string };
      const body = z
        .object({
          batchId: z.string().min(1).optional(),
          quantity: z.union([z.number(), z.string()]),
          reason: z.enum(["EXPIRED", "DAMAGED", "COLD_CHAIN", "AUDIT"]).default("DAMAGED"),
          notes: z.string().max(200).optional(),
        })
        .parse(request.body);

      return adjustProductStockAtomic({
        storeId: request.tenant!.storeId,
        productId: id,
        userId: request.tenant!.userId,
        batchId: body.batchId,
        quantity: body.quantity,
        reason: body.reason,
        notes: body.notes,
      });
    },
  );

  server.get(
    "/inventory/movements/",
    { preHandler: [authenticate, requireStoreRole(["OWNER", "INVENTORY"])] },
    async (request) => {
      const movements = await prisma.stockMovement.findMany({
        where: { storeId: request.tenant!.storeId },
        include: { product: { select: { name: true, sku: true } } },
        orderBy: { createdAt: "desc" },
        take: 100,
      });
      return { movements };
    },
  );
}
