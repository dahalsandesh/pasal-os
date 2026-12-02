"use client";

/**
 * Pharmacy FEFO batch inspector supporting batch expiry checks and clean
 * expired/damaged batch write-offs via /products/:id/adjust-stock/.
 */
import { Trash2, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useToast } from "@/components/ui/ToastProvider";
import { apiFetch } from "@/lib/api-client";
import type { BatchItem, ProductItem } from "@/lib/types";

export function ProductBatchesModal({
  product,
  canManage = false,
  onAdjusted,
  onClose,
}: {
  product: ProductItem;
  canManage?: boolean;
  onAdjusted?: () => void;
  onClose: () => void;
}) {
  const { notify } = useToast();
  const [batches, setBatches] = useState<BatchItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadBatches = useCallback(() => {
    setLoading(true);
    void apiFetch<{ batches: BatchItem[] }>(`/products/${product.id}/batches/`)
      .then((res) => setBatches(res.batches))
      .finally(() => setLoading(false));
  }, [product.id]);

  useEffect(() => {
    loadBatches();
  }, [loadBatches]);

  const handleWriteOff = async (batch: BatchItem, expired: boolean) => {
    const qty = Number(batch.quantityRemaining);
    if (qty <= 0) return;
    setBusyId(batch.id);
    try {
      await apiFetch(`/products/${product.id}/adjust-stock/`, {
        method: "POST",
        body: JSON.stringify({
          batchId: batch.id,
          quantity: qty,
          reason: expired ? "EXPIRED" : "DAMAGED",
          notes: `Batch ${batch.batchNumber} retired`,
        }),
      });
      notify(
        "warning",
        "Batch written off",
        `${qty} units from ${batch.batchNumber} marked ${expired ? "EXPIRED" : "DAMAGED"}`,
      );
      loadBatches();
      if (onAdjusted) onAdjusted();
    } catch (err) {
      notify("error", "Write-off failed", err instanceof Error ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900">{product.name}</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              FEFO Deduction Order (Earliest Non-Expired First)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {loading ? (
          <p className="py-8 text-center text-xs text-slate-500">Loading batches...</p>
        ) : batches.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">No batch records logged.</p>
        ) : (
          <div className="max-h-72 space-y-2.5 overflow-y-auto text-xs">
            {batches.map((b) => {
              const expired = new Date(b.expiryDate) < new Date();
              const remaining = Number(b.quantityRemaining);
              return (
                <div
                  key={b.id}
                  className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 ${
                    expired ? "border-rose-200 bg-rose-50/70" : "border-slate-200 bg-slate-50"
                  }`}
                >
                  <div>
                    <div className="font-mono font-semibold text-slate-900">{b.batchNumber}</div>
                    <div className={expired ? "font-medium text-rose-700" : "text-slate-500"}>
                      Exp: {new Date(b.expiryDate).toLocaleDateString()}
                      {expired ? " (Expired)" : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="font-mono font-bold tabular-nums text-teal-700">
                      Qty {remaining}
                    </div>
                    {canManage && remaining > 0 && (
                      <button
                        type="button"
                        disabled={busyId === b.id}
                        onClick={() => void handleWriteOff(b, expired)}
                        title={expired ? "Write off expired batch" : "Write off damaged batch"}
                        className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-white px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                      >
                        <Trash2 className="h-3 w-3" />
                        Write Off
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
