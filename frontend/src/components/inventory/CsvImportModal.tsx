"use client";

/**
 * Bulk CSV catalog uploader validating comma-separated product rows via /products/import-csv/.
 */
import { Upload, X } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/components/ui/ToastProvider";
import { apiFetch } from "@/lib/api-client";

const SAMPLE_CSV =
  "sku,barcode,name,category,costPrice,sellingPrice,totalStock,baseUnit\nSKU-101,8901491101837,Wai Wai Quick 75g,Snacks,19,25,60,pcs";

export function CsvImportModal({
  onImported,
  onClose,
}: {
  onImported: () => void;
  onClose: () => void;
}) {
  const { notify } = useToast();
  const [csvText, setCsvText] = useState(SAMPLE_CSV);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await apiFetch("/products/import-csv/", {
        method: "POST",
        body: JSON.stringify({ csvText }),
      });
      notify("success", "CSV imported", "Catalog rows processed into inventory");
      onImported();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "CSV import failed";
      setError(msg);
      notify("error", "CSV import failed", msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Upload className="h-4 w-4 text-teal-700" />
              Import Products via CSV
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Paste comma-separated header and product rows below.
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

        <form onSubmit={handleImport} className="space-y-4 text-xs">
          <textarea
            rows={7}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 font-mono text-[11px] text-slate-900 outline-none focus:border-teal-600 focus:bg-white focus:ring-1 focus:ring-teal-600"
          />
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
              {error}
            </div>
          )}
          <div className="flex justify-end gap-2">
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
              {saving ? "Importing..." : "Run CSV Import"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
