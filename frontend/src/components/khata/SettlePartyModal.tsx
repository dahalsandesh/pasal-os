"use client";

/**
 * Settlement modal for Accounts Receivable (Customer receipts) and Accounts Payable (Supplier payments).
 */
import { useState } from "react";
import { ModalFrame } from "@/components/ui/ModalFrame";
import { useToast } from "@/components/ui/ToastProvider";
import { apiFetch } from "@/lib/api-client";

export function SettlePartyModal({
  kind,
  partyId,
  partyName,
  currentBalance,
  onSettled,
  onClose,
}: {
  kind: "customer" | "supplier";
  partyId: string;
  partyName: string;
  currentBalance: string;
  onSettled: () => void;
  onClose: () => void;
}) {
  const { notify } = useToast();
  const [amount, setAmount] = useState(currentBalance);
  const [paymentMethod, setPaymentMethod] = useState<"CASH" | "QR_DIGITAL">("CASH");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const endpoint =
      kind === "customer"
        ? `/customers/${partyId}/settle-udharo/`
        : `/suppliers/${partyId}/settle-payable/`;
    try {
      await apiFetch(endpoint, {
        method: "POST",
        body: JSON.stringify({ amount, paymentMethod, notes: notes.trim() || undefined }),
      });
      notify(
        "success",
        kind === "customer" ? "Customer payment recorded" : "Supplier payment recorded",
        `${partyName} settled NPR ${amount} via ${paymentMethod === "CASH" ? "Cash" : "Bank/QR"}`,
      );
      onSettled();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Settlement failed";
      setError(msg);
      notify("error", "Settlement failed", msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalFrame
      maxWidth="sm"
      title={kind === "customer" ? "Receive Customer Payment" : "Record Supplier Payment"}
      subtitle={`${partyName} • Balance: NPR ${currentBalance}`}
      footer={
        <div className="flex justify-end gap-2 text-xs">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-medium text-slate-700 hover:bg-slate-50">
            Cancel
          </button>
          <button type="submit" form="settle-party-form" disabled={saving} className="rounded-lg bg-[#0f766e] px-4 py-2 font-semibold text-white hover:bg-[#115e59] disabled:opacity-50">
            {saving ? "Recording..." : "Confirm Payment"}
          </button>
        </div>
      }
      onClose={onClose}
    >
      <form id="settle-party-form" onSubmit={handleSubmit} className="space-y-3.5 text-xs">
        <div>
          <label className="mb-1 block font-medium text-slate-700">Amount (NPR)</label>
          <input
            required
            type="number"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Amount (NPR)"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono tabular-nums text-slate-900 outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
          />
        </div>
        <div>
          <label className="mb-1 block font-medium text-slate-700">Payment Method</label>
          <select
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value as "CASH" | "QR_DIGITAL")}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
          >
            <option value="CASH">Cash Drawer</option>
            <option value="QR_DIGITAL">Fonepay / Bank QR</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block font-medium text-slate-700">Reference Note (Optional)</label>
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Receipt, bank ref, or cheque #"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
          />
        </div>
        {error && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">{error}</div>}
      </form>
    </ModalFrame>
  );
}
