/**
 * Customer Udharo and Supplier Sahuji Khata HTTP endpoints.
 */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { toDecimal } from "../../lib/decimal.js";
import { notFound } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import { authenticate } from "../../middleware/auth.js";
import {
  AUDIT_FINANCE_ROLES,
  INVENTORY_MANAGE_ROLES,
  LEDGER_VIEW_ROLES,
  OPS_ADMIN_ROLES,
  SALES_CASHIER_ROLES,
  requireStoreRole,
} from "../../middleware/tenant-rbac.js";
import {
  buildWhatsappReminderLink,
  settleCustomerUdharo,
  settleSupplierPayable,
} from "./khata.service.js";

const CreatePartySchema = z.object({
  name: z.string().min(1).max(120),
  phone: z.string().max(30).optional(),
  address: z.string().max(200).optional(),
  creditLimit: z.union([z.number(), z.string()]).nullable().optional(),
  dueDate: z.string().nullable().optional(),
});

const SettleSchema = z.object({
  amount: z.union([z.number(), z.string()]),
  paymentMethod: z.enum(["CASH", "QR_DIGITAL"]).default("CASH"),
  notes: z.string().max(200).optional(),
});

export async function khataRoutes(server: FastifyInstance): Promise<void> {
  server.get(
    "/customers/",
    { preHandler: [authenticate, requireStoreRole(AUDIT_FINANCE_ROLES)] },
    async (request) => {
      const { storeId, storeName } = request.tenant!;
      const customers = await prisma.customer.findMany({
        where: { storeId },
        orderBy: [{ creditBalance: "desc" }, { name: "asc" }],
      });

      return {
        customers: customers.map((c) => ({
          ...c,
          creditBalance: c.creditBalance.toFixed(2),
          creditLimit: c.creditLimit?.toFixed(2) ?? null,
          whatsappReminderUrl: buildWhatsappReminderLink({
            phone: c.phone,
            customerName: c.name,
            storeName,
            balanceNpr: c.creditBalance.toFixed(2),
          }),
        })),
      };
    },
  );

  server.post(
    "/customers/",
    { preHandler: [authenticate, requireStoreRole(SALES_CASHIER_ROLES)] },
    async (request, reply) => {
      const body = CreatePartySchema.parse(request.body);
      const customer = await prisma.customer.create({
        data: {
          storeId: request.tenant!.storeId,
          name: body.name.trim(),
          phone: body.phone?.trim() ?? "",
          creditLimit: body.creditLimit != null ? toDecimal(body.creditLimit) : null,
          dueDate: body.dueDate ? new Date(body.dueDate) : null,
        },
      });
      return reply.code(201).send(customer);
    },
  );

  server.post(
    "/customers/:id/settle-udharo/",
    { preHandler: [authenticate, requireStoreRole(SALES_CASHIER_ROLES)] },
    async (request) => {
      const { id } = request.params as { id: string };
      const body = SettleSchema.parse(request.body);
      return settleCustomerUdharo({
        storeId: request.tenant!.storeId,
        customerId: id,
        amount: body.amount,
        paymentMethod: body.paymentMethod,
        notes: body.notes,
        actorId: request.tenant!.userId,
      });
    },
  );

  server.get(
    "/suppliers/",
    { preHandler: [authenticate, requireStoreRole([...INVENTORY_MANAGE_ROLES, ...LEDGER_VIEW_ROLES])] },
    async (request) => {
      const suppliers = await prisma.supplier.findMany({
        where: { storeId: request.tenant!.storeId },
        orderBy: [{ payableBalance: "desc" }, { name: "asc" }],
      });
      return {
        suppliers: suppliers.map((s) => ({
          ...s,
          payableBalance: s.payableBalance.toFixed(2),
        })),
      };
    },
  );

  server.post(
    "/suppliers/",
    { preHandler: [authenticate, requireStoreRole(INVENTORY_MANAGE_ROLES)] },
    async (request, reply) => {
      const body = CreatePartySchema.parse(request.body);
      const supplier = await prisma.supplier.create({
        data: {
          storeId: request.tenant!.storeId,
          name: body.name.trim(),
          phone: body.phone?.trim() ?? "",
          address: body.address?.trim() ?? "",
        },
      });
      return reply.code(201).send(supplier);
    },
  );

  server.post(
    "/suppliers/:id/settle-payable/",
    { preHandler: [authenticate, requireStoreRole(OPS_ADMIN_ROLES)] },
    async (request) => {
      const { id } = request.params as { id: string };
      const body = SettleSchema.parse(request.body);
      return settleSupplierPayable({
        storeId: request.tenant!.storeId,
        supplierId: id,
        amount: body.amount,
        paymentMethod: body.paymentMethod,
        notes: body.notes,
        actorId: request.tenant!.userId,
      });
    },
  );

  server.get(
    "/customers/:id/history/",
    { preHandler: [authenticate, requireStoreRole(AUDIT_FINANCE_ROLES)] },
    async (request) => {
      const { id } = request.params as { id: string };
      const customer = await prisma.customer.findFirst({
        where: { id, storeId: request.tenant!.storeId },
      });
      if (!customer) throw notFound("Customer not found");
      const [sales, payments] = await Promise.all([
        prisma.sale.findMany({
          where: { storeId: request.tenant!.storeId, customerId: id },
          orderBy: { createdAt: "desc" },
          take: 25,
        }),
        prisma.creditPayment.findMany({
          where: { storeId: request.tenant!.storeId, customerId: id },
          orderBy: { createdAt: "desc" },
          take: 25,
        }),
      ]);
      return { customer, sales, payments };
    },
  );
}
