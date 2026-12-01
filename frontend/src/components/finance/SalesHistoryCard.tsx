"use client";

/**
 * Recent invoices panel supporting estimate receipt reprints and atomic Owner-only sale voids.
 */
import { Printer, RotateCcw } from "lucide-react";
import type { MemberRole, SaleRecord } from "@/lib/types";

export function SalesHistoryCard({
  sales,
  role,
  onPrint,
  onVoid,
}: {
  sales: SaleRecord[];
  role: MemberRole;
  onPrint: (sale: SaleRecord) => void;
  onVoid: (saleId: string) => Promise<void>;
}) {
  return (
    <div className="rounded-2xl border border-[#2b3444] bg-[#161b22] p-4">
      <h3 className="mb-3 text-sm font-bold text-white">Recent Estimates / Sales</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#2b3444] text-[11px] uppercase text-[#9aa5b5]">
            <tr>
              <th className="py-2 pr-3">#</th>
              <th className="py-2 pr-3">Method / Source</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2 pr-3 text-right">Total NPR</th>
              <th className="py-2 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#2b3444]">
            {sales.slice(0, 20).map((s) => (
              <tr key={s.id}>
                <td className="py-2 pr-3 font-mono font-bold text-white">#{s.invoiceNumber}</td>
                <td className="py-2 pr-3 text-[#9aa5b5]">
                  {s.paymentMethod} • {s.source}
                </td>
                <td className="py-2 pr-3">
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                      s.status === "VOIDED"
                        ? "bg-rose-500/20 text-rose-300"
                        : "bg-emerald-500/15 text-emerald-400"
                    }`}
                  >
                    {s.status}
                  </span>
                </td>
                <td className="py-2 pr-3 text-right font-mono font-bold text-white">
                  {Number(s.totalAmount).toFixed(2)}
                </td>
                <td className="py-2 text-right">
                  <div className="inline-flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => onPrint(s)}
                      className="rounded-lg border border-[#2b3444] bg-[#1d232d] p-1.5 text-white"
                      title="Print Estimate"
                    >
                      <Printer className="h-3.5 w-3.5" />
                    </button>
                    {role === "OWNER" && s.status === "COMPLETED" && (
                      <button
                        type="button"
                        onClick={() => onVoid(s.id)}
                        className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-1.5 text-rose-300"
                        title="Atomic Void Sale"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
