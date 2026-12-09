"use client";

import { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
  X,
} from "lucide-react";
import {
  generateTemplateCsv,
  parseGradesCsv,
  type CsvFormat,
} from "@/lib/csv";

interface CsvImportModalProps {
  isImporting: boolean;
  onClose: () => void;
  onImport: (csvText: string) => Promise<void>;
}

const FORMAT_BADGE_MAP: Record<
  CsvFormat,
  { label: string; desc: string; style: string }
> = {
  LONG: {
    label: "LONG FORMAT",
    desc: "1 baris per mata pelajaran per semester",
    style: "border-indigo-200 bg-indigo-50 text-indigo-700",
  },
  WIDE: {
    label: "WIDE FORMAT",
    desc: "Kolom mata pelajaran melebar per semester",
    style: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  SUMMARY: {
    label: "SUMMARY FORMAT",
    desc: "Ringkasan rerata S1–S5 per siswa",
    style: "border-sky-200 bg-sky-50 text-sky-700",
  },
  UNKNOWN: {
    label: "TIDAK DIKENALI",
    desc: "Header CSV belum sesuai template",
    style: "border-rose-200 bg-rose-50 text-rose-700",
  },
};

export function triggerCsvDownload(filename: string, content: string): void {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function CsvImportModal({
  isImporting,
  onClose,
  onImport,
}: CsvImportModalProps) {
  const [csvText, setCsvText] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const preview = useMemo(() => {
    if (!csvText.trim()) return null;
    return parseGradesCsv(csvText);
  }, [csvText]);

  const totalGradesCount = useMemo(() => {
    if (!preview) return 0;
    return preview.students.reduce((acc, s) => acc + s.subjectGrades.length, 0);
  }, [preview]);

  const handleFile = async (file: File) => {
    const text = await file.text();
    setCsvText(text);
    setFileName(file.name);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await handleFile(file);
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await handleFile(file);
    }
  };

  const handleDownloadTemplate = (format: "LONG" | "WIDE" | "SUMMARY") => {
    const content = generateTemplateCsv(format);
    triggerCsvDownload(
      `template_nilai_snpmb_${format.toLowerCase()}.csv`,
      content
    );
  };

  const canImport =
    Boolean(preview) &&
    preview?.format !== "UNKNOWN" &&
    (preview?.students.length ?? 0) > 0 &&
    !isImporting;

  const handleSubmit = async () => {
    if (!canImport) return;
    await onImport(csvText);
  };

  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="animate-modal-in flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-premium"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 bg-slate-900 px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/30">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold tracking-tight">
                Import Nilai Rapor CSV (Auto-Detect 3 Format)
              </h3>
              <p className="mt-0.5 text-xs text-slate-300">
                Mendukung format Long (per mapel), Wide (kolom mapel), dan
                Summary (rerata S1–S5).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* Template downloads */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3">
            <span className="text-xs font-semibold text-slate-600">
              Unduh contoh template CSV:
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {(["LONG", "WIDE", "SUMMARY"] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => handleDownloadTemplate(fmt)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                >
                  <Download className="h-3 w-3" />
                  Template {fmt === "LONG" ? "Long" : fmt === "WIDE" ? "Wide" : "Summary"}
                </button>
              ))}
            </div>
          </div>

          {/* Drag & Drop Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer rounded-2xl border-2 border-dashed p-6 text-center transition ${
              isDragging
                ? "border-indigo-500 bg-indigo-50/60"
                : "border-slate-300 bg-slate-50/50 hover:border-indigo-400 hover:bg-indigo-50/30"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              className="hidden"
            />
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200">
              <Upload className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-bold text-slate-800">
              {fileName
                ? `File terpilih: ${fileName}`
                : "Seret & lepas file CSV di sini, atau klik untuk memilih"}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Mendukung pemisah koma (,) maupun titik koma (;) dari Microsoft
              Excel
            </p>
          </div>

          {/* Direct Paste Textarea */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="csv-paste-input"
                className="text-xs font-semibold text-slate-700"
              >
                Atau tempel (paste) isi CSV secara langsung:
              </label>
              {csvText && (
                <button
                  type="button"
                  onClick={() => {
                    setCsvText("");
                    setFileName(null);
                  }}
                  className="text-[11px] font-semibold text-rose-600 hover:underline"
                >
                  Bersihkan
                </button>
              )}
            </div>
            <textarea
              id="csv-paste-input"
              rows={5}
              value={csvText}
              onChange={(e) => {
                setCsvText(e.target.value);
                if (!e.target.value) setFileName(null);
              }}
              placeholder="nisn,nama,peminatan,semester,mata_pelajaran,nilai&#10;0081234561,Raka Pradipta Wijaya,MIPA,1,Matematika,92"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 font-mono text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          {/* Live Detection Preview */}
          {preview && (
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                      FORMAT_BADGE_MAP[preview.format].style
                    }`}
                  >
                    {preview.format !== "UNKNOWN" ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5" />
                    )}
                    {FORMAT_BADGE_MAP[preview.format].label}
                  </span>
                  <span className="text-xs text-slate-500">
                    {FORMAT_BADGE_MAP[preview.format].desc}
                  </span>
                </div>

                <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
                  <span className="font-bold text-slate-800">
                    {preview.students.length} siswa
                  </span>
                  <span className="text-slate-300">•</span>
                  <span className="font-bold text-indigo-700">
                    {totalGradesCount} nilai mapel
                  </span>
                </div>
              </div>

              {/* Validation warnings/errors */}
              {preview.errors.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                  <p className="font-bold">
                    Catatan Validasi ({preview.errors.length}):
                  </p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4">
                    {preview.errors.slice(0, 5).map((err, idx) => (
                      <li key={idx}>{err}</li>
                    ))}
                    {preview.errors.length > 5 && (
                      <li>
                        ...dan {preview.errors.length - 5} catatan lainnya.
                      </li>
                    )}
                  </ul>
                </div>
              )}

              {/* Preview Table (first 5 students) */}
              {preview.students.length > 0 && (
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="px-3 py-2">NISN</th>
                        <th className="px-3 py-2">Nama Siswa</th>
                        <th className="px-3 py-2">Peminatan</th>
                        <th className="px-3 py-2 text-right">Nilai Terbaca</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {preview.students.slice(0, 5).map((s) => (
                        <tr key={s.nisn}>
                          <td className="px-3 py-2 font-mono tabular-nums text-slate-600">
                            {s.nisn}
                          </td>
                          <td className="px-3 py-2 font-semibold text-slate-800">
                            {s.name}
                          </td>
                          <td className="px-3 py-2 text-slate-600">
                            {s.major}
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-bold tabular-nums text-indigo-700">
                            {s.subjectGrades.length} entri
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {preview.students.length > 5 && (
                    <div className="border-t border-slate-100 bg-slate-50/70 px-3 py-1.5 text-center text-[11px] text-slate-500">
                      +{preview.students.length - 5} siswa lainnya siap diimpor
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50/80 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={isImporting}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!canImport}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
          >
            {isImporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
            Import ke Database
          </button>
        </div>
      </div>
    </div>
  );
}
