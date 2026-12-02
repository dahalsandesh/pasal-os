"use client";

/**
 * Clean 58mm / 80mm thermal estimate slip preview & print dialog showing dual
 * Bikram Sambat + AD timestamps, line breakdown, tender split, and disclaimer.
 */
import { MessageCircle, Printer, X } from "lucide-react";
import { useState } from "react";
import { QrCodeGraphic } from "@/components/ui/CodeGraphics";
import { adToBsParts } from "@/lib/bs-date";
import { useLocale } from "@/lib/i18n";
import { buildDynamicPaymentQrPayload } from "@/lib/qr-barcode";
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
  const { t } = useLocale();
  const [paperWidth, setPaperWidth] = useState<"58mm" | "80mm">("80mm");
  const dualDate = adToBsParts(sale.createdAt);
  const grandTotal = Number(sale.totalAmount);
  const vatTaxable = grandTotal / 1.13;
  const vatAmount = grandTotal - vatTaxable;
  const whatsappText = [
    `*${store.storeName}* (${store.vatEnabled ? "Tax Invoice" : "Estimate"} #${sale.invoiceNumber})`,
    ...sale.items.map((i) => `- ${i.productName} x${Number(i.quantity)} = NPR ${Number(i.lineTotal).toFixed(0)}`),
    `*Total: NPR ${grandTotal.toFixed(2)}* (${sale.paymentMethod})`,
    store.receiptFooter || "Thank you!",
  ].join("\n");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-md flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="no-print mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-1.5">
            {(["58mm", "80mm"] as const).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setPaperWidth(w)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  paperWidth === w
                    ? "bg-teal-700 text-white"
                    : "border border-slate-200 bg-slate-50 text-slate-600"
                }`}
              >
                {w} Roll
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(whatsappText)}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              WhatsApp
            </a>
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
            >
              <Printer className="h-3.5 w-3.5" />
              Print Slip
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close slip preview"
              className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto rounded-xl bg-slate-100 p-4">
          <div
            className="thermal-slip mx-auto rounded-lg border border-slate-200 bg-white p-4 font-mono text-[12px] text-slate-900 shadow-xs"
            style={{ maxWidth: paperWidth === "58mm" ? "230px" : "310px" }}
          >
            <div className="border-b border-dashed border-slate-300 pb-2 text-center">
              <div className="text-sm font-bold uppercase">{store.storeName}</div>
              {store.panNumber && <div className="text-[10px]">PAN: {store.panNumber}</div>}
              <div>
                {store.vatEnabled ? t("tax_invoice") : t("estimate_slip")} #{sale.invoiceNumber}
              </div>
              {store.useBsDates && <div>{dualDate.bsFormatted}</div>}
              <div className="text-[11px] text-slate-600">{dualDate.adFormatted}</div>
              {sale.customer && <div>Customer: {sale.customer.name}</div>}
            </div>

            <table className="my-2 w-full text-[11px]">
              <thead>
                <tr className="border-b border-dashed border-slate-300 text-left">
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

            <div className="space-y-0.5 border-t border-dashed border-slate-300 pt-2 text-[11px]">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>NPR {Number(sale.subtotal).toFixed(2)}</span>
              </div>
              {Number(sale.discount) > 0 && (
                <div className="flex justify-between">
                  <span>Discount</span>
                  <span>-NPR {Number(sale.discount).toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-xs font-bold">
                <span>{t("grand_total")}</span>
                <span>NPR {grandTotal.toFixed(2)}</span>
              </div>
              {store.vatEnabled && (
                <div className="flex justify-between text-[10px] text-slate-600">
                  <span>Taxable: {vatTaxable.toFixed(2)}</span>
                  <span>13% VAT: {vatAmount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-[10px] text-slate-600">
                <span>Payment ({sale.paymentMethod})</span>
                <span>
                  C:{Number(sale.cashAmount)} Q:{Number(sale.digitalAmount)} U:{Number(sale.creditAmount)}
                </span>
              </div>
            </div>

            <div className="mt-3 border-t border-dashed border-slate-300 pt-2 text-center text-[10px] text-slate-600">
              {Number(sale.digitalAmount) > 0 && (
                <div className="my-2 flex flex-col items-center">
                  <QrCodeGraphic
                    value={buildDynamicPaymentQrPayload({
                      storeName: store.bankAccountName || store.storeName,
                      merchantCode: store.qrMerchantCode,
                      providerLabel: store.qrProviderLabel,
                      bankAccountNumber: store.bankAccountNumber,
                      autoFillRemarks: store.qrAutoFillRemarks ?? true,
                      amountNpr: Number(sale.digitalAmount),
                      reference: `INV-${sale.invoiceNumber}`,
                    })}
                    size={76}
                    label="Receipt Payment QR"
                  />
                  <span className="mt-1 text-[9px] text-slate-500">
                    {store.qrProviderLabel || "Fonepay / NepalQR"} Ref #{sale.invoiceNumber}
                  </span>
                </div>
              )}
              <p>{store.taxDisclaimer}</p>
              {store.receiptFooter && <p className="mt-1 text-slate-700">{store.receiptFooter}</p>}
              <p className="mt-1 font-semibold">Powered by PasalOS</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
