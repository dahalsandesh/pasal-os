/**
 * Authenticated mobile-to-Web-POS scan & live cart bridge supporting bidirectional
 * WebSockets (/sessions/:id/ws/), SSE (/sessions/:id/stream/), missed-event replay
 * (/sessions/:id/events/), and active counter discovery (/sessions/active/).
 */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { notFound } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import { getLatestCartSnapshot, subscribeSessionEvents } from "../../lib/pubsub.js";
import { authenticate } from "../../middleware/auth.js";
import {
  ALL_STORE_ROLES,
  SALES_CASHIER_ROLES,
  requireStoreRole,
} from "../../middleware/tenant-rbac.js";
import {
  handleSocketClientMessage,
  recordAndBroadcastScan,
  replaySessionEvents,
} from "./scanner.service.js";

const PushScanSchema = z.object({
  sessionId: z.string().min(1),
  barcode: z.string().min(1).max(128),
  format: z.string().max(40).default("BARCODE"),
});

export async function scannerRoutes(server: FastifyInstance): Promise<void> {
  server.get(
    "/sessions/",
    { preHandler: [authenticate, requireStoreRole(ALL_STORE_ROLES)] },
    async (request) => {
      const sessions = await prisma.scanSession.findMany({
        where: { storeId: request.tenant!.storeId, active: true },
        orderBy: { lastActivityAt: "desc" },
        take: 15,
      });
      return { sessions };
    },
  );

  // Shared default counter endpoint so Android and Web POS immediately pair onto one session.
  server.post(
    "/sessions/active/",
    { preHandler: [authenticate, requireStoreRole(ALL_STORE_ROLES)] },
    async (request, reply) => {
      const { storeId, userId } = request.tenant!;
      const existing = await prisma.scanSession.findFirst({
        where: { storeId, active: true },
        orderBy: { lastActivityAt: "desc" },
      });
      if (existing) {
        return existing;
      }
      const created = await prisma.scanSession.create({
        data: {
          storeId,
          userId,
          label: "Main Counter POS",
          active: true,
        },
      });
      return reply.code(201).send(created);
    },
  );

  server.post(
    "/sessions/",
    { preHandler: [authenticate, requireStoreRole(SALES_CASHIER_ROLES)] },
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
    { preHandler: [authenticate, requireStoreRole(ALL_STORE_ROLES)] },
    async (request) => {
      const body = PushScanSchema.parse(request.body);
      const { storeId, sector, role } = request.tenant!;
      return recordAndBroadcastScan({
        sessionId: body.sessionId,
        storeId,
        sector,
        role,
        barcode: body.barcode,
        format: body.format,
      });
    },
  );

  server.get(
    "/sessions/:id/events/",
    { preHandler: [authenticate, requireStoreRole(ALL_STORE_ROLES)] },
    async (request) => {
      const { id } = request.params as { id: string };
      const { after } = request.query as { after?: string };
      const { storeId, sector, role } = request.tenant!;
      return replaySessionEvents({ sessionId: id, storeId, sector, role, after });
    },
  );

  server.get(
    "/sessions/:id/ws/",
    {
      websocket: true,
      preHandler: [authenticate, requireStoreRole(ALL_STORE_ROLES)],
    },
    async (socket, request) => {
      const { id } = request.params as { id: string };
      const { storeId, sector, role } = request.tenant!;

      const session = await prisma.scanSession.findFirst({
        where: { id, storeId },
      });
      if (!session) {
        socket.close(4404, "Scan session not found");
        return;
      }

      const sendJson = (payload: unknown) => {
        if (socket.readyState === socket.OPEN) {
          socket.send(JSON.stringify(payload));
        }
      };

      sendJson({
        type: "connected",
        sessionId: id,
        cartState: getLatestCartSnapshot(id),
      });

      const unsubscribe = subscribeSessionEvents(id, (event) => {
        sendJson(event);
      });

      socket.on("message", (raw: Buffer | string) => {
        void handleSocketClientMessage({
          sessionId: id,
          storeId,
          sector,
          role,
          raw: String(raw),
          replyPong: () => sendJson({ type: "pong", ts: Date.now() }),
        }).catch(() => {});
      });

      socket.on("close", () => {
        unsubscribe();
      });
    },
  );

  server.get(
    "/sessions/:id/stream/",
    { preHandler: [authenticate, requireStoreRole(SALES_CASHIER_ROLES)] },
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

      rawRes.write(
        `data: ${JSON.stringify({
          type: "connected",
          sessionId: id,
          cartState: getLatestCartSnapshot(id),
        })}\n\n`,
      );

      const unsubscribe = subscribeSessionEvents(id, (event) => {
        rawRes.write(`data: ${JSON.stringify(event)}\n\n`);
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
