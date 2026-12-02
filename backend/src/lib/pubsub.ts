/**
 * Resilient Redis-free real-time event bus backed by PostgreSQL LISTEN/NOTIFY
 * with in-process EventEmitter fan-out and latest live cart snapshot state.
 */
import { EventEmitter } from "node:events";
import pg from "pg";
import { getEnv } from "../config/env.js";
import { buildPgConnectionOptions } from "./pg-ssl.js";

export interface SessionScanBroadcast {
  eventId: string;
  sessionId: string;
  storeId: string;
  barcode: string;
  format: string;
  found: boolean;
  resolvedName: string;
  product: Record<string, unknown> | null;
  createdAt: string;
}

export interface LiveCartItemSnapshot {
  productId: string;
  name: string;
  quantity: number;
  sellingPrice: number;
  baseUnit: string;
}

export interface LiveCartSnapshot {
  sessionId: string;
  items: LiveCartItemSnapshot[];
  discount: number;
  subtotal: number;
  total: number;
  paymentMethod: string;
  activeQrPayload?: string | null;
  lastInvoiceNumber?: number | null;
  updatedAt: string;
}

export type SessionRealtimeMessage =
  | ({ type: "scan" } & SessionScanBroadcast)
  | { type: "cart_sync"; sessionId: string; storeId: string; cart: LiveCartSnapshot }
  | {
      type: "remote_action";
      sessionId: string;
      storeId: string;
      action: "ADD_QTY" | "SUB_QTY" | "CLEAR_CART" | "SHOW_QR" | "CHECKOUT";
      productId?: string;
      paymentMethod?: "CASH" | "QR_DIGITAL";
    }
  | { type: "store_sync"; sessionId: string; storeId: string; kind: "INVENTORY" | "SALE" };

const PG_CHANNEL = "pasalos_scan_events";
const emitter = new EventEmitter();
emitter.setMaxListeners(300);

const latestCartBySession = new Map<string, LiveCartSnapshot>();
let listenClient: pg.Client | null = null;
let publishPool: pg.Pool | null = null;
let reconnectTimer: NodeJS.Timeout | null = null;
let keepaliveTimer: NodeJS.Timeout | null = null;
let started = false;

async function connectListener(): Promise<void> {
  if (!started) return;
  if (listenClient) {
    await listenClient.end().catch(() => {});
    listenClient = null;
  }

  const connCfg = buildPgConnectionOptions(getEnv().DATABASE_URL);
  const client = new pg.Client(connCfg);

  const scheduleReconnect = () => {
    if (!started || reconnectTimer) return;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      void connectListener();
    }, 3_000);
  };

  client.on("notification", (msg) => {
    if (msg.channel !== PG_CHANNEL || !msg.payload) return;
    try {
      const parsed = JSON.parse(msg.payload) as SessionRealtimeMessage;
      dispatchLocally(parsed);
    } catch {
      // Ignore malformed payloads
    }
  });
  client.on("error", scheduleReconnect);
  client.on("end", scheduleReconnect);

  try {
    await client.connect();
    await client.query(`LISTEN ${PG_CHANNEL}`);
    listenClient = client;
  } catch {
    scheduleReconnect();
  }
}

function dispatchLocally(msg: SessionRealtimeMessage): void {
  if (msg.type === "cart_sync") {
    latestCartBySession.set(msg.sessionId, msg.cart);
  }
  emitter.emit(channelKey(msg.sessionId), msg);
}

export async function startPubSub(): Promise<void> {
  if (started) return;
  started = true;

  const connCfg = buildPgConnectionOptions(getEnv().DATABASE_URL);
  // Keep pool compact (2) so Aiven free tier connection cap stays healthy.
  publishPool = new pg.Pool({ ...connCfg, max: 2 });
  await connectListener();

  keepaliveTimer = setInterval(() => {
    if (listenClient) {
      void listenClient.query("SELECT 1").catch(() => {});
    }
  }, 45_000);
}

export async function stopPubSub(): Promise<void> {
  started = false;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (keepaliveTimer) {
    clearInterval(keepaliveTimer);
    keepaliveTimer = null;
  }
  if (listenClient) {
    await listenClient.end().catch(() => {});
    listenClient = null;
  }
  if (publishPool) {
    await publishPool.end().catch(() => {});
    publishPool = null;
  }
}

export async function publishRealtimeEvent(message: SessionRealtimeMessage): Promise<void> {
  dispatchLocally(message);

  if (publishPool) {
    const serialized = JSON.stringify(message);
    if (serialized.length <= 7_500) {
      await publishPool.query("SELECT pg_notify($1, $2)", [PG_CHANNEL, serialized]).catch(() => {});
    }
  }
}

export async function publishScanBroadcast(payload: SessionScanBroadcast): Promise<void> {
  await publishRealtimeEvent({ type: "scan", ...payload });
}

export function getLatestCartSnapshot(sessionId: string): LiveCartSnapshot | null {
  return latestCartBySession.get(sessionId) ?? null;
}

export function subscribeSessionEvents(
  sessionId: string,
  handler: (event: SessionRealtimeMessage) => void,
): () => void {
  const key = channelKey(sessionId);
  emitter.on(key, handler);
  return () => {
    emitter.off(key, handler);
  };
}

function channelKey(sessionId: string): string {
  return `scan:${sessionId}`;
}
