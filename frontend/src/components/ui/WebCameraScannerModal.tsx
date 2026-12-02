"use client";

/**
 * Browser WebRTC camera scanner using @zxing/browser so iPhone Safari, iPad, and Mac
 * users can scan 1D product barcodes and 2D Fonepay/NepalQR standees without a native app.
 */
import { BrowserMultiFormatReader, type IScannerControls } from "@zxing/browser";
import { Camera, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export function WebCameraScannerModal({
  title = "Camera Barcode / QR Scanner",
  subtitle = "Works on iPhone Safari, Mac webcam, and Android Chrome.",
  onDetected,
  onClose,
}: {
  title?: string;
  subtitle?: string;
  onDetected: (code: string) => void;
  onClose: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const firedRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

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
            if (!active || firedRef.current || !result) return;
            const text = result.getText().trim();
            if (!text) return;
            firedRef.current = true;
            controls?.stop();
            onDetected(text);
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
  }, [onDetected]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
        <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Camera className="h-4 w-4 text-teal-700" />
              {title}
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-500">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scanner"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
            <p className="font-semibold">Camera could not start</p>
            <p className="mt-1">{error}</p>
            <p className="mt-2 text-[11px] text-rose-600">
              Allow camera access in Safari / Chrome settings and ensure HTTPS is enabled.
            </p>
          </div>
        ) : (
          <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-950">
            <video ref={videoRef} playsInline muted autoPlay className="h-64 w-full object-cover" />
            <div className="pointer-events-none absolute inset-6 rounded-xl border-2 border-teal-400/80 shadow-[0_0_0_9999px_rgba(15,23,42,0.25)]" />
          </div>
        )}

        <div className="mt-3 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
