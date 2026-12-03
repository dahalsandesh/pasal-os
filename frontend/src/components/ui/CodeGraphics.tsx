"use client";

/**
 * Reusable client-rendered visual primitives: scannable offline QR codes,
 * Code-128B printable barcode vectors, and sanitized product image thumbnails.
 */
import { Package } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { encodeCode128B } from "@/lib/qr-barcode";

const SAFE_RASTER_DATA_RE = /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/;

function toSafeImageSrc(raw?: string): string {
  const trimmed = raw?.trim() ?? "";
  if (!trimmed) return "";
  if (SAFE_RASTER_DATA_RE.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : "";
  } catch {
    return "";
  }
}

export function QrCodeGraphic({
  value,
  size = 180,
  label = "Payment QR",
}: {
  value: string;
  size?: number;
  label?: string;
}) {
  const [dataUrl, setDataUrl] = useState<string>("");

  useEffect(() => {
    let active = true;
    void QRCode.toDataURL(value, {
      width: size * 2,
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: "#0f172a", light: "#ffffff" },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        className="flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-[11px] text-slate-400"
        style={{ width: size, height: size }}
      >
        Generating QR...
      </div>
    );
  }

  return (
    <img
      src={dataUrl}
      alt={label}
      width={size}
      height={size}
      className="rounded-lg border border-slate-200 bg-white p-1.5"
    />
  );
}

export function BarcodeSvg({
  value,
  height = 42,
}: {
  value: string;
  height?: number;
}) {
  const widths = encodeCode128B(value);
  const totalUnits = widths.reduce((sum, w) => sum + w, 0);
  const bars: Array<{ x: number; w: number }> = [];
  let cursor = 0;

  widths.forEach((w, idx) => {
    if (idx % 2 === 0) {
      bars.push({ x: cursor, w });
    }
    cursor += w;
  });

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox={`-4 0 ${totalUnits + 8} ${height}`}
        className="w-full max-w-[200px] bg-white"
        style={{ height }}
        aria-label={`Barcode ${value}`}
      >
        {bars.map((b, i) => (
          <rect key={`${b.x}-${i}`} x={b.x} y={0} width={b.w} height={height} fill="#0f172a" />
        ))}
      </svg>
      <div className="mt-1 font-mono text-[10px] tracking-wider text-slate-700">{value}</div>
    </div>
  );
}

export function ProductThumb({
  imageUrl,
  name,
  size = "sm",
}: {
  imageUrl?: string;
  name: string;
  size?: "sm" | "md";
}) {
  const [failed, setFailed] = useState(false);
  const safeUrl = toSafeImageSrc(imageUrl);
  const dims = size === "md" ? "h-11 w-11" : "h-9 w-9";

  useEffect(() => {
    setFailed(false);
  }, [safeUrl]);

  if (!safeUrl || failed) {
    return (
      <div
        className={`flex ${dims} shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-400`}
      >
        <Package className="h-4 w-4" />
      </div>
    );
  }

  return (
    <img
      src={safeUrl}
      alt={name}
      onError={() => setFailed(true)}
      className={`${dims} shrink-0 rounded-lg border border-slate-200 bg-white object-cover`}
    />
  );
}
