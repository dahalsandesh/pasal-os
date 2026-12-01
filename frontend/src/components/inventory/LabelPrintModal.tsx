"use client";

/**
 * Printable barcode & QR sticker modal generating Code-128B labels with price
 * and optional QR code for shelf tags or loose/unlabelled inventory packs.
 */
import { Printer, X } from "lucide-react";
import { useState } from "react";
import { BarcodeSvg, QrCodeGraphic } from "@/components/ui/CodeGraphics";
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
  const codeValue = (product.barcode || product.sku).trim();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Print Barcode &amp; QR Labels</h3>
            <p className="text-xs text-slate-500">{product.name}</p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={copies}
              onChange={(e) => setCopies(Number(e.target.value))}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
            >
              {[1, 2, 4, 8, 12].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? "Label" : "Labels"}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-1.5 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={includeQr}
                onChange={(e) => setIncludeQr(e.target.checked)}
                className="accent-teal-700"
              />
              QR
            </label>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f766e] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#115e59]"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close label printer"
              className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto rounded-xl bg-slate-100 p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {Array.from({ length: copies }).map((_, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-300 bg-white p-3 text-slate-900"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[9px] font-semibold uppercase tracking-wide text-slate-500">
                    {storeName}
                  </div>
                  <div className="truncate text-xs font-bold text-slate-900">{product.name}</div>
                  <div className="mb-1.5 font-mono text-xs font-bold text-teal-800">
                    NPR {Number(product.sellingPrice).toFixed(2)}{" "}
                    <span className="font-normal text-slate-500">/ {product.baseUnit}</span>
                  </div>
                  <BarcodeSvg value={codeValue} height={30} />
                </div>
                {includeQr && <QrCodeGraphic value={codeValue} size={56} label={product.sku} />}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
