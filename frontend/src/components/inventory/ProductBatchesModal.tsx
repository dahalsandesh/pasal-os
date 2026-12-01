"use client";

/**
 * Pharmacy FEFO batch inspector displaying batch numbers, remaining stock, and expiry status.
 */
import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import type { BatchItem, ProductItem } from "@/lib/types";

export function ProductBatchesModal({
  product,
  onClose,
}: {
  product: ProductItem;
  onClose: () => void;
}) {
  const [batches, setBatches] = useState<BatchItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void apiFetch<{ batches: BatchItem[] }>(`/products/${product.id}/batches/`)
      .then((res) => setBatches(res.batches))
      .finally(() => setLoading(false));
  }, [product.id]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-md rounded-2xl border border-[#2b3444] bg-[#161b22] p-5 shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white">{product.name}</h3>
            <p className="text-[11px] text-[#9aa5b5]">FEFO Deduction Order (Earliest Non-Expired)</p>
          </div>
          <button type="button" onClick={onClose} className="text-[#9aa5b5] hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        {loading ? (
          <p className="py-6 text-center text-xs text-[#9aa5b5]">Loading batches...</p>
        ) : batches.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#9aa5b5]">No batch records logged.</p>
        ) : (
          <div className="space-y-2 text-xs">
            {batches.map((b) => {
              const expired = new Date(b.expiryDate) < new Date();
              return (
                <div
                  key={b.id}
                  className="flex items-center justify-between rounded-xl bg-[#1d232d] px-3 py-2"
                >
                  <div>
                    <div className="font-mono font-bold text-white">{b.batchNumber}</div>
                    <div className={expired ? "text-rose-400" : "text-[#9aa5b5]"}>
                      Exp: {new Date(b.expiryDate).toLocaleDateString()}{" "}
                      {expired ? "(EXPIRED)" : ""}
                    </div>
                  </div>
                  <div className="font-mono font-bold text-emerald-400">
                    Qty {Number(b.quantityRemaining)}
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
