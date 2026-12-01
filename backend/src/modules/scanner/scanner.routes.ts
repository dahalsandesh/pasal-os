/**
 * Authenticated mobile-to-Web-POS scan bridge using PostgreSQL LISTEN/NOTIFY + SSE.
 * No external API keys or pairing URL workarounds; uses standard user JWT + StoreMembership.
 */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { notFound } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import { publishScanBroadcast, subscribeSessionEvents } from "../../lib/pubsub.js";
import { authenticate } from "../../middleware/auth.js";
import { requireStoreRole } from "../../middleware/tenant-rbac.js";
import { lookupStoreBarcode } from "../catalog/catalog.service.js";

const PushScanSchema = z.object({
  sessionId: z.string().min(1),
  barcode: z.string().min(1).max(128),
  format: z.string().max(40).default("BARCODE"),
});

export async function scannerRoutes(server: FastifyInstance): Promise<void> {
  server.get(
    "/sessions/",
    { preHandler: [authenticate, requireStoreRole(["OWNER", "CASHIER", "INVENTORY"])] },
    async (request) => {
      const sessions = await prisma.scanSession.findMany({
        where: { storeId: request.tenant!.storeId, active: true },
        orderBy: { lastActivityAt: "desc" },
        take: 15,
      });
      return { sessions };
    },
  );

  server.post(
    "/sessions/",
    { preHandler: [authenticate, requireStoreRole(["OWNER", "CASHIER"])] },
    async (request, reply) => {
      const body = z.object({ label: z.string().max(60).optional() }).parse(request.body ?? {});
      const session = await prisma.scanSession.create({
        data: {
          storeId: request.tenant!.storeId,
          userId: request.tenant!.userId,
          label: body.label?.trim() || "Web POS Counter",
          active: true,
        },
      });
      return reply.code(201).send(session);
    },
  );

  server.post(
    "/scans/push/",
    { preHandler: [authenticate, requireStoreRole(["OWNER", "CASHIER", "INVENTORY"])] },
    async (request) => {
      const body = PushScanSchema.parse(request.body);
      const { storeId, sector, role } = request.tenant!;

      const session = await prisma.scanSession.findFirst({
        where: { id: body.sessionId, storeId, active: true },
      });
      if (!session) {
        throw notFound("Active Web POS session not found for this store");
      }

      const lookup = await lookupStoreBarcode({
        storeId,
        sector,
        role,
        barcode: body.barcode,
        allowExternal: true,
      });

      const resolvedName =
        lookup.product?.name ?? lookup.globalSuggestion?.name ?? "";

      const scanEvent = await prisma.scanEvent.create({
        data: {
          sessionId: session.id,
          storeId,
          barcode: lookup.barcode,
          format: body.format,
          productId: lookup.product?.id ?? null,
          resolvedName,
          found: lookup.foundInStore,
        },
      });

      await prisma.scanSession.update({
        where: { id: session.id },
        data: { lastActivityAt: new Date() },
      });

      await publishScanBroadcast({
        eventId: scanEvent.id,
        sessionId: session.id,
        storeId,
        barcode: lookup.barcode,
        format: body.format,
        found: lookup.foundInStore,
        resolvedName,
        product: lookup.product,
        createdAt: scanEvent.createdAt.toISOString(),
      });

      return { event: scanEvent, lookup };
    },
  );

  server.get(
    "/sessions/:id/stream/",
    { preHandler: [authenticate, requireStoreRole(["OWNER", "CASHIER"])] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const session = await prisma.scanSession.findFirst({
        where: { id, storeId: request.tenant!.storeId },
      });
      if (!session) throw notFound("Scan session not found in store");

      reply.hijack();
      const rawRes = reply.raw;
      rawRes.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      });

      rawRes.write(`data: ${JSON.stringify({ type: "connected", sessionId: id })}\n\n`);

      const unsubscribe = subscribeSessionEvents(id, (event) => {
        rawRes.write(`data: ${JSON.stringify({ type: "scan", ...event })}\n\n`);
      });

      const heartbeat = setInterval(() => {
        rawRes.write(": keepalive\n\n");
      }, 15_000);

      request.raw.on("close", () => {
        clearInterval(heartbeat);
        unsubscribe();
        rawRes.end();
      });
    },
  );
}
