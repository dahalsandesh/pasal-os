/**
 * Resilient WebSocket + EventSource fallback bridge helper ensuring PasalOS Web POS
 * stays synced in real time across Render wakeups, JWT refreshes, and strict proxies.
 */
import {
  apiFetch,
  getApiBaseUrl,
  getWsBaseUrl,
  loadStoredSession,
  refreshStoredAccessToken,
} from "@/lib/api-client";
import type { SseScanEvent } from "@/lib/types";

export function connectCounterRealtime(params: {
  sessionId: string;
  storeId: string;
  lastCursorRef: { current: string };
  onConnectedChange: (connected: boolean) => void;
  onScan: (event: SseScanEvent) => void;
  onRemoteAction: (event: SseScanEvent) => void;
  onStoreSync: () => void;
}): {
  sendCartSync: (payload: unknown) => void;
  cleanup: () => void;
} {
  let disposed = false;
  let ws: WebSocket | null = null;
  let sse: EventSource | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let pingTimer: ReturnType<typeof setInterval> | null = null;
  let replayTimer: ReturnType<typeof setInterval> | null = null;

  const pullMissed = async () => {
    try {
      const res = await apiFetch<{ events: SseScanEvent[] }>(
        `/sessions/${params.sessionId}/events/?after=${encodeURIComponent(params.lastCursorRef.current)}`,
      );
      for (const ev of res.events) params.onScan(ev);
    } catch {
      // Ignore if backend version has not yet rolled out replay endpoint
    }
  };

  const handleFrame = (raw: string) => {
    try {
      const parsed = JSON.parse(raw) as SseScanEvent;
      if (parsed.type === "connected") {
        params.onConnectedChange(true);
      } else if (parsed.type === "scan") {
        params.onScan(parsed);
      } else if (parsed.type === "remote_action") {
        params.onRemoteAction(parsed);
      } else if (parsed.type === "store_sync") {
        params.onStoreSync();
      }
    } catch {
      // Ignore keepalive frames
    }
  };

  const openSseFallback = (token: string) => {
    if (disposed || sse) return;
    const sseUrl = `${getApiBaseUrl()}/sessions/${params.sessionId}/stream/?token=${encodeURIComponent(
      token,
    )}&storeId=${encodeURIComponent(params.storeId)}`;
    sse = new EventSource(sseUrl);
    sse.onmessage = (m) => handleFrame(m.data);
    sse.onerror = () => params.onConnectedChange(false);
  };

  const connectWs = async () => {
    if (disposed) return;
    const session = (await refreshStoredAccessToken()) ?? loadStoredSession();
    if (!session || disposed) return;

    let openedOnce = false;
    const wsUrl = `${getWsBaseUrl()}/sessions/${params.sessionId}/ws/?token=${encodeURIComponent(
      session.accessToken,
    )}&storeId=${encodeURIComponent(params.storeId)}`;
    ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      if (disposed) return;
      openedOnce = true;
      sse?.close();
      sse = null;
      params.onConnectedChange(true);
      void pullMissed();
      if (pingTimer) clearInterval(pingTimer);
      pingTimer = setInterval(() => {
        if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: "ping" }));
      }, 15_000);
    };
    ws.onmessage = (evt) => handleFrame(String(evt.data));
    ws.onclose = () => {
      params.onConnectedChange(false);
      if (pingTimer) clearInterval(pingTimer);
      if (!openedOnce && !disposed) {
        openSseFallback(session.accessToken);
      }
      if (!disposed) {
        reconnectTimer = setTimeout(() => void connectWs(), 4_000);
      }
    };
    ws.onerror = () => ws?.close();
  };

  void connectWs();
  replayTimer = setInterval(() => void pullMissed(), 12_000);

  return {
    sendCartSync: (payload) => {
      if (ws?.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "cart_sync", cart: payload }));
      }
    },
    cleanup: () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (pingTimer) clearInterval(pingTimer);
      if (replayTimer) clearInterval(replayTimer);
      ws?.close();
      sse?.close();
      params.onConnectedChange(false);
    },
  };
}
