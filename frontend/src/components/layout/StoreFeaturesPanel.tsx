"use client";

/**
 * Progressive-disclosure module toggle panel keeping PasalOS clean and uncluttered for
 * everyday shops while letting Pharmacies, Wholesalers, and Teams unlock advanced workflows.
 */
import { SlidersHorizontal } from "lucide-react";

export function StoreFeaturesPanel({
  simpleMode,
  enableWholesale,
  enableBatchExpiry,
  enableStaffRoles,
  onSimpleMode,
  onEnableWholesale,
  onEnableBatchExpiry,
  onEnableStaffRoles,
}: {
  simpleMode: boolean;
  enableWholesale: boolean;
  enableBatchExpiry: boolean;
  enableStaffRoles: boolean;
  onSimpleMode: (v: boolean) => void;
  onEnableWholesale: (v: boolean) => void;
  onEnableBatchExpiry: (v: boolean) => void;
  onEnableStaffRoles: (v: boolean) => void;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs">
      <div className="mb-2.5 flex items-center gap-1.5 font-semibold text-slate-800">
        <SlidersHorizontal className="h-4 w-4 text-teal-700" />
        Interface Simplicity &amp; Shop Modules
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="flex items-start gap-2 rounded-lg border border-slate-200 bg-white p-2.5 text-slate-700">
          <input
            type="checkbox"
            checked={simpleMode}
            onChange={(e) => onSimpleMode(e.target.checked)}
            className="mt-0.5 accent-teal-700"
          />
          <span>
            <span className="block font-semibold text-slate-900">Simple Mode (Recommended)</span>
            <span className="text-[11px] text-slate-500">Hides advanced audit/CSV/VAT options until needed</span>
          </span>
        </label>

        <label className="flex items-start gap-2 rounded-lg border border-slate-200 bg-white p-2.5 text-slate-700">
          <input
            type="checkbox"
            checked={enableWholesale}
            onChange={(e) => onEnableWholesale(e.target.checked)}
            className="mt-0.5 accent-teal-700"
          />
          <span>
            <span className="block font-semibold text-slate-900">Retail &amp; Wholesale Tiers</span>
            <span className="text-[11px] text-slate-500">Shows Wholesale rates &amp; variants in POS</span>
          </span>
        </label>

        <label className="flex items-start gap-2 rounded-lg border border-slate-200 bg-white p-2.5 text-slate-700">
          <input
            type="checkbox"
            checked={enableBatchExpiry}
            onChange={(e) => onEnableBatchExpiry(e.target.checked)}
            className="mt-0.5 accent-teal-700"
          />
          <span>
            <span className="block font-semibold text-slate-900">Pharmacy Batch &amp; FEFO Expiry</span>
            <span className="text-[11px] text-slate-500">Tracks batches, 30/90d expiry &amp; composition</span>
          </span>
        </label>

        <label className="flex items-start gap-2 rounded-lg border border-slate-200 bg-white p-2.5 text-slate-700">
          <input
            type="checkbox"
            checked={enableStaffRoles}
            onChange={(e) => onEnableStaffRoles(e.target.checked)}
            className="mt-0.5 accent-teal-700"
          />
          <span>
            <span className="block font-semibold text-slate-900">Multi-Staff Team Accounts</span>
            <span className="text-[11px] text-slate-500">Manage Cashier, Manager &amp; Accountant logins</span>
          </span>
        </label>
      </div>
    </div>
  );
}
