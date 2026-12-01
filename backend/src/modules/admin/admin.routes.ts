/**
 * Platform Superadmin routes handling tenant lifecycle, store plan tiers, direct staff
 * assignment, and user password resets while transactional email flows are deferred.
 */
import bcrypt from "bcryptjs";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { isConfiguredSuperadminEmail } from "../../config/env.js";
import { forbidden, notFound } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import { authenticate } from "../../middleware/auth.js";

async function requireSuperadmin(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
  const userId = request.authUser?.userId;
  if (!userId) throw forbidden("Superadmin privileges required");

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, isSuperadmin: true },
  });

  if (!user || (!user.isSuperadmin && !isConfiguredSuperadminEmail(user.email))) {
    throw forbidden("Platform Superadmin role is required for this endpoint");
  }
}

const StorePatchSchema = z.object({
  planTier: z.enum(["FREE", "PRO"]).optional(),
  sector: z.enum(["PHARMACY", "GROCERY", "LIQUOR", "CAFE", "GENERAL"]).optional(),
  isActive: z.boolean().optional(),
});

const AssignMemberSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1).max(120).optional(),
  password: z.string().min(6).optional(),
  role: z.enum(["OWNER", "CASHIER", "INVENTORY"]),
});

export async function adminRoutes(server: FastifyInstance): Promise<void> {
  server.get(
    "/admin/overview/",
    { preHandler: [authenticate, requireSuperadmin] },
    async () => {
      const [stores, users, sales, customers] = await Promise.all([
        prisma.store.count(),
        prisma.user.count(),
        prisma.sale.count({ where: { status: "COMPLETED" } }),
        prisma.customer.count(),
      ]);
      return { stores, users, completedSales: sales, customers };
    },
  );

  server.get(
    "/admin/stores/",
    { preHandler: [authenticate, requireSuperadmin] },
    async () => {
      const stores = await prisma.store.findMany({
        include: {
          _count: { select: { memberships: true, products: true, sales: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      });
      return { stores };
    },
  );

  server.patch(
    "/admin/stores/:id/",
    { preHandler: [authenticate, requireSuperadmin] },
    async (request) => {
      const { id } = request.params as { id: string };
      const body = StorePatchSchema.parse(request.body);
      const existing = await prisma.store.findUnique({ where: { id } });
      if (!existing) throw notFound("Store not found");
      return prisma.store.update({ where: { id }, data: body });
    },
  );

  server.post(
    "/admin/stores/:id/members/",
    { preHandler: [authenticate, requireSuperadmin] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const body = AssignMemberSchema.parse(request.body);
      const store = await prisma.store.findUnique({ where: { id } });
      if (!store) throw notFound("Store not found");

      const email = body.email.trim().toLowerCase();
      let user = await prisma.user.findUnique({ where: { email } });
      if (!user) {
        const passwordHash = await bcrypt.hash(body.password || "Pasal@1234", 10);
        user = await prisma.user.create({
          data: {
            email,
            name: body.name?.trim() || email.split("@")[0] || "Staff",
            passwordHash,
          },
        });
      }

      const membership = await prisma.storeMembership.upsert({
        where: { storeId_userId: { storeId: store.id, userId: user.id } },
        update: { role: body.role },
        create: { userId: user.id, storeId: store.id, role: body.role },
      });

      return reply.code(201).send({ membership, user: { id: user.id, email: user.email, name: user.name } });
    },
  );

  server.post(
    "/admin/users/:id/reset-password/",
    { preHandler: [authenticate, requireSuperadmin] },
    async (request) => {
      const { id } = request.params as { id: string };
      const body = z.object({ newPassword: z.string().min(6) }).parse(request.body);
      const user = await prisma.user.findUnique({ where: { id } });
      if (!user) throw notFound("User not found");
      const passwordHash = await bcrypt.hash(body.newPassword, 10);
      await prisma.user.update({ where: { id }, data: { passwordHash } });
      return { reset: true, userId: id };
    },
  );
}
