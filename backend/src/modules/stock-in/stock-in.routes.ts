/**
 * Purchase / Stock-In HTTP endpoints guarded by OWNER or INVENTORY role.
 */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { authenticate } from "../../middleware/auth.js";
import { INVENTORY_MANAGE_ROLES, LEDGER_VIEW_ROLES, requireStoreRole } from "../../middleware/tenant-rbac.js";
import { recordStockIn } from "./stock-in.service.js";

const StockInSchema = z.object({
  supplierId: z.string().nullable().optional(),
  referenceNo: z.string().max(80).nullable().optional().transform((v) => v ?? undefined),
  paidAmount: z.union([z.number(), z.string()]).nullable().optional().transform((v) => v ?? undefined),
  paymentMethod: z.enum(["CASH", "QR_DIGITAL", "CREDIT_UDHARO", "SPLIT"]).optional(),
  notes: z.string().max(250).nullable().optional().transform((v) => v ?? undefined),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.union([z.number(), z.string()]),
        unitCost: z.union([z.number(), z.string()]),
        batchNumber: z.string().max(80).nullable().optional().transform((v) => v ?? undefined),
        expiryDate: z.string().nullable().optional().transform((v) => v ?? undefined),
      }),
    )
    .min(1),
});

export async function stockInRoutes(server: FastifyInstance): Promise<void> {
  server.post(
    "/stock-in/",
    { preHandler: [authenticate, requireStoreRole(INVENTORY_MANAGE_ROLES)] },
    async (request, reply) => {
      const body = StockInSchema.parse(request.body);
      const stockIn = await recordStockIn({
        storeId: request.tenant!.storeId,
        userId: request.tenant!.userId,
        ...body,
      });
      return reply.code(201).send(stockIn);
    },
  );

  server.get(
    "/stock-in/",
    { preHandler: [authenticate, requireStoreRole([...INVENTORY_MANAGE_ROLES, ...LEDGER_VIEW_ROLES])] },
    async (request) => {
      const records = await prisma.stockIn.findMany({
        where: { storeId: request.tenant!.storeId },
        include: { supplier: { select: { name: true } }, items: true },
        orderBy: { createdAt: "desc" },
        take: 50,
      });
      return { items: records };
    },
  );
}
