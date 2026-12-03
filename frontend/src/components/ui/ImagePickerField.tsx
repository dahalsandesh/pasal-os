"use client";

/**
 * Zero-friction product photo picker allowing phone camera capture or gallery image selection,
 * automatically resizing and compressing thumbnails in-browser (~5-12 KB) without manual URL hunting.
 */
import { Camera, Link2, Trash2, Upload } from "lucide-react";
import { useState } from "react";
import { ProductThumb } from "@/components/ui/CodeGraphics";

async function compressImageFile(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not read selected image"));
      el.src = objectUrl;
    });

    const maxSide = 200;
    const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const webp = canvas.toDataURL("image/webp", 0.74);
    if (webp.startsWith("data:image/webp") && webp.length <= 42000) return webp;

    const jpeg = canvas.toDataURL("image/jpeg", 0.72);
    if (jpeg.length <= 42000) return jpeg;

    return canvas.toDataURL("image/jpeg", 0.52);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function ImagePickerField({
  label,
  value,
  onChange,
  compact = false,
}: {
  label: string;
  value: string;
  onChange: (nextUrl: string) => void;
  compact?: boolean;
}) {
  const [showUrlInput, setShowUrlInput] = useState(Boolean(value && /^https?:\/\//i.test(value)));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const handleFileChange = async (file?: File | null) => {
    if (!file) return;
    setBusy(true);
    setErr(null);
    try {
      const dataUrl = await compressImageFile(file);
      onChange(dataUrl);
      setShowUrlInput(false);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Image failed to process");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs">
      <div className="flex items-center gap-3">
        <ProductThumb imageUrl={value} name={label || "Item"} size="md" />
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-teal-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-teal-800 hover:bg-teal-50">
              <Camera className="h-3.5 w-3.5" />
              {busy ? "Compressing..." : compact ? "Camera" : "Take Photo"}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  void handleFileChange(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50">
              <Upload className="h-3.5 w-3.5" />
              Gallery
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  void handleFileChange(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
            <button
              type="button"
              onClick={() => setShowUrlInput((s) => !s)}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-200/70"
            >
              <Link2 className="h-3 w-3" />
              URL
            </button>
            {value && (
              <button
                type="button"
                onClick={() => onChange("")}
                title="Remove photo"
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            )}
          </div>
          {!showUrlInput && (
            <p className="text-[10px] text-slate-500">
              Snap or pick from phone/PC — auto-compressed to save fast without URLs.
            </p>
          )}
        </div>
      </div>

      {showUrlInput && (
        <input
          value={value.startsWith("data:") ? "" : value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="https://... (optional external image link)"
          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] text-slate-900 placeholder:text-slate-400 outline-none focus:border-teal-600"
        />
      )}
      {err && <p className="text-[11px] text-rose-600">{err}</p>}
    </div>
  );
}
