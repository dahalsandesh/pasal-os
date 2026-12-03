/**
 * Product inventory, CSV import, batch listing, and movement history HTTP endpoints.
 */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { notFound } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import { authenticate } from "../../middleware/auth.js";
import {
  ALL_STORE_ROLES,
  INVENTORY_MANAGE_ROLES,
  LEDGER_VIEW_ROLES,
  requireStoreRole,
} from "../../middleware/tenant-rbac.js";
import { adjustProductStockAtomic } from "./inventory-adjust.service.js";
import { importProductsFromCsv } from "./inventory-csv.service.js";
import { seedStarterCatalogForStore } from "./inventory-starter.service.js";
import { returnStockToSupplierAtomic } from "./purchase-return.service.js";
import {
  createStoreProduct,
  listStoreProducts,
} from "./inventory.service.js";
import { updateStoreProduct } from "./inventory-update.service.js";

const SAFE_IMAGE_URL_RE = /^https?:\/\/.+/i;
const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/;

const imageUrlField = z
  .string()
  .max(45000)
  .refine(
    (v) => {
      const trimmed = v.trim();
      if (!trimmed) return true;
      if (trimmed.length <= 500 && SAFE_IMAGE_URL_RE.test(trimmed)) return true;
      return SAFE_DATA_IMAGE_RE.test(trimmed);
    },
    "Image must be an http(s) URL or compressed PNG/JPEG/WebP image",
  )
  .optional();

const ProductCreateSchema = z.object({
  barcode: z.string().max(128).nullable().optional(),
  sku: z.string().max(80).optional(),
  name: z.string().min(1).max(160),
  category: z.string().max(80).optional(),
  costPrice: z.union([z.number(), z.string()]).default(0),
  sellingPrice: z.union([z.number(), z.string()]),
  wholesalePrice: z.union([z.number(), z.string()]).nullable().optional(),
  mrp: z.union([z.number(), z.string()]).nullable().optional(),
  baseUnit: z.string().max(24).optional(),
  packSize: z.number().int().positive().optional(),
  variant: z.string().max(120).optional(),
  lowStockThreshold: z.union([z.number(), z.string()]).optional(),
  totalStock: z.union([z.number(), z.string()]).optional(),
  isMenuItem: z.boolean().optional(),
  rackLocation: z.string().max(80).optional(),
  genericComposition: z.string().max(160).optional(),
  manufacturer: z.string().max(120).optional(),
  imageUrl: imageUrlField,
  initialBatchNumber: z.string().max(80).nullable().optional().transform((v) => v ?? undefined),
  initialExpiryDate: z.string().nullable().optional().transform((v) => v ?? undefined),
});

const ListQuerySchema = z.object({
  filter: z
    .enum(["all", "low_stock", "expiring_soon", "expired", "menu_only", "missing_barcode"])
    .default("all"),
  q: z.string().optional(),
});

export async function inventoryRoutes(server: FastifyInstance): Promise<void> {
  server.get(
    "/products/",
    { preHandler: [authenticate, requireStoreRole(ALL_STORE_ROLES)] },
    async (request) => {
      const q = ListQuerySchema.parse(request.query);
      const { storeId, sector, role } = request.tenant!;
      const items = await listStoreProducts({ storeId, sector, role, filter: q.filter, query: q.q });
      return { items };
    },
  );

  server.post(
    "/products/",
    { preHandler: [authenticate, requireStoreRole(INVENTORY_MANAGE_ROLES)] },
    async (request, reply) => {
      const body = ProductCreateSchema.parse(request.body);
      const { storeId, userId, role } = request.tenant!;
      const product = await createStoreProduct({ storeId, userId, role, input: body });
      return reply.code(201).send(product);
    },
  );

  server.post(
    "/products/seed-starter/",
    { preHandler: [authenticate, requireStoreRole(INVENTORY_MANAGE_ROLES)] },
    async (request) => {
      const { storeId, sector, userId } = request.tenant!;
      return seedStarterCatalogForStore({ storeId, sector, userId });
    },
  );

  server.patch(
    "/products/:id/",
    { preHandler: [authenticate, requireStoreRole(INVENTORY_MANAGE_ROLES)] },
    async (request) => {
      const { id } = request.params as { id: string };
      const body = ProductCreateSchema.partial().parse(request.body);
      return updateStoreProduct({
        storeId: request.tenant!.storeId,
        productId: id,
        userId: request.tenant!.userId,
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
    { preHandler: [authenticate, requireStoreRole(INVENTORY_MANAGE_ROLES)] },
    async (request) => {
      const body = z.object({ csvText: z.string().min(1) }).parse(request.body);
      const count = await importProductsFromCsv(
        request.tenant!.storeId,
        body.csvText,
        request.tenant!.userId,
      );
      return { imported: count };
    },
  );

  server.get(
    "/products/:id/batches/",
    { preHandler: [authenticate, requireStoreRole(ALL_STORE_ROLES)] },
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
    { preHandler: [authenticate, requireStoreRole(INVENTORY_MANAGE_ROLES)] },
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

  server.post(
    "/inventory/purchase-return/",
    { preHandler: [authenticate, requireStoreRole(INVENTORY_MANAGE_ROLES)] },
    async (request, reply) => {
      const body = z
        .object({
          productId: z.string().min(1),
          supplierId: z.string().nullable().optional(),
          batchId: z.string().nullable().optional(),
          quantity: z.union([z.number(), z.string()]),
          unitCost: z.union([z.number(), z.string()]).optional(),
          reason: z.string().max(200).optional(),
        })
        .parse(request.body);

      const res = await returnStockToSupplierAtomic({
        storeId: request.tenant!.storeId,
        productId: body.productId,
        userId: request.tenant!.userId,
        supplierId: body.supplierId,
        batchId: body.batchId,
        quantity: body.quantity,
        unitCost: body.unitCost,
        reason: body.reason,
      });
      return reply.code(201).send(res);
    },
  );

  server.get(
    "/inventory/movements/",
    { preHandler: [authenticate, requireStoreRole([...INVENTORY_MANAGE_ROLES, ...LEDGER_VIEW_ROLES])] },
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
