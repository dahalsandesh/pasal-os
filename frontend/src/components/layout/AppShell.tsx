"use client";

/**
 * Shared navigation shell providing store switching, live Bikram Sambat header date,
 * desktop rail links, and thumb-friendly mobile bottom navigation.
 */
import { BookOpenCheck, LogOut, Package, ReceiptText, ScanBarcode, Store } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  getActiveStore,
  loadStoredSession,
  saveStoredSession,
  setActiveStoreId,
} from "@/lib/api-client";
import { adToBsParts } from "@/lib/bs-date";
import type { AuthSession, StoreSummary } from "@/lib/types";

const NAV_ITEMS = [
  { href: "/pos", label: "POS Billing", icon: ScanBarcode },
  { href: "/inventory", label: "Inventory", icon: Package },
  { href: "/khata", label: "Khata Ledger", icon: BookOpenCheck },
  { href: "/finance", label: "Finance & Day", icon: ReceiptText },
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
  const [session, setSession] = useState<AuthSession | null>(null);
  const [activeStore, setActiveStore] = useState<StoreSummary | null>(null);
  const [todayBs, setTodayBs] = useState("");

  useEffect(() => {
    const loaded = loadStoredSession();
    if (!loaded) {
      router.replace("/login");
      return;
    }
    setSession(loaded);
    setActiveStore(getActiveStore(loaded));
    setTodayBs(adToBsParts(new Date()).bsFormatted);
  }, [router]);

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

  if (!session || !activeStore) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-[#9aa5b5]">
        Loading PasalOS workspace...
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-16 md:pb-0">
      <header className="no-print sticky top-0 z-30 border-b border-[#2b3444] bg-[#13171f]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold tracking-tight text-white">PasalOS</span>
                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[11px] text-emerald-400">
                  {activeStore.sector}
                </span>
                <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] text-sky-300">
                  {activeStore.role}
                </span>
              </div>
              <p className="font-mono text-[11px] text-[#9aa5b5]">{todayBs}</p>
            </div>
          </div>

          <nav className="hidden items-center gap-1 md:flex">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                    active
                      ? "bg-emerald-500/15 text-emerald-400"
                      : "text-[#9aa5b5] hover:bg-[#1d232d] hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {session.stores.length > 1 ? (
              <select
                value={activeStore.storeId}
                onChange={(e) => handleSelectStore(e.target.value)}
                className="rounded-lg border border-[#2b3444] bg-[#1d232d] px-2.5 py-1.5 text-xs text-white"
              >
                {session.stores.map((s) => (
                  <option key={s.storeId} value={s.storeId}>
                    {s.storeName}
                  </option>
                ))}
              </select>
            ) : (
              <span className="hidden text-xs text-[#9aa5b5] sm:inline">{activeStore.storeName}</span>
            )}
            <button
              onClick={handleLogout}
              title="Sign Out"
              className="flex items-center gap-1 rounded-lg border border-[#2b3444] bg-[#1d232d] px-2.5 py-1.5 text-xs text-[#9aa5b5] hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-4">{children}</main>

      <nav className="no-print fixed bottom-0 left-0 right-0 z-30 grid grid-cols-4 border-t border-[#2b3444] bg-[#13171f]/95 backdrop-blur md:hidden">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-1 py-2 text-[11px] font-medium ${
                active ? "text-emerald-400" : "text-[#9aa5b5]"
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label.split(" ")[0]}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
