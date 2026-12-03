"use client";

/**
 * Printable barcode & QR sticker modal supporting both the counter's 58mm/80mm
 * thermal receipt printer (sequential strip) and multi-column sticker sheets.
 */
import { Printer } from "lucide-react";
import { useState } from "react";
import { BarcodeSvg, QrCodeGraphic } from "@/components/ui/CodeGraphics";
import { ModalFrame } from "@/components/ui/ModalFrame";
import type { ProductItem } from "@/lib/types";

export function LabelPrintModal({
  product,
  storeName,
  onClose,
}: {
  product: ProductItem;
  storeName: string;
  onClose: () => void;
}) {
  const [copies, setCopies] = useState(4);
  const [includeQr, setIncludeQr] = useState(true);
  const [layout, setLayout] = useState<"thermal" | "sheet">("thermal");
  const codeValue = (product.barcode || product.sku).trim();

  return (
    <ModalFrame
      maxWidth="xl"
      hideHeaderInPrint
      title="Print Barcode & QR Labels"
      subtitle={product.name}
      headerActions={
        <div className="flex flex-wrap items-center gap-1.5">
          <select value={layout} onChange={(e) => setLayout(e.target.value as "thermal" | "sheet")} className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800">
            <option value="thermal">Thermal Roll</option>
            <option value="sheet">2-Col Sheet</option>
          </select>
          <select value={copies} onChange={(e) => setCopies(Number(e.target.value))} className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800">
            {[1, 2, 4, 8, 12].map((n) => (
              <option key={n} value={n}>
                {n}x
              </option>
            ))}
          </select>
          <label className="flex items-center gap-1 text-xs text-slate-700">
            <input type="checkbox" checked={includeQr} onChange={(e) => setIncludeQr(e.target.checked)} className="accent-teal-700" />
            QR
          </label>
          <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1 rounded-lg bg-[#0f766e] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#115e59]">
            <Printer className="h-3.5 w-3.5" />
            Print
          </button>
        </div>
      }
      bodyClassName="bg-slate-100 p-4"
      closeLabel="Close label printer"
      onClose={onClose}
    >
      <div className={layout === "thermal" ? "print-target thermal-slip mx-auto max-w-[300px] space-y-2" : "print-target grid grid-cols-1 gap-3 sm:grid-cols-2"}>
        {Array.from({ length: copies }).map((_, idx) => (
          <div key={idx} className={`flex items-center justify-between gap-2 bg-white p-3 text-slate-900 ${layout === "thermal" ? "border-b border-dashed border-slate-300" : "rounded-lg border border-slate-300"}`}>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[9px] font-semibold uppercase tracking-wide text-slate-500">{storeName}</div>
              <div className="truncate text-xs font-bold text-slate-900">{product.name}</div>
              <div className="mb-1.5 text-xs font-semibold tabular-nums text-teal-800">
                NPR {Number(product.sellingPrice).toFixed(2)} <span className="font-normal text-slate-500">/ {product.baseUnit}</span>
              </div>
              <BarcodeSvg value={codeValue} height={30} />
            </div>
            {includeQr && <QrCodeGraphic value={codeValue} size={52} label={product.sku} />}
          </div>
        ))}
      </div>
    </ModalFrame>
  );
}
