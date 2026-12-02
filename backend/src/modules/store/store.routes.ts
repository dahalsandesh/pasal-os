/**
 * Store settings, dynamic payment QR configuration, storage capability status,
 * and staff membership management routes guarded by OWNER RBAC.
 */
import bcrypt from "bcryptjs";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { getEnv } from "../../config/env.js";
import { conflict, notFound } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import { authenticate } from "../../middleware/auth.js";
import { ALL_STORE_ROLES, requireStoreRole } from "../../middleware/tenant-rbac.js";

const UpdateStoreSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  sector: z.enum(["PHARMACY", "GROCERY", "LIQUOR", "CAFE", "CLOTHING", "STATIONERY", "GENERAL"]).optional(),
  phone: z.string().max(30).optional(),
  address: z.string().max(200).optional(),
  useBsDates: z.boolean().optional(),
  panNumber: z.string().max(30).optional(),
  vatEnabled: z.boolean().optional(),
  taxDisclaimer: z.string().min(1).max(240).optional(),
  qrMerchantCode: z.string().max(500).optional(),
  qrProviderLabel: z.string().min(1).max(60).optional(),
  bankName: z.string().max(80).optional(),
  bankAccountName: z.string().max(120).optional(),
  bankAccountNumber: z.string().max(80).optional(),
  qrAutoFillRemarks: z.boolean().optional(),
  simpleMode: z.boolean().optional(),
  enableWholesale: z.boolean().optional(),
  enableBatchExpiry: z.boolean().optional(),
  enableStaffRoles: z.boolean().optional(),
  receiptFooter: z.string().max(240).optional(),
});

const AddStaffSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1).max(120),
  password: z.string().min(6),
  role: z.enum(["OWNER", "MANAGER", "CASHIER", "INVENTORY", "ACCOUNTANT"]),
});

export async function storeRoutes(server: FastifyInstance): Promise<void> {
  server.get(
    "/store/settings/",
    { preHandler: [authenticate, requireStoreRole(ALL_STORE_ROLES)] },
    async (request) => {
      const { storeId, role } = request.tenant!;
      const store = await prisma.store.findUnique({ where: { id: storeId } });
      if (!store) throw notFound("Store not found");

      const members =
        role === "OWNER" || role === "MANAGER"
          ? await prisma.storeMembership.findMany({
              where: { storeId },
              include: { user: { select: { id: true, email: true, name: true } } },
              orderBy: { createdAt: "asc" },
            })
          : [];

      const env = getEnv();
      return {
        store,
        role,
        members,
        storage: {
          bucket: env.R2_BUCKET || "pasal-os",
          region: env.R2_REGION || "apac",
          r2Configured: Boolean(env.R2_ENDPOINT),
          externalUrlPreferred: true,
        },
      };
    },
  );

  server.patch(
    "/store/settings/",
    { preHandler: [authenticate, requireStoreRole(["OWNER"])] },
    async (request) => {
      const body = UpdateStoreSchema.parse(request.body);
      const store = await prisma.store.update({
        where: { id: request.tenant!.storeId },
        data: body,
      });
      return { store };
    },
  );

  server.post(
    "/store/members/",
    { preHandler: [authenticate, requireStoreRole(["OWNER"])] },
    async (request, reply) => {
      const body = AddStaffSchema.parse(request.body);
      const email = body.email.trim().toLowerCase();
      const storeId = request.tenant!.storeId;

      const result = await prisma.$transaction(async (tx) => {
        let user = await tx.user.findUnique({ where: { email } });
        if (!user) {
          user = await tx.user.create({
            data: {
              email,
              name: body.name.trim(),
              passwordHash: await bcrypt.hash(body.password, 10),
            },
          });
        }

        const existingMembership = await tx.storeMembership.findUnique({
          where: { storeId_userId: { storeId, userId: user.id } },
        });
        if (existingMembership) {
          throw conflict("User already belongs to this store");
        }

        return tx.storeMembership.create({
          data: { storeId, userId: user.id, role: body.role },
          include: { user: { select: { id: true, email: true, name: true } } },
        });
      });

      return reply.code(201).send(result);
    },
  );
}
