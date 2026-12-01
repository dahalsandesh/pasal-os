/**
 * Multi-tenant store resolution and Role-Based Access Control (OWNER / CASHIER / INVENTORY).
 * Guarantees every store-scoped query binds to a verified StoreMembership row.
 */
import type { MemberRole, StoreSector } from "@prisma/client";
import type { FastifyRequest } from "fastify";
import { forbidden, unauthorized } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";

export interface TenantContext {
  storeId: string;
  storeName: string;
  sector: StoreSector;
  role: MemberRole;
  userId: string;
}

declare module "fastify" {
  interface FastifyRequest {
    tenant?: TenantContext;
  }
}

export function requireStoreRole(allowedRoles: MemberRole[] = ["OWNER", "CASHIER", "INVENTORY"]) {
  return async (request: FastifyRequest): Promise<void> => {
    const user = request.authUser;
    if (!user) {
      throw unauthorized();
    }

    const headerStoreId = request.headers["x-store-id"];
    const query = request.query as { storeId?: string } | undefined;
    const requestedStoreId =
      typeof headerStoreId === "string" && headerStoreId.trim()
        ? headerStoreId.trim()
        : query?.storeId?.trim();

    const membership = requestedStoreId
      ? await prisma.storeMembership.findUnique({
          where: { storeId_userId: { storeId: requestedStoreId, userId: user.userId } },
          include: { store: true },
        })
      : await prisma.storeMembership.findFirst({
          where: { userId: user.userId },
          include: { store: true },
          orderBy: { createdAt: "asc" },
        });

    if (!membership) {
      throw forbidden("No active membership found for the requested store");
    }

    if (!allowedRoles.includes(membership.role)) {
      throw forbidden(`Role ${membership.role} cannot access this operation`);
    }

    request.tenant = {
      storeId: membership.storeId,
      storeName: membership.store.name,
      sector: membership.store.sector,
      role: membership.role,
      userId: user.userId,
    };
  };
}
