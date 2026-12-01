/**
 * Redis-free real-time scan event bus backed by PostgreSQL LISTEN/NOTIFY.
 * Mirrors events to an in-process EventEmitter so both managed cloud Postgres
 * (Aiven/Render TLS) and local single-process runs deliver SSE frames in <150ms.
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

const PG_CHANNEL = "pasalos_scan_events";
const emitter = new EventEmitter();
emitter.setMaxListeners(200);

let listenClient: pg.Client | null = null;
let publishPool: pg.Pool | null = null;
let initialized = false;

export async function startPubSub(): Promise<void> {
  if (initialized) return;
  initialized = true;

  const connCfg = buildPgConnectionOptions(getEnv().DATABASE_URL);
  // Keep pool small (2) to stay safely inside Aiven free tier's 20-connection limit across deploys.
  publishPool = new pg.Pool({ ...connCfg, max: 2 });

  const client = new pg.Client(connCfg);
  client.on("notification", (msg) => {
    if (msg.channel !== PG_CHANNEL || !msg.payload) return;
    try {
      const parsed = JSON.parse(msg.payload) as SessionScanBroadcast;
      emitter.emit(channelKey(parsed.sessionId), parsed);
    } catch {
      // Ignore malformed notification payloads
    }
  });
  client.on("error", () => {
    // Allow graceful fallback to in-process emitter without crashing server
  });

  try {
    await client.connect();
    await client.query(`LISTEN ${PG_CHANNEL}`);
    listenClient = client;
  } catch {
    listenClient = null;
  }
}

export async function stopPubSub(): Promise<void> {
  initialized = false;
  if (listenClient) {
    await listenClient.end().catch(() => {});
    listenClient = null;
  }
  if (publishPool) {
    await publishPool.end().catch(() => {});
    publishPool = null;
  }
}

export async function publishScanBroadcast(payload: SessionScanBroadcast): Promise<void> {
  emitter.emit(channelKey(payload.sessionId), payload);

  if (publishPool) {
    try {
      await publishPool.query("SELECT pg_notify($1, $2)", [PG_CHANNEL, JSON.stringify(payload)]);
    } catch {
      // Non-fatal fallback: local EventEmitter already fired
    }
  }
}

export function subscribeSessionEvents(
  sessionId: string,
  handler: (event: SessionScanBroadcast) => void,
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
