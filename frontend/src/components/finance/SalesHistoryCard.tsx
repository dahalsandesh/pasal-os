"use client";

/**
 * Recent invoices panel supporting estimate receipt reprints and atomic Owner-only sale voids.
 */
import { Download, Printer, RotateCcw, RotateCw } from "lucide-react";
import type { MemberRole, SaleRecord } from "@/lib/types";

export function SalesHistoryCard({
  sales,
  role,
  onPrint,
  onReturn,
  onVoid,
}: {
  sales: SaleRecord[];
  role: MemberRole;
  onPrint: (sale: SaleRecord) => void;
  onReturn: (sale: SaleRecord) => void;
  onVoid: (saleId: string) => Promise<void>;
}) {
  const canMutateSales = role === "OWNER" || role === "MANAGER";

  const handleExportCsv = () => {
    const header = "Invoice #,Date,Method,Channel,Status,Subtotal,Discount,Total NPR,Cash,QR,Credit\n";
    const body = sales
      .map(
        (s) =>
          `${s.invoiceNumber},${s.createdAt},${s.paymentMethod},${s.source},${s.status},${s.subtotal},${s.discount},${s.totalAmount},${s.cashAmount},${s.digitalAmount},${s.creditAmount}`,
      )
      .join("\n");
    const blob = new Blob([header + body], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pasalos-sales-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
        <h3 className="text-sm font-semibold text-slate-900">Recent Invoices &amp; Receipts</h3>
        {sales.length > 0 && (
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-5 py-3">Bill #</th>
              <th className="px-4 py-3">Method / Channel</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Total NPR</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {sales.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-slate-500">
                  No completed sales recorded yet.
                </td>
              </tr>
            ) : (
              sales.slice(0, 20).map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/80">
                  <td className="px-5 py-3 font-medium tabular-nums text-slate-900">
                    #{s.invoiceNumber}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {s.paymentMethod} • {s.source}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                        s.status === "VOIDED"
                          ? "border-rose-200 bg-rose-50 text-rose-700"
                          : "border-emerald-200 bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {s.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                    {Number(s.totalAmount).toFixed(2)}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <div className="inline-flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => onPrint(s)}
                        aria-label="Print Estimate"
                        title="Print Estimate"
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      >
                        <Printer className="h-3.5 w-3.5" />
                      </button>
                      {canMutateSales && s.status === "COMPLETED" && (
                        <>
                          <button
                            type="button"
                            onClick={() => onReturn(s)}
                            aria-label="Return Selected Items"
                            title="Return Selected Items"
                            className="rounded-lg border border-amber-200 bg-amber-50 p-1.5 text-amber-800 hover:bg-amber-100"
                          >
                            <RotateCw className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void onVoid(s.id)}
                            aria-label="Atomic Void Sale"
                            title="Atomic Void Sale"
                            className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
