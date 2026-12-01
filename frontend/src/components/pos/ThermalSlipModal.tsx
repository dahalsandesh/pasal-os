"use client";

/**
 * Print-ready 58mm / 80mm thermal estimate slip displaying Bikram Sambat + AD
 * dual dates, payment split, disclaimer, and subtle PasalOS branding.
 */
import { Printer, X } from "lucide-react";
import { useState } from "react";
import { adToBsParts } from "@/lib/bs-date";
import type { SaleRecord, StoreSummary } from "@/lib/types";

export function ThermalSlipModal({
  sale,
  store,
  onClose,
}: {
  sale: SaleRecord;
  store: StoreSummary;
  onClose: () => void;
}) {
  const [paperWidth, setPaperWidth] = useState<"58mm" | "80mm">("80mm");
  const dualDate = adToBsParts(sale.createdAt);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="flex max-h-[90vh] w-full max-w-md flex-col rounded-2xl border border-[#2b3444] bg-[#161b22] p-4 shadow-2xl">
        <div className="no-print mb-3 flex items-center justify-between border-b border-[#2b3444] pb-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPaperWidth("58mm")}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                paperWidth === "58mm" ? "bg-emerald-500 text-black" : "bg-[#1d232d] text-[#9aa5b5]"
              }`}
            >
              58mm Roll
            </button>
            <button
              onClick={() => setPaperWidth("80mm")}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                paperWidth === "80mm" ? "bg-emerald-500 text-black" : "bg-[#1d232d] text-[#9aa5b5]"
              }`}
            >
              80mm Roll
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-black"
            >
              <Printer className="h-3.5 w-3.5" />
              Print Slip
            </button>
            <button
              onClick={onClose}
              className="rounded-lg border border-[#2b3444] p-1.5 text-[#9aa5b5] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto">
          <div
            className="thermal-slip mx-auto rounded-lg bg-white p-4 font-mono text-[12px] text-black"
            style={{ maxWidth: paperWidth === "58mm" ? "230px" : "310px" }}
          >
            <div className="border-b border-dashed border-gray-400 pb-2 text-center">
              <div className="text-sm font-bold uppercase">{store.storeName}</div>
              <div>Estimate Slip #{sale.invoiceNumber}</div>
              {store.useBsDates && <div>{dualDate.bsFormatted}</div>}
              <div className="text-[11px] text-gray-600">{dualDate.adFormatted}</div>
              {sale.customer && <div>Customer: {sale.customer.name}</div>}
            </div>

            <table className="my-2 w-full text-[11px]">
              <thead>
                <tr className="border-b border-dashed border-gray-400 text-left">
                  <th className="py-1">Item</th>
                  <th className="py-1 text-right">Qty</th>
                  <th className="py-1 text-right">Amt</th>
                </tr>
              </thead>
              <tbody>
                {sale.items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-0.5 pr-1">{item.productName}</td>
                    <td className="py-0.5 text-right">{Number(item.quantity)}</td>
                    <td className="py-0.5 text-right">{Number(item.lineTotal).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="space-y-0.5 border-t border-dashed border-gray-400 pt-2 text-[11px]">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>NPR {Number(sale.subtotal).toFixed(2)}</span>
              </div>
              {Number(sale.discount) > 0 && (
                <div className="flex justify-between">
                  <span>Discount</span>
                  <span>-{Number(sale.discount).toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-xs font-bold">
                <span>TOTAL</span>
                <span>NPR {Number(sale.totalAmount).toFixed(2)}</span>
              </div>
              <div className="pt-1 text-[10px] text-gray-700">Payment: {sale.paymentMethod}</div>
            </div>

            <div className="mt-3 border-t border-dashed border-gray-400 pt-2 text-center text-[10px] text-gray-600">
              <div>{store.taxDisclaimer}</div>
              <div className="mt-1 font-semibold">Powered by PasalOS · Sandesh Dahal</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
