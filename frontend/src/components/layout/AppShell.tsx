"use client";

/**
 * Clean light-mode application shell with PasalOS logo, store switcher, Bikram Sambat
 * dual-date readout, notification center popover, Superadmin link, and responsive mobile nav.
 */
import {
  Bell,
  BookOpenCheck,
  LogOut,
  Package,
  ReceiptText,
  ScanBarcode,
  Settings,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { StoreSettingsModal } from "@/components/layout/StoreSettingsModal";
import { useToast } from "@/components/ui/ToastProvider";
import { useLocale, type I18nKey } from "@/lib/i18n";
import {
  getActiveStore,
  loadStoredSession,
  saveStoredSession,
  setActiveStoreId,
} from "@/lib/api-client";
import { adToBsParts } from "@/lib/bs-date";
import type { AuthSession, StoreSummary } from "@/lib/types";

const BASE_NAV: Array<{
  href: string;
  key: I18nKey;
  short: string;
  icon: typeof ScanBarcode;
  storeRequired: boolean;
}> = [
  { href: "/pos", key: "nav_pos", short: "POS", icon: ScanBarcode, storeRequired: true },
  { href: "/inventory", key: "nav_inv", short: "Stock", icon: Package, storeRequired: true },
  { href: "/khata", key: "nav_khata", short: "Ledger", icon: BookOpenCheck, storeRequired: true },
  { href: "/finance", key: "nav_fin", short: "Finance", icon: ReceiptText, storeRequired: true },
];

export function AppShell({
  children,
  onStoreChanged,
}: {
  children: React.ReactNode;
  onStoreChanged?: (store: StoreSummary) => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { locale, setLocale, t } = useLocale();
  const { notifications, unreadCount, markAllRead } = useToast();
  const [session, setSession] = useState<AuthSession | null>(null);
  const [activeStore, setActiveStore] = useState<StoreSummary | null>(null);
  const [todayBs, setTodayBs] = useState("");
  const [bellOpen, setBellOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    const loaded = loadStoredSession();
    if (!loaded) {
      router.replace("/login");
      return;
    }
    setSession(loaded);
    const store = getActiveStore(loaded);
    setActiveStore(store);
    setTodayBs(adToBsParts(new Date()).bsFormatted);
    if (!store && loaded.user.isSuperadmin && pathname !== "/admin") {
      router.replace("/admin");
    }
  }, [pathname, router]);

  const handleSelectStore = (storeId: string) => {
    setActiveStoreId(storeId);
    const updated = getActiveStore(session);
    setActiveStore(updated);
    if (updated && onStoreChanged) onStoreChanged(updated);
  };

  const handleLogout = () => {
    saveStoredSession(null);
    router.replace("/login");
  };

  if (!session || (!activeStore && !session.user.isSuperadmin)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading workspace...
      </div>
    );
  }

  const navItems = [
    ...BASE_NAV.filter((n) => !n.storeRequired || activeStore !== null),
    ...(session.user.isSuperadmin
      ? [{ href: "/admin", key: "nav_admin" as I18nKey, short: "Admin", icon: ShieldCheck, storeRequired: false }]
      : []),
  ];

  return (
    <div className="min-h-screen bg-slate-50 pb-20 md:pb-8">
      <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <img src="/logo.png" alt="PasalOS" className="h-9 w-9 rounded-xl object-contain" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-base font-semibold tracking-tight text-slate-900">PasalOS</span>
                {activeStore && (
                  <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                    {activeStore.sector} · {activeStore.role}
                  </span>
                )}
              </div>
              <p className="text-[11px] font-medium text-slate-500">{todayBs}</p>
            </div>
          </div>

          <nav className="hidden items-center gap-1 md:flex">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    active
                      ? "bg-teal-50 text-teal-800"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.8} />
                  {t(item.key)}
                </Link>
              );
            })}
          </nav>

          <div className="relative flex items-center gap-2">
            {activeStore && session.stores.length > 1 ? (
              <select
                value={activeStore.storeId}
                onChange={(e) => handleSelectStore(e.target.value)}
                aria-label="Select store"
                className="h-9 max-w-[170px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 outline-none focus:border-teal-600"
              >
                {session.stores.map((s) => (
                  <option key={s.storeId} value={s.storeId}>
                    {s.storeName}
                  </option>
                ))}
              </select>
            ) : (
              activeStore && (
                <span className="hidden text-xs font-medium text-slate-600 lg:inline">
                  {activeStore.storeName}
                </span>
              )
            )}

            <button
              type="button"
              onClick={() => setLocale(locale === "en" ? "ne" : "en")}
              title="Switch English / Nepali"
              className="flex h-9 items-center justify-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {locale === "en" ? "नेपाली" : "EN"}
            </button>

            {activeStore?.role === "OWNER" && (
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label="Store Settings"
                title="Store Settings & Payment QR"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              >
                <Settings className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setBellOpen((o) => !o);
                markAllRead();
              }}
              aria-label="Notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-teal-600 px-1 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              title="Sign Out"
              className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t("sign_out")}</span>
            </button>

            {bellOpen && (
              <div className="absolute top-11 right-0 z-50 w-80 rounded-xl border border-slate-200 bg-white p-3 shadow-xl">
                <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="text-xs font-semibold text-slate-900">Activity Feed</span>
                  <button
                    type="button"
                    onClick={() => setBellOpen(false)}
                    className="text-xs text-slate-500 hover:text-slate-900"
                  >
                    Close
                  </button>
                </div>
                {notifications.length === 0 ? (
                  <p className="py-5 text-center text-xs text-slate-500">
                    No recent activity in this session.
                  </p>
                ) : (
                  <div className="max-h-64 space-y-2 overflow-y-auto">
                    {notifications.map((n) => (
                      <div key={n.id} className="rounded-lg bg-slate-50 p-2 text-xs">
                        <div className="flex items-center justify-between font-medium text-slate-900">
                          <span className="truncate">{n.title}</span>
                          <span className="ml-2 shrink-0 text-[10px] text-slate-400">
                            {n.createdAt}
                          </span>
                        </div>
                        {n.detail && <p className="mt-0.5 text-slate-600">{n.detail}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6">{children}</main>

      {settingsOpen && activeStore && (
        <StoreSettingsModal
          activeStore={activeStore}
          onSaved={(updatedStore) => {
            setActiveStore(updatedStore);
            setSettingsOpen(false);
            if (onStoreChanged) onStoreChanged(updatedStore);
          }}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      <nav
        className="no-print fixed right-0 bottom-0 left-0 z-30 grid border-t border-slate-200 bg-white/95 backdrop-blur md:hidden"
        style={{ gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))` }}
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium ${
                active ? "text-teal-700" : "text-slate-500"
              }`}
            >
              <Icon className="h-5 w-5" strokeWidth={active ? 2 : 1.7} />
              <span>{item.short}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
