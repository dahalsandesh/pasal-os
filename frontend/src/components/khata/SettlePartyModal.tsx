"use client";

/**
 * Settlement modal for Customer Udharo collections and Supplier Sahuji payables.
 */
import { X } from "lucide-react";
import { useState } from "react";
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
      onSettled();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Settlement failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-sm rounded-2xl border border-[#2b3444] bg-[#161b22] p-5 shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white">
              {kind === "customer" ? "Collect Customer Udharo" : "Pay Supplier Sahuji"}
            </h3>
            <p className="text-xs text-[#9aa5b5]">
              {partyName} • Due: NPR {currentBalance}
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-[#9aa5b5] hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <input
            required
            type="number"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Amount (NPR)"
            className="w-full rounded-xl border border-[#2b3444] bg-[#1d232d] px-3 py-2 font-mono text-white"
          />
          <select
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value as "CASH" | "QR_DIGITAL")}
            className="w-full rounded-xl border border-[#2b3444] bg-[#1d232d] px-3 py-2 text-white"
          >
            <option value="CASH">Cash Drawer</option>
            <option value="QR_DIGITAL">Fonepay / Bank QR</option>
          </select>
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Receipt note (Optional)"
            className="w-full rounded-xl border border-[#2b3444] bg-[#1d232d] px-3 py-2 text-white"
          />
          {error && <div className="text-rose-400">{error}</div>}
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-emerald-500 py-2.5 font-bold text-black"
          >
            {saving ? "Recording..." : "Confirm Payment"}
          </button>
        </form>
      </div>
    </div>
  );
}
