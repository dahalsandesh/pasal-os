/**
 * Scan session persistence, barcode lookup event creation, missed-event replay hydration,
 * and incoming WebSocket counter frame dispatch.
 */
import type { MemberRole, StoreSector } from "@prisma/client";
import { notFound } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import {
  getLatestCartSnapshot,
  publishRealtimeEvent,
  publishScanBroadcast,
  type LiveCartSnapshot,
} from "../../lib/pubsub.js";
import { lookupStoreBarcode } from "../catalog/catalog.service.js";

export async function recordAndBroadcastScan(params: {
  sessionId: string;
  storeId: string;
  sector: StoreSector;
  role: MemberRole;
  barcode: string;
  format: string;
}) {
  const session = await prisma.scanSession.findFirst({
    where: { id: params.sessionId, storeId: params.storeId, active: true },
  });
  if (!session) {
    throw notFound("Active Web POS session not found for this store");
  }

  const lookup = await lookupStoreBarcode({
    storeId: params.storeId,
    sector: params.sector,
    role: params.role,
    barcode: params.barcode,
    allowExternal: true,
  });

  const resolvedName = lookup.product?.name ?? lookup.globalSuggestion?.name ?? "";
  const scanEvent = await prisma.scanEvent.create({
    data: {
      sessionId: session.id,
      storeId: params.storeId,
      barcode: lookup.barcode,
      format: params.format,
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
    storeId: params.storeId,
    barcode: lookup.barcode,
    format: params.format,
    found: lookup.foundInStore,
    resolvedName,
    product: lookup.product,
    createdAt: scanEvent.createdAt.toISOString(),
  });

  return { event: scanEvent, lookup };
}

export async function replaySessionEvents(params: {
  sessionId: string;
  storeId: string;
  sector: StoreSector;
  role: MemberRole;
  after?: string;
}) {
  const session = await prisma.scanSession.findFirst({
    where: { id: params.sessionId, storeId: params.storeId },
  });
  if (!session) throw notFound("Scan session not found in store");

  const afterDate = params.after ? new Date(params.after) : null;
  const events = await prisma.scanEvent.findMany({
    where: {
      sessionId: params.sessionId,
      storeId: params.storeId,
      ...(afterDate && !Number.isNaN(afterDate.getTime())
        ? { createdAt: { gt: afterDate } }
        : {}),
    },
    orderBy: { createdAt: "asc" },
    take: 25,
  });

  const hydrated = await Promise.all(
    events.map(async (ev) => {
      const lookup = await lookupStoreBarcode({
        storeId: params.storeId,
        sector: params.sector,
        role: params.role,
        barcode: ev.barcode,
        allowExternal: false,
      });
      return {
        type: "scan" as const,
        eventId: ev.id,
        sessionId: ev.sessionId,
        storeId: ev.storeId,
        barcode: ev.barcode,
        format: ev.format,
        found: lookup.foundInStore,
        resolvedName: lookup.product?.name ?? ev.resolvedName,
        product: lookup.product,
        createdAt: ev.createdAt.toISOString(),
      };
    }),
  );

  return { events: hydrated, cartState: getLatestCartSnapshot(params.sessionId) };
}

export async function handleSocketClientMessage(params: {
  sessionId: string;
  storeId: string;
  sector: StoreSector;
  role: MemberRole;
  raw: string;
  replyPong: () => void;
}) {
  const parsed = JSON.parse(params.raw) as {
    type?: string;
    barcode?: string;
    format?: string;
    cart?: LiveCartSnapshot;
    action?: "ADD_QTY" | "SUB_QTY" | "CLEAR_CART" | "SHOW_QR" | "CHECKOUT";
    productId?: string;
    paymentMethod?: "CASH" | "QR_DIGITAL";
    kind?: "INVENTORY" | "SALE";
  };

  if (parsed.type === "ping") {
    params.replyPong();
    return;
  }
  if (parsed.type === "cart_sync" && parsed.cart) {
    await publishRealtimeEvent({
      type: "cart_sync",
      sessionId: params.sessionId,
      storeId: params.storeId,
      cart: { ...parsed.cart, sessionId: params.sessionId },
    });
    return;
  }
  if (parsed.type === "remote_action" && parsed.action) {
    await publishRealtimeEvent({
      type: "remote_action",
      sessionId: params.sessionId,
      storeId: params.storeId,
      action: parsed.action,
      productId: parsed.productId,
      paymentMethod: parsed.paymentMethod,
    });
    return;
  }
  if (parsed.type === "store_sync" && parsed.kind) {
    await publishRealtimeEvent({
      type: "store_sync",
      sessionId: params.sessionId,
      storeId: params.storeId,
      kind: parsed.kind,
    });
    return;
  }
  if (parsed.type === "scan_push" && parsed.barcode) {
    await recordAndBroadcastScan({
      sessionId: params.sessionId,
      storeId: params.storeId,
      sector: params.sector,
      role: params.role,
      barcode: parsed.barcode,
      format: parsed.format || "BARCODE",
    });
  }
}
