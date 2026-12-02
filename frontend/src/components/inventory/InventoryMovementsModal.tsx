"use client";

/**
 * Store Stock Movement / Audit Ledger inspector showing every STOCK_IN, SALE,
 * VOID_RETURN, and EXPIRED/DAMAGED ADJUSTMENT recorded for accountability.
 */
import { History, X } from "lucide-react";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import type { StockMovementItem } from "@/lib/types";

export function InventoryMovementsModal({ onClose }: { onClose: () => void }) {
  const [movements, setMovements] = useState<StockMovementItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void apiFetch<{ movements: StockMovementItem[] }>("/inventory/movements/")
      .then((res) => setMovements(res.movements))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <History className="h-4 w-4 text-teal-700" />
              Stock Audit Ledger
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Latest 100 inventory changes across Sales, Stock-In, Returns, and Write-Offs
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close audit log"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {loading ? (
          <div className="py-10 text-center text-xs text-slate-500">Loading audit ledger...</div>
        ) : movements.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">No stock movements logged yet.</div>
        ) : (
          <div className="overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">Product</th>
                  <th className="px-3 py-2.5">Type</th>
                  <th className="px-3 py-2.5 text-right">Delta</th>
                  <th className="px-3 py-2.5">Reason / Ref</th>
                  <th className="px-3 py-2.5 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {movements.map((m) => {
                  const delta = Number(m.quantityDelta);
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/80">
                      <td className="px-3 py-2.5">
                        <div className="font-medium text-slate-900">{m.product.name}</div>
                        <div className="font-mono text-[10px] text-slate-500">{m.product.sku}</div>
                      </td>
                      <td className="px-3 py-2.5 font-medium text-slate-700">{m.movementType}</td>
                      <td
                        className={`px-3 py-2.5 text-right font-semibold tabular-nums ${
                          delta >= 0 ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {delta > 0 ? `+${delta}` : delta}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">{m.reason || "—"}</td>
                      <td className="px-3 py-2.5 text-right text-[11px] tabular-nums text-slate-500">
                        {new Date(m.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
