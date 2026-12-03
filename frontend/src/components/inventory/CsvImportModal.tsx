"use client";

/**
 * Bulk CSV catalog uploader supporting .csv file uploads, downloadable sample template,
 * unbarcoded items, and comma-separated paste import via /products/import-csv/.
 */
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import { useState } from "react";
import { ModalFrame } from "@/components/ui/ModalFrame";
import { useToast } from "@/components/ui/ToastProvider";
import { apiFetch, broadcastStoreChange } from "@/lib/api-client";

const SAMPLE_CSV =
  "sku,barcode,name,category,costPrice,sellingPrice,totalStock,baseUnit\n" +
  "SKU-101,8901491101837,Wai Wai Quick 75g,Snacks,19,25,60,pcs\n" +
  "SKU-102,,Jira Masino Rice Loose,Grains,78,95,40,kg";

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

  const handleFilePick = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
    notify("info", "CSV loaded", `${file.name} ready to import`);
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob([SAMPLE_CSV], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "pasalos-products-template.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await apiFetch<{ imported: number }>("/products/import-csv/", {
        method: "POST",
        body: JSON.stringify({ csvText }),
      });
      broadcastStoreChange("INVENTORY");
      notify("success", "CSV imported", `${res.imported} item(s) saved to inventory`);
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
    <ModalFrame
      maxWidth="lg"
      title={
        <>
          <Upload className="h-4 w-4 text-teal-700" />
          <span>Upload CSV / Catalog Sheet</span>
        </>
      }
      subtitle="Leave barcode empty for loose goods — link barcodes anytime later."
      footer={
        <div className="flex justify-end gap-2 text-xs">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-medium text-slate-700 hover:bg-slate-50">
            Cancel
          </button>
          <button type="submit" form="csv-import-form" disabled={saving} className="rounded-lg bg-[#0f766e] px-4 py-2 font-semibold text-white hover:bg-[#115e59] disabled:opacity-50">
            {saving ? "Importing..." : "Run CSV Import"}
          </button>
        </div>
      }
      onClose={onClose}
    >
      <form id="csv-import-form" onSubmit={handleImport} className="space-y-3.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-teal-200 bg-white px-3 py-1.5 font-semibold text-teal-800 hover:bg-teal-50">
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Choose .CSV File
              <input
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => void handleFilePick(e.target.files?.[0])}
              />
            </label>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="inline-flex items-center gap-1 text-slate-600 hover:text-teal-800"
            >
              <Download className="h-3.5 w-3.5" />
              Download Template
            </button>
          </div>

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
      </form>
    </ModalFrame>
  );
}
