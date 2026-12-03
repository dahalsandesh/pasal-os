/**
 * Browser session & typed REST helper automatically injecting JWT + X-Store-ID
 * headers and refreshing expired access tokens seamlessly.
 */
import type { AuthSession, StoreSummary } from "./types";

const STORAGE_KEY = "pasalos_auth_v1";
const STORE_KEY = "pasalos_active_store_v1";

const PROD_API_URL = "https://pasal-os.onrender.com/api/v1";
const LOCAL_API_URL = "http://localhost:4000/api/v1";

export function getApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL || "";
  const isLocalTarget =
    !configured ||
    configured.includes("://localhost") ||
    configured.includes("://127.0.0.1");

  if (
    typeof window !== "undefined" &&
    isLocalTarget &&
    (window.location.hostname.endsWith(".workers.dev") ||
      window.location.hostname.endsWith(".r2.dev"))
  ) {
    return PROD_API_URL;
  }
  return configured || LOCAL_API_URL;
}

export function getWsBaseUrl(): string {
  const api = getApiBaseUrl().replace(/\/$/, "");
  if (api.startsWith("https://")) return `wss://${api.slice(8)}`;
  if (api.startsWith("http://")) return `ws://${api.slice(7)}`;
  return api;
}

export function broadcastStoreChange(kind: "INVENTORY" | "SALE"): void {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return;
  try {
    const ch = new BroadcastChannel("pasalos_store_events");
    ch.postMessage({ kind, ts: Date.now() });
    ch.close();
  } catch {
    // Ignore environments without BroadcastChannel support
  }
}

export async function refreshStoredAccessToken(): Promise<AuthSession | null> {
  const current = loadStoredSession();
  if (!current?.refreshToken) return current;
  const ok = await refreshSession(current.refreshToken);
  return ok ? loadStoredSession() : null;
}

export function loadStoredSession(): AuthSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AuthSession) : null;
  } catch {
    return null;
  }
}

export function saveStoredSession(session: AuthSession | null): void {
  if (typeof window === "undefined") return;
  if (!session) {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(STORE_KEY);
    return;
  }
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  const currentActive = window.localStorage.getItem(STORE_KEY);
  const valid = session.stores.some((s) => s.storeId === currentActive);
  if (!valid && session.stores[0]) {
    window.localStorage.setItem(STORE_KEY, session.stores[0].storeId);
  }
}

export function getActiveStore(session: AuthSession | null): StoreSummary | null {
  if (!session || session.stores.length === 0) return null;
  if (typeof window === "undefined") return session.stores[0] ?? null;
  const selectedId = window.localStorage.getItem(STORE_KEY);
  return session.stores.find((s) => s.storeId === selectedId) ?? session.stores[0] ?? null;
}

export function setActiveStoreId(storeId: string): void {
  if (typeof window !== "undefined") {
    window.localStorage.setItem(STORE_KEY, storeId);
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  retryOnAuthFail = true,
): Promise<T> {
  const session = loadStoredSession();
  const activeStore = getActiveStore(session);
  const baseUrl = getApiBaseUrl();

  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (session?.accessToken) {
    headers.set("Authorization", `Bearer ${session.accessToken}`);
  }
  if (activeStore) {
    headers.set("X-Store-ID", activeStore.storeId);
  }

  const res = await fetch(`${baseUrl}${path}`, { ...options, headers });

  if (res.status === 401 && retryOnAuthFail && session?.refreshToken) {
    const refreshed = await refreshSession(session.refreshToken);
    if (refreshed) {
      return apiFetch<T>(path, options, false);
    }
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  const data = text ? (JSON.parse(text) as T & { message?: string }) : ({} as T);
  if (!res.ok) {
    throw new Error((data as { message?: string }).message || `Request failed (${res.status})`);
  }
  return data;
}

async function refreshSession(refreshToken: string): Promise<boolean> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/auth/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    });
    if (res.status === 401 || res.status === 403) {
      saveStoredSession(null);
      return false;
    }
    if (!res.ok) {
      return false;
    }
    const next = (await res.json()) as AuthSession;
    saveStoredSession(next);
    return true;
  } catch {
    return false;
  }
}
