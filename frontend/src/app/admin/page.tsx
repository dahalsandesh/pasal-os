"use client";

/**
 * Superadmin control console displaying global platform metrics, tenant store directory,
 * FREE/PRO plan toggles, suspension controls, and direct staff assignment.
 */
import { Building2, RefreshCw, ShieldAlert, ShieldCheck, UserPlus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AdminAssignModal } from "@/components/admin/AdminAssignModal";
import { AppShell } from "@/components/layout/AppShell";
import { useToast } from "@/components/ui/ToastProvider";
import { apiFetch, loadStoredSession } from "@/lib/api-client";
import type { AdminOverviewResponse, AdminStoreItem } from "@/lib/types";

export default function AdminPage() {
  const { notify } = useToast();
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [stores, setStores] = useState<AdminStoreItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [assignStore, setAssignStore] = useState<AdminStoreItem | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadAdmin = useCallback(async () => {
    setLoading(true);
    try {
      const [ovRes, stRes] = await Promise.all([
        apiFetch<AdminOverviewResponse>("/admin/overview/"),
        apiFetch<{ stores: AdminStoreItem[] }>("/admin/stores/"),
      ]);
      setOverview(ovRes);
      setStores(stRes.stores);
      setForbidden(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unable to load admin console";
      setForbidden(true);
      notify("error", "Admin access required", msg);
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    const session = loadStoredSession();
    if (!session) return;
    if (!session.user.isSuperadmin) {
      setForbidden(true);
      setLoading(false);
      return;
    }
    void loadAdmin();
  }, [loadAdmin]);

  const patchStore = async (
    target: AdminStoreItem,
    patch: Partial<Pick<AdminStoreItem, "planTier" | "isActive">>,
  ) => {
    setBusyId(target.id);
    try {
      await apiFetch(`/admin/stores/${target.id}/`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      notify("success", "Store updated", `${target.name} settings saved`);
      await loadAdmin();
    } catch (err) {
      notify("error", "Update failed", err instanceof Error ? err.message : "Could not update store");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900">
              <ShieldCheck className="h-5 w-5 text-teal-700" />
              Platform Superadmin Console
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Manage retail workspaces, subscription tiers, access states, and store staff.
            </p>
          </div>
          {!forbidden && (
            <button
              type="button"
              onClick={() => void loadAdmin()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
          )}
        </div>

        {forbidden ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center">
            <ShieldAlert className="mx-auto h-7 w-7 text-amber-700" />
            <h2 className="mt-2 text-sm font-semibold text-slate-900">Superadmin Access Only</h2>
            <p className="mt-1 text-xs text-slate-600">
              Sign in with a platform superadmin account to manage multi-store tenants.
            </p>
          </div>
        ) : (
          <>
            {overview && (
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <StatCard label="Total Stores" value={overview.stores} />
                <StatCard label="Registered Users" value={overview.users} />
                <StatCard label="Completed Bills" value={overview.completedSales} />
                <StatCard label="Khata Customers" value={overview.customers} />
              </div>
            )}

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Building2 className="h-4 w-4 text-teal-700" />
                  Registered Workspaces ({stores.length})
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Workspace</th>
                      <th className="px-4 py-3">Sector</th>
                      <th className="px-4 py-3">Plan</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Staff / Items / Bills</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {stores.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50/80">
                        <td className="px-5 py-3.5">
                          <div className="font-semibold text-slate-900">{s.name}</div>
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            {s.address || "Nepal"} • {s.phone || "No phone"}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 font-medium text-slate-700">{s.sector}</td>
                        <td className="px-4 py-3.5">
                          <button
                            type="button"
                            disabled={busyId === s.id}
                            onClick={() =>
                              void patchStore(s, { planTier: s.planTier === "PRO" ? "FREE" : "PRO" })
                            }
                            className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                              s.planTier === "PRO"
                                ? "border-teal-200 bg-teal-50 text-teal-700"
                                : "border-slate-200 bg-slate-100 text-slate-600"
                            }`}
                          >
                            {s.planTier}
                          </button>
                        </td>
                        <td className="px-4 py-3.5">
                          <button
                            type="button"
                            disabled={busyId === s.id}
                            onClick={() => void patchStore(s, { isActive: !s.isActive })}
                            className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                              s.isActive
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                : "border-rose-200 bg-rose-50 text-rose-700"
                            }`}
                          >
                            {s.isActive ? "Active" : "Suspended"}
                          </button>
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-600">
                          {s._count.memberships} / {s._count.products} / {s._count.sales}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => setAssignStore(s)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <UserPlus className="h-3.5 w-3.5 text-teal-700" />
                            Assign Staff
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>

      {assignStore && (
        <AdminAssignModal
          store={assignStore}
          onAssigned={() => {
            setAssignStore(null);
            void loadAdmin();
          }}
          onClose={() => setAssignStore(null)}
        />
      )}
    </AppShell>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </div>
      <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-900">
        {value.toLocaleString()}
      </div>
    </div>
  );
}
