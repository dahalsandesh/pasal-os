/**
 * Authentication and store-onboarding service issuing SimpleJWT-style access/refresh
 * token pairs alongside the user's StoreMembership context.
 */
import type { MemberRole, StoreSector } from "@prisma/client";
import bcrypt from "bcryptjs";
import type { FastifyInstance } from "fastify";
import { getEnv, isConfiguredSuperadminEmail } from "../../config/env.js";
import { conflict, unauthorized } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";

export interface AuthTokenBundle {
  accessToken: string;
  refreshToken: string;
  user: { id: string; email: string; name: string; phone: string; isSuperadmin: boolean };
  stores: Array<{
    storeId: string;
    storeName: string;
    sector: StoreSector;
    role: MemberRole;
    currency: string;
    useBsDates: boolean;
    panNumber: string;
    vatEnabled: boolean;
    taxDisclaimer: string;
    qrMerchantCode: string;
    qrProviderLabel: string;
    bankName: string;
    bankAccountName: string;
    bankAccountNumber: string;
    qrAutoFillRemarks: boolean;
    simpleMode: boolean;
    enableWholesale: boolean;
    enableBatchExpiry: boolean;
    enableStaffRoles: boolean;
    receiptFooter: string;
  }>;
}

export async function registerOwnerWithStore(
  server: FastifyInstance,
  input: {
    email: string;
    password: string;
    name: string;
    phone?: string;
    storeName: string;
    sector: StoreSector;
    storePhone?: string;
    storeAddress?: string;
  },
): Promise<AuthTokenBundle> {
  const email = input.email.trim().toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw conflict("An account with this email already exists", "EMAIL_EXISTS");
  }

  const passwordHash = await bcrypt.hash(input.password, 10);

  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email,
        name: input.name.trim(),
        phone: input.phone?.trim() ?? "",
        passwordHash,
      },
    });

    const store = await tx.store.create({
      data: {
        name: input.storeName.trim(),
        sector: input.sector,
        phone: input.storePhone?.trim() ?? "",
        address: input.storeAddress?.trim() ?? "",
        simpleMode: true,
        enableBatchExpiry: input.sector === "PHARMACY",
        enableWholesale: input.sector === "CLOTHING" || input.sector === "STATIONERY",
        enableStaffRoles: false,
      },
    });

    await tx.storeMembership.create({
      data: {
        userId: user.id,
        storeId: store.id,
        role: "OWNER",
      },
    });

    return { user, store };
  });

  return issueTokenBundle(server, created.user.id);
}

export async function loginUser(
  server: FastifyInstance,
  emailRaw: string,
  password: string,
): Promise<AuthTokenBundle> {
  const email = emailRaw.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    throw unauthorized("Invalid email or password");
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    throw unauthorized("Invalid email or password");
  }

  return issueTokenBundle(server, user.id);
}

export async function refreshAccessToken(
  server: FastifyInstance,
  refreshToken: string,
): Promise<AuthTokenBundle> {
  try {
    const env = getEnv();
    const decoded = server.jwt.verify<{ userId: string; type?: string }>(refreshToken, {
      key: env.JWT_REFRESH_SECRET,
    } as never);
    if (decoded.type !== "refresh" || !decoded.userId) {
      throw unauthorized("Invalid refresh token");
    }
    return issueTokenBundle(server, decoded.userId);
  } catch {
    throw unauthorized("Expired or invalid refresh token");
  }
}

export async function issueTokenBundle(
  server: FastifyInstance,
  userId: string,
): Promise<AuthTokenBundle> {
  const env = getEnv();
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      memberships: {
        include: { store: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!user) {
    throw unauthorized("Account no longer exists");
  }

  const accessToken = server.jwt.sign(
    { userId: user.id, email: user.email, name: user.name, type: "access" },
    { expiresIn: env.JWT_ACCESS_EXPIRES_IN },
  );

  const refreshToken = server.jwt.sign(
    { userId: user.id, type: "refresh" },
    { key: env.JWT_REFRESH_SECRET, expiresIn: env.JWT_REFRESH_EXPIRES_IN } as never,
  );

  return {
    accessToken,
    refreshToken,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phone,
      isSuperadmin: user.isSuperadmin || isConfiguredSuperadminEmail(user.email),
    },
    stores: user.memberships.map((m) => ({
      storeId: m.storeId,
      storeName: m.store.name,
      sector: m.store.sector,
      role: m.role,
      currency: m.store.currency,
      useBsDates: m.store.useBsDates,
      panNumber: m.store.panNumber,
      vatEnabled: m.store.vatEnabled,
      taxDisclaimer: m.store.taxDisclaimer,
      qrMerchantCode: m.store.qrMerchantCode,
      qrProviderLabel: m.store.qrProviderLabel,
      bankName: m.store.bankName,
      bankAccountName: m.store.bankAccountName,
      bankAccountNumber: m.store.bankAccountNumber,
      qrAutoFillRemarks: m.store.qrAutoFillRemarks,
      simpleMode: m.store.simpleMode,
      enableWholesale: m.store.enableWholesale,
      enableBatchExpiry: m.store.enableBatchExpiry,
      enableStaffRoles: m.store.enableStaffRoles,
      receiptFooter: m.store.receiptFooter,
    })),
  };
}
