"use client";

/**
 * Dual WebSocket + SSE counter bridge with automatic active session pairing,
 * live cart snapshot broadcast, remote mobile checkout triggers, and Customer Screen launcher.
 */
import { ExternalLink, Plus, Radio, Smartphone } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useToast } from "@/components/ui/ToastProvider";
import { apiFetch, broadcastStoreChange } from "@/lib/api-client";
import { connectCounterRealtime } from "@/lib/pos-realtime";
import type { LiveCartSnapshot, ScanSessionItem, SseScanEvent } from "@/lib/types";

function playBeepSound(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1180, ctx.currentTime);
    gain.gain.setValueAtTime(0.07, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.11);
  } catch {
    // Ignore autoplay restrictions
  }
}

export function PosBridgeBanner({
  storeId,
  cartSnapshot,
  onRemoteScan,
  onRemoteAction,
  onStoreSync,
}: {
  storeId: string;
  cartSnapshot: Omit<LiveCartSnapshot, "sessionId" | "updatedAt">;
  onRemoteScan: (event: SseScanEvent) => void;
  onRemoteAction: (event: SseScanEvent) => void;
  onStoreSync: () => void;
}) {
  const { notify } = useToast();
  const [sessions, setSessions] = useState<ScanSessionItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [lastBarcode, setLastBarcode] = useState<string | null>(null);
  const bridgeRef = useRef<ReturnType<typeof connectCounterRealtime> | null>(null);
  const seenEventIdsRef = useRef<Set<string>>(new Set());
  const lastCursorRef = useRef<string>(new Date().toISOString());
  const callbacksRef = useRef({ onRemoteScan, onRemoteAction, onStoreSync });
  callbacksRef.current = { onRemoteScan, onRemoteAction, onStoreSync };

  const dispatchScanOnce = useCallback(
    (event: SseScanEvent) => {
      if (event.eventId && seenEventIdsRef.current.has(event.eventId)) return;
      if (event.eventId) seenEventIdsRef.current.add(event.eventId);
      if (event.createdAt) lastCursorRef.current = event.createdAt;
      const display = event.resolvedName || event.barcode || "Unknown barcode";
      setLastBarcode(display);
      playBeepSound();
      notify("info", "Phone Scan Received", display);
      callbacksRef.current.onRemoteScan(event);
    },
    [notify],
  );

  const ensureSession = useCallback(async () => {
    try {
      const list = await apiFetch<{ sessions: ScanSessionItem[] }>("/sessions/");
      let active = list.sessions[0] ?? null;
      if (!active) {
        active = await apiFetch<ScanSessionItem>("/sessions/active/", { method: "POST" }).catch(() =>
          apiFetch<ScanSessionItem>("/sessions/", {
            method: "POST",
            body: JSON.stringify({ label: "Main Counter POS" }),
          }),
        );
      }
      const combined = active && list.sessions.every((s) => s.id !== active.id)
        ? [active, ...list.sessions]
        : list.sessions;
      setSessions(combined);
      if (active) setActiveId((prev) => prev || active.id);
    } catch {
      // Non-fatal fallback
    }
  }, []);

  useEffect(() => {
    setActiveId(null);
    setConnected(false);
    seenEventIdsRef.current.clear();
    void ensureSession();
  }, [storeId, ensureSession]);

  useEffect(() => {
    if (!activeId) return;
    const bridge = connectCounterRealtime({
      sessionId: activeId,
      storeId,
      lastCursorRef,
      onConnectedChange: setConnected,
      onScan: dispatchScanOnce,
      onRemoteAction: (ev) => callbacksRef.current.onRemoteAction(ev),
      onStoreSync: () => {
        broadcastStoreChange("INVENTORY");
        callbacksRef.current.onStoreSync();
      },
    });
    bridgeRef.current = bridge;
    return () => {
      bridge.cleanup();
      bridgeRef.current = null;
    };
  }, [activeId, storeId, dispatchScanOnce]);

  useEffect(() => {
    if (!activeId) return;
    const payload: LiveCartSnapshot = {
      ...cartSnapshot,
      sessionId: activeId,
      updatedAt: new Date().toISOString(),
    };
    bridgeRef.current?.sendCartSync(payload);
    if (typeof BroadcastChannel !== "undefined") {
      try {
        const ch = new BroadcastChannel("pasalos_customer_display");
        ch.postMessage(payload);
        ch.close();
      } catch {
        // Ignore
      }
    }
  }, [activeId, cartSnapshot]);

  const handleNewCounter = async () => {
    const label = window.prompt("Counter label (e.g. Counter 2)", `Counter ${sessions.length + 1}`);
    if (!label) return;
    const created = await apiFetch<ScanSessionItem>("/sessions/", {
      method: "POST",
      body: JSON.stringify({ label }),
    });
    setSessions((prev) => [created, ...prev]);
    setActiveId(created.id);
    notify("success", "Counter Created", `${label} is now listening over WebSocket.`);
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-xs">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-semibold ${
            connected
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-amber-200 bg-amber-50 text-amber-700"
          }`}
        >
          <Radio className="h-3.5 w-3.5" />
          {connected ? "WebSocket Live Sync" : "Connecting Live Sync..."}
        </span>
        <span className="hidden items-center gap-1.5 text-slate-600 sm:inline-flex">
          <Smartphone className="h-3.5 w-3.5 text-slate-400" />
          Auto-paired with Android Web POS &amp; Customer Screen
        </span>
        {lastBarcode && (
          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700">
            Last: {lastBarcode}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {activeId && (
          <Link
            href={`/pos/display?sessionId=${encodeURIComponent(activeId)}`}
            target="_blank"
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Customer Screen
          </Link>
        )}
        {sessions.length > 0 && (
          <select
            value={activeId ?? ""}
            onChange={(e) => setActiveId(e.target.value)}
            aria-label="Counter stream session"
            className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700"
          >
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        )}
        <button
          type="button"
          onClick={handleNewCounter}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
        >
          <Plus className="h-3.5 w-3.5" />
          Counter
        </button>
      </div>
    </div>
  );
}
