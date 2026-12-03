"use client";

/**
 * Unified single-scroll modal shell preventing nested double scrollbars across desktop and phone viewports.
 * Docks cleanly as a bottom sheet on small screens and centers cleanly on desktop with pinned header/footer.
 */
import { X } from "lucide-react";
import { useEffect } from "react";

const WIDTH_CLASS: Record<"sm" | "md" | "lg" | "xl" | "2xl", string> = {
  sm: "sm:max-w-sm",
  md: "sm:max-w-md",
  lg: "sm:max-w-lg",
  xl: "sm:max-w-xl",
  "2xl": "sm:max-w-2xl",
};

export function ModalFrame({
  title,
  subtitle,
  headerActions,
  footer,
  maxWidth = "md",
  onClose,
  children,
  bodyClassName = "space-y-3.5 px-5 py-4",
  closeLabel = "Close dialog",
  hideHeaderInPrint = false,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  headerActions?: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: "sm" | "md" | "lg" | "xl" | "2xl";
  onClose: () => void;
  children: React.ReactNode;
  bodyClassName?: string;
  closeLabel?: string;
  hideHeaderInPrint?: boolean;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center overflow-hidden bg-slate-900/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={`flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:max-h-[90dvh] sm:rounded-2xl ${WIDTH_CLASS[maxWidth]}`}
      >
        <div
          className={`flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5 ${
            hideHeaderInPrint ? "no-print" : ""
          }`}
        >
          <div className="min-w-0 flex-1">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 sm:text-base">
              {title}
            </h3>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {headerActions}
            <button
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain ${bodyClassName}`}>
          {children}
        </div>

        {footer && (
          <div className="no-print shrink-0 border-t border-slate-100 bg-white px-5 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
