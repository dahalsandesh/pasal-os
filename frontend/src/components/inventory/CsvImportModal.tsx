"use client";

/**
 * Bulk CSV catalog uploader validating comma-separated product rows via /products/import-csv/.
 */
import { Upload, X } from "lucide-react";
import { useState } from "react";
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
      onImported();
    } catch (err) {
      setError(err instanceof Error ? err.message : "CSV import failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-[#2b3444] bg-[#161b22] p-5 shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-bold text-white">
            <Upload className="h-4 w-4 text-emerald-400" />
            Import Products via CSV
          </h3>
          <button type="button" onClick={onClose} className="text-[#9aa5b5] hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleImport} className="space-y-3 text-xs">
          <textarea
            rows={7}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full rounded-xl border border-[#2b3444] bg-[#1d232d] p-3 font-mono text-[11px] text-white"
          />
          {error && <div className="text-rose-400">{error}</div>}
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-emerald-500 py-2.5 font-bold text-black"
          >
            {saving ? "Importing..." : "Run CSV Import"}
          </button>
        </form>
      </div>
    </div>
  );
}
