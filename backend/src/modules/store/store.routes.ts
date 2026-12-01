/**
 * Store settings and staff membership management routes guarded by OWNER RBAC.
 */
import bcrypt from "bcryptjs";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { conflict, notFound } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import { authenticate } from "../../middleware/auth.js";
import { requireStoreRole } from "../../middleware/tenant-rbac.js";

const UpdateStoreSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  sector: z.enum(["PHARMACY", "GROCERY", "LIQUOR", "CAFE", "GENERAL"]).optional(),
  phone: z.string().max(30).optional(),
  address: z.string().max(200).optional(),
  useBsDates: z.boolean().optional(),
  taxDisclaimer: z.string().min(1).max(240).optional(),
});

const AddStaffSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1).max(120),
  password: z.string().min(6),
  role: z.enum(["OWNER", "CASHIER", "INVENTORY"]),
});

export async function storeRoutes(server: FastifyInstance): Promise<void> {
  server.get(
    "/store/settings/",
    { preHandler: [authenticate, requireStoreRole(["OWNER", "CASHIER", "INVENTORY"])] },
    async (request) => {
      const { storeId, role } = request.tenant!;
      const store = await prisma.store.findUnique({ where: { id: storeId } });
      if (!store) throw notFound("Store not found");

      const members =
        role === "OWNER"
          ? await prisma.storeMembership.findMany({
              where: { storeId },
              include: { user: { select: { id: true, email: true, name: true } } },
              orderBy: { createdAt: "asc" },
            })
          : [];

      return { store, role, members };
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
