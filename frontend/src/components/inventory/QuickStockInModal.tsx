"use client";

/**
 * Purchase / Stock-In modal recording supplier invoice credit/cash totals and
 * creating Pharmacy FEFO expiry batches automatically when sector === "PHARMACY".
 */
import { X } from "lucide-react";
import { useState } from "react";
import { apiFetch } from "@/lib/api-client";
import type { PaymentMethod, ProductItem, StoreSector, SupplierItem } from "@/lib/types";

export function QuickStockInModal({
  sector,
  products,
  suppliers,
  onSuccess,
  onClose,
}: {
  sector: StoreSector;
  products: ProductItem[];
  suppliers: SupplierItem[];
  onSuccess: () => void;
  onClose: () => void;
}) {
  const [productId, setProductId] = useState(products[0]?.id ?? "");
  const [supplierId, setSupplierId] = useState("");
  const [quantity, setQuantity] = useState("10");
  const [unitCost, setUnitCost] = useState("0");
  const [paidAmount, setPaidAmount] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CREDIT_UDHARO");
  const [referenceNo, setReferenceNo] = useState("");
  const [batchNumber, setBatchNumber] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await apiFetch("/stock-in/", {
        method: "POST",
        body: JSON.stringify({
          supplierId: supplierId || null,
          referenceNo: referenceNo.trim() || undefined,
          paidAmount,
          paymentMethod,
          items: [
            {
              productId,
              quantity,
              unitCost,
              batchNumber: batchNumber.trim() || undefined,
              expiryDate: expiryDate || undefined,
            },
          ],
        }),
      });
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Stock-in failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-md rounded-2xl border border-[#2b3444] bg-[#161b22] p-5 shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">Record Stock-In / Purchase</h3>
          <button type="button" onClick={onClose} className="text-[#9aa5b5] hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <select
            required
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            className="w-full rounded-xl border border-[#2b3444] bg-[#1d232d] px-3 py-2 text-white"
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.sku})
              </option>
            ))}
          </select>

          <select
            value={supplierId}
            onChange={(e) => setSupplierId(e.target.value)}
            className="w-full rounded-xl border border-[#2b3444] bg-[#1d232d] px-3 py-2 text-white"
          >
            <option value="">No Supplier (Opening / Misc Stock)</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-2">
            <input
              required
              type="number"
              step="0.01"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="Quantity"
              className="rounded-xl border border-[#2b3444] bg-[#1d232d] px-3 py-2 text-white"
            />
            <input
              required
              type="number"
              step="0.01"
              value={unitCost}
              onChange={(e) => setUnitCost(e.target.value)}
              placeholder="Unit Cost (NPR)"
              className="rounded-xl border border-[#2b3444] bg-[#1d232d] px-3 py-2 text-white"
            />
            <input
              type="number"
              step="0.01"
              value={paidAmount}
              onChange={(e) => setPaidAmount(e.target.value)}
              placeholder="Paid Now (NPR)"
              className="rounded-xl border border-[#2b3444] bg-[#1d232d] px-3 py-2 text-white"
            />
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              className="rounded-xl border border-[#2b3444] bg-[#1d232d] px-3 py-2 text-white"
            >
              <option value="CREDIT_UDHARO">Balance Due (Khata)</option>
              <option value="CASH">Cash Paid</option>
              <option value="QR_DIGITAL">Bank / QR Paid</option>
            </select>
          </div>

          <input
            value={referenceNo}
            onChange={(e) => setReferenceNo(e.target.value)}
            placeholder="Supplier Bill No (Optional)"
            className="w-full rounded-xl border border-[#2b3444] bg-[#1d232d] px-3 py-2 text-white"
          />

          {sector === "PHARMACY" && (
            <div className="grid grid-cols-2 gap-2 rounded-xl border border-sky-500/30 bg-sky-500/5 p-2.5">
              <input
                required
                value={batchNumber}
                onChange={(e) => setBatchNumber(e.target.value)}
                placeholder="Batch #"
                className="rounded-lg border border-[#2b3444] bg-[#1d232d] px-2.5 py-1.5 text-white"
              />
              <input
                required
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="rounded-lg border border-[#2b3444] bg-[#1d232d] px-2.5 py-1.5 text-white"
              />
            </div>
          )}

          {error && <div className="text-rose-400">{error}</div>}

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-emerald-500 py-2.5 font-bold text-black hover:bg-emerald-400 disabled:opacity-50"
          >
            {saving ? "Recording..." : "Add Stock"}
          </button>
        </form>
      </div>
    </div>
  );
}
