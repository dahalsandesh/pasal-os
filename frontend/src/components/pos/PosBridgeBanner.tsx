"use client";

/**
 * Live SSE counter bridge (PostgreSQL LISTEN/NOTIFY over EventSource) syncing phone
 * scans in real time with Web Audio confirmation and Toast activity notifications.
 */
import { Plus, Radio, Smartphone } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useToast } from "@/components/ui/ToastProvider";
import { apiFetch, getApiBaseUrl, loadStoredSession } from "@/lib/api-client";
import type { ScanSessionItem, SseScanEvent } from "@/lib/types";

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
    // Ignore autoplay errors before user gesture
  }
}

export function PosBridgeBanner({
  storeId,
  onRemoteScan,
}: {
  storeId: string;
  onRemoteScan: (event: SseScanEvent) => void;
}) {
  const { notify } = useToast();
  const [sessions, setSessions] = useState<ScanSessionItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [lastBarcode, setLastBarcode] = useState<string | null>(null);
  const callbackRef = useRef(onRemoteScan);
  callbackRef.current = onRemoteScan;

  const ensureSession = useCallback(async () => {
    try {
      const list = await apiFetch<{ sessions: ScanSessionItem[] }>("/sessions/");
      if (list.sessions.length > 0) {
        setSessions(list.sessions);
        setActiveId((prev) => prev || list.sessions[0].id);
        return;
      }
      const created = await apiFetch<ScanSessionItem>("/sessions/", {
        method: "POST",
        body: JSON.stringify({ label: "Main Counter POS" }),
      });
      setSessions([created]);
      setActiveId(created.id);
    } catch {
      // Non-fatal fallback: USB & manual search POS continue cleanly
    }
  }, []);

  useEffect(() => {
    setActiveId(null);
    setConnected(false);
    void ensureSession();
  }, [storeId, ensureSession]);

  useEffect(() => {
    if (!activeId) return;
    const auth = loadStoredSession();
    if (!auth) return;

    const url = `${getApiBaseUrl()}/sessions/${activeId}/stream/?token=${encodeURIComponent(
      auth.accessToken,
    )}&storeId=${encodeURIComponent(storeId)}`;

    const source = new EventSource(url);
    source.onmessage = (msg) => {
      try {
        const parsed = JSON.parse(msg.data) as SseScanEvent;
        if (parsed.type === "connected") {
          setConnected(true);
          return;
        }
        if (parsed.type === "scan") {
          const display = parsed.resolvedName || parsed.barcode || "Unknown barcode";
          setLastBarcode(display);
          playBeepSound();
          notify("info", "Phone Scan Received", display);
          callbackRef.current(parsed);
        }
      } catch {
        // Ignore keepalive frames
      }
    };
    source.onerror = () => setConnected(false);

    return () => {
      source.close();
      setConnected(false);
    };
  }, [activeId, storeId, notify]);

  const handleNewCounter = async () => {
    const label = window.prompt("Counter label (e.g. Counter 2)", `Counter ${sessions.length + 1}`);
    if (!label) return;
    const created = await apiFetch<ScanSessionItem>("/sessions/", {
      method: "POST",
      body: JSON.stringify({ label }),
    });
    setSessions((prev) => [created, ...prev]);
    setActiveId(created.id);
    notify("success", "Counter Created", `${label} is now listening for phone scans.`);
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-xs">
      <div className="flex flex-wrap items-center gap-2.5 text-xs">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-semibold ${
            connected
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-amber-200 bg-amber-50 text-amber-700"
          }`}
        >
          <Radio className="h-3.5 w-3.5" />
          {connected ? "Mobile Sync Live (SSE)" : "Connecting Live Sync..."}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
          USB / BT Scanner Ready
        </span>
        <span className="flex items-center gap-1.5 text-slate-600">
          <Smartphone className="h-3.5 w-3.5 text-slate-400" />
          Use PasalOS Android -&gt; Web POS mode to stream barcodes
        </span>
        {lastBarcode && (
          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700">
            Last: {lastBarcode}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        {sessions.length > 0 && (
          <select
            value={activeId ?? ""}
            onChange={(e) => setActiveId(e.target.value)}
            aria-label="Counter stream session"
            className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700"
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
