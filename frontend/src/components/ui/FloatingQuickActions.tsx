"use client";

/**
 * Sticky thumb-reachable floating dock keeping barcode camera scanning and primary stock/bill
 * actions accessible anywhere on POS and Inventory without scrolling back to top toolbars.
 */
import { Camera } from "lucide-react";

export interface DockAction {
  label: string;
  onClick: () => void;
  icon?: React.ReactNode;
  variant?: "secondary" | "accent";
}

export function FloatingQuickActions({
  scanLabel = "Scan",
  onScan,
  statusText,
  actions = [],
}: {
  scanLabel?: string;
  onScan: () => void;
  statusText?: string;
  actions?: DockAction[];
}) {
  return (
    <div className="no-print pointer-events-none fixed right-3 bottom-16 left-3 z-20 flex justify-end md:bottom-5 md:right-6 md:left-auto">
      <div className="pointer-events-auto flex w-full max-w-md items-center justify-between gap-2 rounded-2xl border border-teal-700/20 bg-slate-900/95 p-2 text-xs text-white shadow-xl backdrop-blur md:w-auto md:justify-end">
        {statusText && (
          <div className="min-w-0 flex-1 truncate pl-2 font-semibold text-teal-200 md:hidden">
            {statusText}
          </div>
        )}
        <div className="ml-auto flex items-center gap-1.5">
          {actions.map((act) => (
            <button
              key={act.label}
              type="button"
              onClick={act.onClick}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 font-semibold transition ${
                act.variant === "accent"
                  ? "bg-white text-teal-900 hover:bg-teal-50"
                  : "border border-slate-700 bg-slate-800 text-slate-100 hover:bg-slate-700"
              }`}
            >
              {act.icon}
              <span>{act.label}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={onScan}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 font-semibold text-white shadow-sm hover:bg-teal-500 active:scale-[0.98]"
          >
            <Camera className="h-4 w-4" />
            <span>{scanLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
