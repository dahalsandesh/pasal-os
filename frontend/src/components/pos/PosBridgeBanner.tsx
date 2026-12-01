"use client";

/**
 * Live SSE counter bridge connecting the PasalOS Mobile app's "Stream to Web POS"
 * scanner mode directly into the active browser cart via PostgreSQL LISTEN/NOTIFY.
 */
import { Radio, Smartphone, Volume2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch, getApiBaseUrl, loadStoredSession } from "@/lib/api-client";
import type { ScanSessionItem, SseScanEvent } from "@/lib/types";

function playBeepSound(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1180, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.11);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.12);
  } catch {
    // Browser autoplay policies can mute sound before first click; ignore safely.
  }
}

export function PosBridgeBanner({
  storeId,
  onRemoteScan,
}: {
  storeId: string;
  onRemoteScan: (event: SseScanEvent) => void;
}) {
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
        body: JSON.stringify({ label: "Main Counter Web POS" }),
      });
      setSessions([created]);
      setActiveId(created.id);
    } catch {
      // Non-fatal: manual/USB POS billing still works even if session init fails.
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
          setLastBarcode(parsed.resolvedName || parsed.barcode || null);
          playBeepSound();
          callbackRef.current(parsed);
        }
      } catch {
        // Ignore malformed heartbeat comments
      }
    };
    source.onerror = () => setConnected(false);

    return () => {
      source.close();
      setConnected(false);
    };
  }, [activeId, storeId]);

  const handleNewCounter = async () => {
    const label = window.prompt("Counter name (e.g. Counter 2)", "Counter 2");
    if (!label) return;
    const created = await apiFetch<ScanSessionItem>("/sessions/", {
      method: "POST",
      body: JSON.stringify({ label }),
    });
    setSessions((prev) => [created, ...prev]);
    setActiveId(created.id);
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2b3444] bg-[#161b22] px-3.5 py-2">
      <div className="flex items-center gap-2.5 text-xs">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-semibold ${
            connected ? "bg-emerald-500/15 text-emerald-400" : "bg-amber-500/15 text-amber-300"
          }`}
        >
          <Radio className="h-3.5 w-3.5" />
          {connected ? "Mobile Bridge Live" : "Connecting SSE..."}
        </span>
        <span className="flex items-center gap-1 text-[#9aa5b5]">
          <Smartphone className="h-3.5 w-3.5" />
          Use PasalOS Android -&gt; Stream to Web POS
        </span>
        {lastBarcode && (
          <span className="inline-flex items-center gap-1 rounded bg-[#1d232d] px-2 py-0.5 font-mono text-[11px] text-emerald-300">
            <Volume2 className="h-3 w-3" />
            {lastBarcode}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        {sessions.length > 0 && (
          <select
            value={activeId ?? ""}
            onChange={(e) => setActiveId(e.target.value)}
            className="rounded-lg border border-[#2b3444] bg-[#1d232d] px-2 py-1 text-xs text-white"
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
          className="rounded-lg border border-[#2b3444] bg-[#1d232d] px-2.5 py-1 text-xs text-[#9aa5b5] hover:text-white"
        >
          + Counter
        </button>
      </div>
    </div>
  );
}
