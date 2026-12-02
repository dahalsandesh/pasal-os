/**
 * Expenses (Kharcha), Day-Close Cash Register Shift reconciliation,
 * and store dashboard profit/expiry/top-item analytics.
 */
import type { MemberRole, StoreSector } from "@prisma/client";
import { decimalAdd, decimalMul, decimalSub, toDecimal } from "../../lib/decimal.js";
import { badRequest, conflict, notFound } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";

export async function openCashShift(storeId: string, userId: string, openingCash: number | string) {
  const existingOpen = await prisma.cashRegisterShift.findFirst({
    where: { storeId, status: "OPEN" },
  });
  if (existingOpen) {
    throw conflict("An open cash register shift already exists");
  }
  const openVal = toDecimal(openingCash);
  if (openVal.lt(0)) throw badRequest("Opening cash cannot be negative");

  return prisma.cashRegisterShift.create({
    data: {
      storeId,
      openedById: userId,
      openingCash: openVal,
      status: "OPEN",
    },
  });
}

export async function computeShiftExpectedCash(storeId: string, shiftId: string) {
  const shift = await prisma.cashRegisterShift.findFirst({
    where: { id: shiftId, storeId },
  });
  if (!shift) throw notFound("Cash register shift not found");

  const windowEnd = shift.closedAt ?? new Date();
  const [sales, creditCollections, cashExpenses, supplierCashPays] = await Promise.all([
    prisma.sale.findMany({
      where: {
        storeId,
        status: "COMPLETED",
        createdAt: { gte: shift.openedAt, lte: windowEnd },
      },
      select: { cashAmount: true },
    }),
    prisma.creditPayment.findMany({
      where: {
        storeId,
        paymentMethod: "CASH",
        createdAt: { gte: shift.openedAt, lte: windowEnd },
      },
      select: { amount: true },
    }),
    prisma.expense.findMany({
      where: {
        storeId,
        paidFromDrawer: true,
        createdAt: { gte: shift.openedAt, lte: windowEnd },
      },
      select: { amount: true },
    }),
    prisma.supplierPayment.findMany({
      where: {
        storeId,
        paymentMethod: "CASH",
        createdAt: { gte: shift.openedAt, lte: windowEnd },
      },
      select: { amount: true },
    }),
  ]);

  const cashSales = sales.reduce((acc, s) => decimalAdd(acc, s.cashAmount), toDecimal(0));
  const cashInUdharo = creditCollections.reduce((acc, p) => decimalAdd(acc, p.amount), toDecimal(0));
  const cashOutExpenses = cashExpenses.reduce((acc, e) => decimalAdd(acc, e.amount), toDecimal(0));
  const cashOutSuppliers = supplierCashPays.reduce((acc, p) => decimalAdd(acc, p.amount), toDecimal(0));

  const expectedCash = decimalSub(
    decimalAdd(decimalAdd(shift.openingCash, cashSales), cashInUdharo),
    decimalAdd(cashOutExpenses, cashOutSuppliers),
  );

  return {
    shift,
    cashSales: cashSales.toFixed(2),
    cashUdharoCollected: cashInUdharo.toFixed(2),
    cashExpenses: cashOutExpenses.toFixed(2),
    cashSupplierPayments: cashOutSuppliers.toFixed(2),
    expectedCash,
  };
}

export async function closeCashShift(params: {
  storeId: string;
  shiftId: string;
  userId: string;
  actualCash: number | string;
  notes?: string;
}) {
  const actual = toDecimal(params.actualCash);
  if (actual.lt(0)) throw badRequest("Actual cash count cannot be negative");

  const summary = await computeShiftExpectedCash(params.storeId, params.shiftId);
  if (summary.shift.status !== "OPEN") {
    throw badRequest("Shift is already closed");
  }

  const discrepancy = decimalSub(actual, summary.expectedCash);
  const closed = await prisma.cashRegisterShift.update({
    where: { id: summary.shift.id },
    data: {
      status: "CLOSED",
      closedById: params.userId,
      closedAt: new Date(),
      expectedCash: summary.expectedCash,
      actualCash: actual,
      discrepancy,
      notes: params.notes?.trim() ?? summary.shift.notes,
    },
  });

  return {
    shift: closed,
    expectedCash: summary.expectedCash.toFixed(2),
    discrepancy: discrepancy.toFixed(2),
  };
}

export async function getDashboardMetrics(params: {
  storeId: string;
  sector: StoreSector;
  role: MemberRole;
}) {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [todaySales, products, todayExpenses, totalUdharo, totalPayable] = await Promise.all([
    prisma.sale.findMany({
      where: {
        storeId: params.storeId,
        status: "COMPLETED",
        createdAt: { gte: startOfDay },
      },
      include: { items: true },
    }),
    prisma.product.findMany({
      where: { storeId: params.storeId },
      select: { id: true, totalStock: true, lowStockThreshold: true },
    }),
    prisma.expense.findMany({
      where: { storeId: params.storeId, createdAt: { gte: startOfDay } },
      select: { amount: true },
    }),
    prisma.customer.aggregate({
      where: { storeId: params.storeId },
      _sum: { creditBalance: true },
    }),
    prisma.supplier.aggregate({
      where: { storeId: params.storeId },
      _sum: { payableBalance: true },
    }),
  ]);

  let todayRevenue = toDecimal(0);
  let todayCash = toDecimal(0);
  let todayDigital = toDecimal(0);
  let todayCredit = toDecimal(0);
  let todayCogs = toDecimal(0);
  const itemCounts = new Map<string, { name: string; qty: number; revenue: number }>();

  for (const sale of todaySales) {
    todayRevenue = decimalAdd(todayRevenue, sale.totalAmount);
    todayCash = decimalAdd(todayCash, sale.cashAmount);
    todayDigital = decimalAdd(todayDigital, sale.digitalAmount);
    todayCredit = decimalAdd(todayCredit, sale.creditAmount);

    for (const item of sale.items) {
      todayCogs = decimalAdd(todayCogs, decimalMul(item.quantity, item.unitCost));
      const cur = itemCounts.get(item.productId) ?? { name: item.productName, qty: 0, revenue: 0 };
      cur.qty += Number(item.quantity);
      cur.revenue += Number(item.lineTotal);
      itemCounts.set(item.productId, cur);
    }
  }

  const expensesSum = todayExpenses.reduce((acc, e) => decimalAdd(acc, e.amount), toDecimal(0));
  const grossProfit = decimalSub(todayRevenue, todayCogs);
  const netProfit = decimalSub(grossProfit, expensesSum);
  const lowStockCount = products.filter((p) => p.totalStock.lte(p.lowStockThreshold)).length;

  let expiringSoonCount = 0;
  let expiring90Count = 0;
  let expiredBatchCount = 0;
  const today = new Date();
  const plus30 = new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000);
  const plus90 = new Date(today.getTime() + 90 * 24 * 60 * 60 * 1000);
  const [c30, c90, cExpired] = await Promise.all([
    prisma.productBatch.count({
      where: { storeId: params.storeId, quantityRemaining: { gt: 0 }, expiryDate: { gte: today, lte: plus30 } },
    }),
    prisma.productBatch.count({
      where: { storeId: params.storeId, quantityRemaining: { gt: 0 }, expiryDate: { gte: today, lte: plus90 } },
    }),
    prisma.productBatch.count({
      where: { storeId: params.storeId, quantityRemaining: { gt: 0 }, expiryDate: { lt: today } },
    }),
  ]);
  expiringSoonCount = c30;
  expiring90Count = c90;
  expiredBatchCount = cExpired;

  const topItems = Array.from(itemCounts.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  return {
    todaySalesCount: todaySales.length,
    todayRevenue: todayRevenue.toFixed(2),
    todayCash: todayCash.toFixed(2),
    todayDigital: todayDigital.toFixed(2),
    todayCredit: todayCredit.toFixed(2),
    todayExpenses: expensesSum.toFixed(2),
    ...(params.role === "OWNER" || params.role === "MANAGER" || params.role === "ACCOUNTANT"
      ? {
          todayGrossProfit: grossProfit.toFixed(2),
          todayNetProfit: netProfit.toFixed(2),
        }
      : {}),
    lowStockCount,
    expiringSoonCount,
    expiring90Count,
    expiredBatchCount,
    totalCustomerUdharo: (totalUdharo._sum.creditBalance ?? toDecimal(0)).toFixed(2),
    totalSupplierPayable: (totalPayable._sum.payableBalance ?? toDecimal(0)).toFixed(2),
    topItems,
  };
}
