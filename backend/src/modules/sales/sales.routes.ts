/**
 * Sales checkout, Cafe tabs, and atomic Void HTTP routes under /api/v1/sales/.
 */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { authenticate } from "../../middleware/auth.js";
import {
  AUDIT_FINANCE_ROLES,
  OPS_ADMIN_ROLES,
  SALES_CASHIER_ROLES,
  requireStoreRole,
} from "../../middleware/tenant-rbac.js";
import { completeCheckout } from "./sales.service.js";
import { returnSaleItems } from "./return.service.js";
import { closeCafeTab, openOrAppendCafeTab } from "./tabs.service.js";
import { voidCompletedSale } from "./void.service.js";

const CheckoutSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.union([z.number(), z.string()]),
      }),
    )
    .min(1),
  paymentMethod: z.enum(["CASH", "QR_DIGITAL", "CREDIT_UDHARO", "SPLIT"]).default("CASH"),
  cashAmount: z.union([z.number(), z.string()]).optional(),
  digitalAmount: z.union([z.number(), z.string()]).optional(),
  creditAmount: z.union([z.number(), z.string()]).optional(),
  discount: z.union([z.number(), z.string()]).optional(),
  customerId: z.string().nullable().optional(),
  priceTier: z.enum(["RETAIL", "WHOLESALE"]).default("RETAIL"),
  source: z.enum(["WEB_POS", "PASALOS_MOBILE", "CAFE_TAB"]).optional(),
  notes: z.string().max(240).optional(),
});

const OpenTabSchema = z.object({
  tabId: z.string().optional(),
  tableLabel: z.string().min(1).max(40),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.union([z.number(), z.string()]),
      }),
    )
    .min(1),
});

const CloseTabSchema = z.object({
  paymentMethod: z.enum(["CASH", "QR_DIGITAL", "CREDIT_UDHARO", "SPLIT"]).default("CASH"),
  cashAmount: z.union([z.number(), z.string()]).optional(),
  digitalAmount: z.union([z.number(), z.string()]).optional(),
  creditAmount: z.union([z.number(), z.string()]).optional(),
  discount: z.union([z.number(), z.string()]).optional(),
  customerId: z.string().nullable().optional(),
});

export async function salesRoutes(server: FastifyInstance): Promise<void> {
  server.get(
    "/sales/",
    { preHandler: [authenticate, requireStoreRole(AUDIT_FINANCE_ROLES)] },
    async (request) => {
      const sales = await prisma.sale.findMany({
        where: { storeId: request.tenant!.storeId },
        include: { items: true, customer: { select: { id: true, name: true } } },
        orderBy: { createdAt: "desc" },
        take: 100,
      });
      return { sales };
    },
  );

  server.post(
    "/sales/checkout/",
    { preHandler: [authenticate, requireStoreRole(SALES_CASHIER_ROLES)] },
    async (request, reply) => {
      const body = CheckoutSchema.parse(request.body);
      const { storeId, sector, userId } = request.tenant!;
      const sale = await completeCheckout({
        storeId,
        sector,
        cashierId: userId,
        items: body.items,
        payment: body,
        priceTier: body.priceTier,
      });
      return reply.code(201).send(sale);
    },
  );

  server.get(
    "/sales/tabs/",
    { preHandler: [authenticate, requireStoreRole(SALES_CASHIER_ROLES)] },
    async (request) => {
      const tabs = await prisma.sale.findMany({
        where: { storeId: request.tenant!.storeId, status: "OPEN_TAB" },
        include: { items: true },
        orderBy: { createdAt: "asc" },
      });
      return { tabs };
    },
  );

  server.post(
    "/sales/tabs/",
    { preHandler: [authenticate, requireStoreRole(SALES_CASHIER_ROLES)] },
    async (request, reply) => {
      const body = OpenTabSchema.parse(request.body);
      const tab = await openOrAppendCafeTab({
        storeId: request.tenant!.storeId,
        cashierId: request.tenant!.userId,
        tableLabel: body.tableLabel,
        items: body.items,
        tabId: body.tabId,
      });
      return reply.code(201).send(tab);
    },
  );

  server.post(
    "/sales/tabs/:id/close/",
    { preHandler: [authenticate, requireStoreRole(SALES_CASHIER_ROLES)] },
    async (request) => {
      const { id } = request.params as { id: string };
      const body = CloseTabSchema.parse(request.body);
      const { storeId, sector, userId } = request.tenant!;
      return closeCafeTab({ storeId, sector, cashierId: userId, tabId: id, payment: body });
    },
  );

  server.post(
    "/sales/:id/void/",
    { preHandler: [authenticate, requireStoreRole(OPS_ADMIN_ROLES)] },
    async (request) => {
      const { id } = request.params as { id: string };
      const body = z.object({ reason: z.string().max(200).optional() }).parse(request.body ?? {});
      return voidCompletedSale({
        storeId: request.tenant!.storeId,
        saleId: id,
        actorId: request.tenant!.userId,
        reason: body.reason,
      });
    },
  );

  server.post(
    "/sales/:id/return-items/",
    { preHandler: [authenticate, requireStoreRole(OPS_ADMIN_ROLES)] },
    async (request) => {
      const { id } = request.params as { id: string };
      const body = z
        .object({
          items: z
            .array(
              z.object({
                saleItemId: z.string().min(1),
                quantity: z.union([z.number(), z.string()]),
              }),
            )
            .min(1),
          reason: z.string().max(200).optional(),
        })
        .parse(request.body);

      return returnSaleItems({
        storeId: request.tenant!.storeId,
        saleId: id,
        actorId: request.tenant!.userId,
        items: body.items,
        reason: body.reason,
      });
    },
  );
}
