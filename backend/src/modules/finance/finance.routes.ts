/**
 * Finance routes: Expenses (Kharcha), Day-Close Cash Shifts, and Dashboard Analytics.
 */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { toDecimal } from "../../lib/decimal.js";
import { prisma } from "../../lib/prisma.js";
import { authenticate } from "../../middleware/auth.js";
import {
  ALL_STORE_ROLES,
  AUDIT_FINANCE_ROLES,
  SALES_CASHIER_ROLES,
  requireStoreRole,
} from "../../middleware/tenant-rbac.js";
import {
  closeCashShift,
  computeShiftExpectedCash,
  getDashboardMetrics,
  openCashShift,
} from "./finance.service.js";

const ExpenseSchema = z.object({
  category: z.enum(["RENT", "UTILITIES", "STAFF", "SUPPLIES", "OTHER"]).default("OTHER"),
  title: z.string().min(1).max(160),
  amount: z.union([z.number(), z.string()]),
  paidFromDrawer: z.boolean().default(true),
});

export async function financeRoutes(server: FastifyInstance): Promise<void> {
  server.get(
    "/reports/dashboard/",
    { preHandler: [authenticate, requireStoreRole(ALL_STORE_ROLES)] },
    async (request) => {
      const { storeId, sector, role } = request.tenant!;
      return getDashboardMetrics({ storeId, sector, role });
    },
  );

  server.get(
    "/expenses/",
    { preHandler: [authenticate, requireStoreRole(AUDIT_FINANCE_ROLES)] },
    async (request) => {
      const expenses = await prisma.expense.findMany({
        where: { storeId: request.tenant!.storeId },
        orderBy: { createdAt: "desc" },
        take: 50,
      });
      return { expenses };
    },
  );

  server.post(
    "/expenses/",
    { preHandler: [authenticate, requireStoreRole(SALES_CASHIER_ROLES)] },
    async (request, reply) => {
      const body = ExpenseSchema.parse(request.body);
      const expense = await prisma.expense.create({
        data: {
          storeId: request.tenant!.storeId,
          category: body.category,
          title: body.title.trim(),
          amount: toDecimal(body.amount),
          paidFromDrawer: body.paidFromDrawer,
          recordedById: request.tenant!.userId,
        },
      });
      return reply.code(201).send(expense);
    },
  );

  server.get(
    "/shifts/current/",
    { preHandler: [authenticate, requireStoreRole(AUDIT_FINANCE_ROLES)] },
    async (request) => {
      const active = await prisma.cashRegisterShift.findFirst({
        where: { storeId: request.tenant!.storeId, status: "OPEN" },
      });
      if (!active) {
        const recent = await prisma.cashRegisterShift.findMany({
          where: { storeId: request.tenant!.storeId },
          orderBy: { openedAt: "desc" },
          take: 10,
        });
        return { activeShift: null, recentShifts: recent };
      }
      const summary = await computeShiftExpectedCash(request.tenant!.storeId, active.id);
      return {
        activeShift: {
          ...summary.shift,
          openingCash: summary.shift.openingCash.toFixed(2),
          expectedCash: summary.expectedCash.toFixed(2),
          cashSales: summary.cashSales,
          cashUdharoCollected: summary.cashUdharoCollected,
          cashExpenses: summary.cashExpenses,
          cashSupplierPayments: summary.cashSupplierPayments,
        },
        recentShifts: [],
      };
    },
  );

  server.post(
    "/shifts/open/",
    { preHandler: [authenticate, requireStoreRole(SALES_CASHIER_ROLES)] },
    async (request, reply) => {
      const body = z.object({ openingCash: z.union([z.number(), z.string()]) }).parse(request.body);
      const shift = await openCashShift(
        request.tenant!.storeId,
        request.tenant!.userId,
        body.openingCash,
      );
      return reply.code(201).send(shift);
    },
  );

  server.post(
    "/shifts/:id/close/",
    { preHandler: [authenticate, requireStoreRole(SALES_CASHIER_ROLES)] },
    async (request) => {
      const { id } = request.params as { id: string };
      const body = z
        .object({
          actualCash: z.union([z.number(), z.string()]),
          notes: z.string().max(240).optional(),
        })
        .parse(request.body);
      return closeCashShift({
        storeId: request.tenant!.storeId,
        shiftId: id,
        userId: request.tenant!.userId,
        actualCash: body.actualCash,
        notes: body.notes,
      });
    },
  );
}
