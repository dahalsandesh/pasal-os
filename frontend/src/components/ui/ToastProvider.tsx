"use client";

/**
 * Application-wide toast & notification center context storing recent shop events
 * (mobile SSE scans, checkouts, low-stock alerts, errors) for non-intrusive feedback.
 */
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from "lucide-react";
import { createContext, useCallback, useContext, useMemo, useState } from "react";

export type ToastKind = "success" | "info" | "warning" | "error";

export interface NotificationEntry {
  id: string;
  kind: ToastKind;
  title: string;
  detail?: string;
  createdAt: string;
  read: boolean;
}

interface ToastContextValue {
  notify: (kind: ToastKind, title: string, detail?: string) => void;
  notifications: NotificationEntry[];
  unreadCount: number;
  markAllRead: () => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<NotificationEntry[]>([]);
  const [notifications, setNotifications] = useState<NotificationEntry[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (kind: ToastKind, title: string, detail?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const entry: NotificationEntry = {
        id,
        kind,
        title,
        detail,
        createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        read: false,
      };
      setToasts((prev) => [entry, ...prev].slice(0, 4));
      setNotifications((prev) => [entry, ...prev].slice(0, 15));

      window.setTimeout(() => {
        dismiss(id);
      }, 4200);
    },
    [dismiss],
  );

  const markAllRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  return (
    <ToastContext.Provider value={{ notify, notifications, unreadCount, markAllRead }}>
      {children}
      <div className="no-print pointer-events-none fixed top-4 right-4 left-4 z-[60] flex flex-col items-end gap-2 sm:top-auto sm:bottom-5 sm:left-auto sm:w-96">
        {toasts.map((item) => (
          <ToastCard key={item.id} item={item} onClose={() => dismiss(item.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return ctx;
}

function ToastCard({ item, onClose }: { item: NotificationEntry; onClose: () => void }) {
  const styles: Record<ToastKind, { border: string; iconBg: string; icon: React.ReactNode }> = {
    success: {
      border: "border-emerald-200 bg-white",
      iconBg: "bg-emerald-50 text-emerald-700",
      icon: <CheckCircle2 className="h-4 w-4" />,
    },
    info: {
      border: "border-teal-200 bg-white",
      iconBg: "bg-teal-50 text-teal-700",
      icon: <Info className="h-4 w-4" />,
    },
    warning: {
      border: "border-amber-200 bg-white",
      iconBg: "bg-amber-50 text-amber-700",
      icon: <TriangleAlert className="h-4 w-4" />,
    },
    error: {
      border: "border-rose-200 bg-white",
      iconBg: "bg-rose-50 text-rose-700",
      icon: <AlertCircle className="h-4 w-4" />,
    },
  };

  const s = styles[item.kind];
  return (
    <div
      role="status"
      className={`pointer-events-auto flex w-full items-start gap-3 rounded-xl border p-3.5 shadow-lg transition-all ${s.border}`}
    >
      <div className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${s.iconBg}`}>
        {s.icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-slate-900">{item.title}</p>
        {item.detail && <p className="mt-0.5 text-xs text-slate-600">{item.detail}</p>}
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss notification"
        className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
