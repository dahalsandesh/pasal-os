"use client";

/**
 * Atomic partial item-return modal enabling Owner-approved selective item returns
 * on completed invoices without voiding the entire transaction.
 */
import { RotateCw } from "lucide-react";
import { useState } from "react";
import { ModalFrame } from "@/components/ui/ModalFrame";
import { useToast } from "@/components/ui/ToastProvider";
import { apiFetch } from "@/lib/api-client";
import type { SaleRecord } from "@/lib/types";

export function PartialReturnModal({
  sale,
  onReturned,
  onClose,
}: {
  sale: SaleRecord;
  onReturned: () => void;
  onClose: () => void;
}) {
  const { notify } = useToast();
  const [qtys, setQtys] = useState<Record<string, string>>({});
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const selectedItems = sale.items
    .map((item) => ({
      item,
      qty: Number.parseFloat(qtys[item.id] || "0") || 0,
    }))
    .filter((x) => x.qty > 0);

  const estimatedRefund = selectedItems.reduce(
    (sum, x) => sum + x.qty * Number(x.item.unitPrice),
    0,
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedItems.length === 0) return;
    setBusy(true);
    try {
      const res = await apiFetch<{ refundAmount: string }>(`/sales/${sale.id}/return-items/`, {
        method: "POST",
        body: JSON.stringify({
          items: selectedItems.map((x) => ({ saleItemId: x.item.id, quantity: x.qty })),
          reason: reason.trim() || undefined,
        }),
      });
      notify("warning", `Partial return saved (#${sale.invoiceNumber})`, `Refund: NPR ${res.refundAmount}`);
      onReturned();
    } catch (err) {
      notify("error", "Return failed", err instanceof Error ? err.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalFrame
      maxWidth="md"
      title={
        <>
          <RotateCw className="h-4 w-4 text-teal-700" />
          <span>Return Items — Bill #{sale.invoiceNumber}</span>
        </>
      }
      subtitle="Restores stock & adjusts customer receivable balance proportionally"
      closeLabel="Close return modal"
      footer={
        <div className="flex justify-end gap-2 text-xs">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-medium text-slate-700 hover:bg-slate-50">
            Cancel
          </button>
          <button type="submit" form="partial-return-form" disabled={busy || selectedItems.length === 0} className="rounded-lg bg-[#0f766e] px-4 py-2 font-semibold text-white hover:bg-[#115e59] disabled:opacity-50">
            {busy ? "Processing..." : "Confirm Return"}
          </button>
        </div>
      }
      onClose={onClose}
    >
      <form id="partial-return-form" onSubmit={handleSubmit} className="space-y-3 text-xs">
        <div className="space-y-2">
            {sale.items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium text-slate-900">{item.productName}</div>
                  <div className="text-[11px] tabular-nums text-slate-500">
                    Sold {Number(item.quantity)} @ NPR {Number(item.unitPrice).toFixed(2)}
                  </div>
                </div>
                <input
                  type="number"
                  min="0"
                  max={Number(item.quantity)}
                  step="0.01"
                  value={qtys[item.id] ?? ""}
                  onChange={(e) => setQtys((prev) => ({ ...prev, [item.id]: e.target.value }))}
                  placeholder="0"
                  className="w-20 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-right tabular-nums text-slate-900 outline-none focus:border-teal-600"
                />
              </div>
            ))}
          </div>

          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Return reason (Optional)"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-teal-600"
          />

          <div className="flex items-center justify-between rounded-lg bg-teal-50 px-3.5 py-2 font-semibold text-teal-900">
            <span>Estimated Adjustment</span>
            <span className="tabular-nums">NPR {estimatedRefund.toFixed(2)}</span>
          </div>
      </form>
    </ModalFrame>
  );
}
