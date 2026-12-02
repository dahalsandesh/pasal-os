"use client";

/**
 * Settlement modal for Customer Udharo collections and Supplier Sahuji payables.
 */
import { X } from "lucide-react";
import { useState } from "react";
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
        kind === "customer" ? "Udharo collected" : "Supplier paid",
        `${partyName} settled NPR ${amount} via ${paymentMethod === "CASH" ? "Cash" : "QR"}`,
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              {kind === "customer" ? "Collect Customer Udharo" : "Pay Supplier Sahuji"}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {partyName} • Due: <span className="font-mono font-semibold">NPR {currentBalance}</span>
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

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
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
            <label className="mb-1 block font-medium text-slate-700">Payment Mode</label>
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
            <label className="mb-1 block font-medium text-slate-700">Note (Optional)</label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Receipt or cheque reference"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
            />
          </div>
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
              {error}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#0f766e] px-4 py-2 font-semibold text-white hover:bg-[#115e59] disabled:opacity-50"
            >
              {saving ? "Recording..." : "Confirm Payment"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
