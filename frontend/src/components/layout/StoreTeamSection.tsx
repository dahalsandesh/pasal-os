"use client";

/**
 * Team roster display & staff invitation panel inside Store Settings supporting
 * Owner, Manager, Cashier, Inventory, and Accountant roles.
 */
import { UserPlus } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/components/ui/ToastProvider";
import { apiFetch } from "@/lib/api-client";
import type { MemberRole, StoreSettingsResponse } from "@/lib/types";

const INPUT_CLS =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600";

export function StoreTeamSection({
  members,
  onAdded,
}: {
  members: StoreSettingsResponse["members"];
  onAdded: () => void;
}) {
  const { notify } = useToast();
  const [staffEmail, setStaffEmail] = useState("");
  const [staffName, setStaffName] = useState("");
  const [staffPassword, setStaffPassword] = useState("");
  const [staffRole, setStaffRole] = useState<MemberRole>("CASHIER");

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/store/members/", {
        method: "POST",
        body: JSON.stringify({
          email: staffEmail.trim(),
          name: staffName.trim(),
          password: staffPassword,
          role: staffRole,
        }),
      });
      notify("success", "Staff member added", `${staffEmail.trim()} (${staffRole})`);
      setStaffEmail("");
      setStaffName("");
      setStaffPassword("");
      onAdded();
    } catch (err) {
      notify("error", "Could not add staff", err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <div className="mt-6 border-t border-slate-200 pt-5 text-xs">
      <div className="mb-3 flex items-center gap-1.5 font-semibold text-slate-900">
        <UserPlus className="h-4 w-4 text-teal-700" />
        Store Team ({members.length})
      </div>
      {members.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2">
          {members.map((m) => (
            <span
              key={m.id}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-700"
            >
              {m.user.name} <span className="font-semibold text-teal-700">({m.role})</span>
            </span>
          ))}
        </div>
      )}
      <form onSubmit={handleAddStaff} className="grid gap-2 sm:grid-cols-4">
        <input required type="email" value={staffEmail} onChange={(e) => setStaffEmail(e.target.value)} placeholder="Staff email" className={INPUT_CLS} />
        <input required value={staffName} onChange={(e) => setStaffName(e.target.value)} placeholder="Name" className={INPUT_CLS} />
        <input required type="password" minLength={6} value={staffPassword} onChange={(e) => setStaffPassword(e.target.value)} placeholder="Password" className={INPUT_CLS} />
        <div className="flex gap-1.5">
          <select value={staffRole} onChange={(e) => setStaffRole(e.target.value as MemberRole)} className={INPUT_CLS}>
            <option value="CASHIER">Cashier (POS &amp; Shifts)</option>
            <option value="INVENTORY">Inventory (Stock &amp; Batches)</option>
            <option value="ACCOUNTANT">Accountant (Reports &amp; Audit)</option>
            <option value="MANAGER">Manager (Full Ops)</option>
            <option value="OWNER">Owner</option>
          </select>
          <button type="submit" className="shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold text-slate-800 hover:bg-slate-50">
            Add
          </button>
        </div>
      </form>
    </div>
  );
}
