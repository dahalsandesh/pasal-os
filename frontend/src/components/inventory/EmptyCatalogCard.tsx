"use client";

/**
 * Day-1 shopkeeper onboarding card shown when a new store starts with zero products,
 * offering 1-click sector starter seeding, CSV file upload, or manual item setup.
 */
import { PackagePlus, Sparkles, Upload } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/components/ui/ToastProvider";
import { apiFetch, broadcastStoreChange } from "@/lib/api-client";
import type { StoreSector } from "@/lib/types";

export function EmptyCatalogCard({
  sector,
  canManage,
  onSeeded,
  onOpenCsv,
  onOpenAdd,
}: {
  sector: StoreSector;
  canManage: boolean;
  onSeeded: () => void;
  onOpenCsv?: () => void;
  onOpenAdd?: () => void;
}) {
  const { notify } = useToast();
  const [seeding, setSeeding] = useState(false);

  const handleSeedStarter = async () => {
    setSeeding(true);
    try {
      const res = await apiFetch<{ created: number; skipped: number }>("/products/seed-starter/", {
        method: "POST",
      });
      broadcastStoreChange("INVENTORY");
      notify(
        "success",
        "Starter items loaded",
        `Added ${res.created} sample ${sector.toLowerCase()} items with stock & barcodes.`,
      );
      onSeeded();
    } catch (err) {
      notify("error", "Starter load failed", err instanceof Error ? err.message : undefined);
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="rounded-2xl border border-dashed border-teal-300 bg-teal-50/40 p-6 text-center shadow-xs">
      <div className="mx-auto max-w-lg space-y-2">
        <h3 className="text-sm font-bold text-slate-900">Your store catalog is empty</h3>
        <p className="text-xs text-slate-600">
          {canManage
            ? "Load Nepal starter items (includes unbarcoded local items you can link later), upload a CSV spreadsheet, or scan/add your first item."
            : "Ask an Owner, Manager, or Inventory staff member to load starter items or add products."}
        </p>
      </div>

      {canManage && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5 text-xs">
          <button
            type="button"
            disabled={seeding}
            onClick={() => void handleSeedStarter()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f766e] px-4 py-2 font-semibold text-white shadow-xs hover:bg-[#115e59] disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {seeding ? "Loading Starter..." : `Load Sample ${sector} Items`}
          </button>
          {onOpenCsv && (
            <button
              type="button"
              onClick={onOpenCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Upload className="h-3.5 w-3.5 text-teal-700" />
              Upload CSV File
            </button>
          )}
          {onOpenAdd && (
            <button
              type="button"
              onClick={onOpenAdd}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
            >
              <PackagePlus className="h-3.5 w-3.5 text-slate-600" />
              Add Manually
            </button>
          )}
        </div>
      )}
    </div>
  );
}
