"use client";

/**
 * Browser WebRTC camera scanner using @zxing/browser supporting both Single-Scan and
 * Continuous Multi-Scan modes (with cooldown + chime feedback) for iPhone Safari, Mac, and Android.
 */
import { BrowserMultiFormatReader, type IScannerControls } from "@zxing/browser";
import { Camera, CheckCircle2, Layers } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ModalFrame } from "@/components/ui/ModalFrame";

function playScanChime(): void {
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1260, ctx.currentTime);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.1);
  } catch {
    // Ignore autoplay restriction
  }
}

export function WebCameraScannerModal({
  title = "Camera Barcode / QR Scanner",
  subtitle = "Point at barcode or QR — works on phone Safari/Chrome and laptop webcam.",
  allowContinuous = false,
  defaultContinuous = false,
  paused = false,
  lastFeedback,
  onDetected,
  onClose,
}: {
  title?: string;
  subtitle?: string;
  allowContinuous?: boolean;
  defaultContinuous?: boolean;
  paused?: boolean;
  lastFeedback?: string | null;
  onDetected: (code: string) => void;
  onClose: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const onDetectedRef = useRef(onDetected);
  onDetectedRef.current = onDetected;
  const continuousRef = useRef(defaultContinuous);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const lastCodeRef = useRef<{ code: string; ts: number }>({ code: "", ts: 0 });

  const [continuous, setContinuous] = useState(allowContinuous && defaultContinuous);
  const [recentScan, setRecentScan] = useState<string | null>(null);
  const [scanCount, setScanCount] = useState(0);
  const [error, setError] = useState<string | null>(null);

  continuousRef.current = allowContinuous && continuous;

  useEffect(() => {
    let active = true;
    let controls: IScannerControls | null = null;
    const reader = new BrowserMultiFormatReader();

    async function start() {
      const video = videoRef.current;
      if (!video) return;
      try {
        controls = await reader.decodeFromConstraints(
          { video: { facingMode: { ideal: "environment" } }, audio: false },
          video,
          (result) => {
            if (!active || pausedRef.current || !result) return;
            const text = result.getText().trim();
            if (!text) return;

            const now = Date.now();
            if (lastCodeRef.current.code === text && now - lastCodeRef.current.ts < 1400) {
              return;
            }
            lastCodeRef.current = { code: text, ts: now };

            playScanChime();
            setRecentScan(text);
            setScanCount((c) => c + 1);

            if (!continuousRef.current) {
              controls?.stop();
            }
            onDetectedRef.current(text);
          },
        );
      } catch (err) {
        if (!active) return;
        const msg = err instanceof Error ? err.message : "Camera unavailable or permission denied";
        setError(msg);
      }
    }

    void start();
    return () => {
      active = false;
      controls?.stop();
      const stream = videoRef.current?.srcObject as MediaStream | null;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <ModalFrame
      maxWidth="md"
      title={
        <>
          <Camera className="h-4 w-4 text-teal-700" />
          <span>{title}</span>
        </>
      }
      subtitle={subtitle}
      headerActions={
        allowContinuous ? (
          <button
            type="button"
            onClick={() => setContinuous((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
              continuous
                ? "border-teal-300 bg-teal-50 text-teal-800"
                : "border-slate-200 bg-slate-50 text-slate-600"
            }`}
          >
            <Layers className="h-3 w-3" />
            {continuous ? "Multi-Scan ON" : "Single Scan"}
          </button>
        ) : undefined
      }
      footer={
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="truncate text-[11px] text-slate-500">
            {scanCount > 0 ? `${scanCount} scanned` : "Ready to scan"}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#0f766e] px-4 py-2 font-semibold text-white hover:bg-[#115e59]"
          >
            {continuous ? "Done Scanning" : "Cancel"}
          </button>
        </div>
      }
      onClose={onClose}
    >
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
          <p className="font-semibold">Camera could not start</p>
          <p className="mt-1">{error}</p>
          <p className="mt-2 text-[11px] text-rose-600">
            Allow camera access in Safari / Chrome settings and ensure HTTPS is active.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-950">
            <video ref={videoRef} playsInline muted autoPlay className="h-60 w-full object-cover sm:h-64" />
            <div className="pointer-events-none absolute inset-6 rounded-xl border-2 border-teal-400/80 shadow-[0_0_0_9999px_rgba(15,23,42,0.25)]" />
            {paused && (
              <div className="absolute inset-0 flex items-center justify-center bg-slate-950/60 text-xs font-semibold text-white">
                Paused while saving item...
              </div>
            )}
          </div>

          {(lastFeedback || recentScan) && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
              <span className="min-w-0 flex-1 truncate font-medium">
                {lastFeedback || `Last scanned: ${recentScan}`}
              </span>
            </div>
          )}
        </div>
      )}
    </ModalFrame>
  );
}
