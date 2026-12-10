"use client";

import { useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileSpreadsheet,
  Info,
  Loader2,
  SlidersHorizontal,
  Upload,
  Users,
  X,
} from "lucide-react";
import type { DashboardPayload } from "@/lib/db-service";

type ExcelTab = "students" | "ledger";

interface ExcelImportModalProps {
  defaultClassMapping?: Record<string, string>;
  onClose: () => void;
  onImported: (dashboard: DashboardPayload, summaryText: string) => void;
}

interface StudentExcelResponse {
  importedCount: number;
  updatedCount: number;
  rowCount: number;
  errors: string[];
  dashboard: DashboardPayload;
  error?: string;
}

interface LedgerExcelResponse {
  detectedSheets: string[];
  importedCount: number;
  updatedCount: number;
  gradesImportedCount: number;
  errors: string[];
  dashboard: DashboardPayload;
  error?: string;
}

const DEFAULT_CLASS_MAPPING: Record<string, string> = {
  "XII 1": "Peminatan 1",
  "XII 2": "Peminatan 1",
  "XII 3": "Peminatan 1",
  "XII 4": "Peminatan 2",
  "XII 5": "Peminatan 2",
  "XII 6": "Peminatan 2",
  "XII 7": "Peminatan 3",
  "XII 8": "Peminatan 3",
  "XII 9": "Peminatan 4",
  "XII 10": "Peminatan 4",
};

const PEMINATAN_OPTIONS = [
  "Peminatan 1",
  "Peminatan 2",
  "Peminatan 3",
  "Peminatan 4",
];

export default function ExcelImportModal({
  defaultClassMapping,
  onClose,
  onImported,
}: ExcelImportModalProps) {
  const [activeTab, setActiveTab] = useState<ExcelTab>("ledger");

  // Tab 1: Students Excel
  const [studentFile, setStudentFile] = useState<File | null>(null);
  const [replaceStudents, setReplaceStudents] = useState(false);
  const [isDraggingStudents, setIsDraggingStudents] = useState(false);
  const studentFileRef = useRef<HTMLInputElement | null>(null);
  const [studentResult, setStudentResult] =
    useState<StudentExcelResponse | null>(null);

  // Tab 2: Ledger e-Rapor Excel
  const [ledgerFile, setLedgerFile] = useState<File | null>(null);
  const [replaceLedger, setReplaceLedger] = useState(false);
  const [activeSemestersMode, setActiveSemestersMode] = useState<
    "keep" | "4" | "5"
  >("keep");
  const [showMapping, setShowMapping] = useState(false);
  const [classMapping, setClassMapping] = useState<Record<string, string>>(
    () => ({ ...(defaultClassMapping ?? DEFAULT_CLASS_MAPPING) })
  );
  const [isDraggingLedger, setIsDraggingLedger] = useState(false);
  const ledgerFileRef = useRef<HTMLInputElement | null>(null);
  const [ledgerResult, setLedgerResult] = useState<LedgerExcelResponse | null>(
    null
  );

  // Shared submit state
  const [isUploading, setIsUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleUploadStudents = async () => {
    if (!studentFile || isUploading) return;
    setIsUploading(true);
    setErrorMessage(null);
    setStudentResult(null);

    try {
      const formData = new FormData();
      formData.append("file", studentFile);
      formData.append("replaceExisting", String(replaceStudents));

      const res = await fetch("/api/students/import-excel", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json()) as StudentExcelResponse;
      if (!res.ok) {
        setErrorMessage(data.error ?? "Gagal mengimpor file Excel siswa.");
        return;
      }

      setStudentResult(data);
      onImported(
        data.dashboard,
        `${data.importedCount} siswa baru & ${data.updatedCount} siswa diperbarui dari Excel.`
      );
    } catch {
      setErrorMessage("Terjadi kesalahan jaringan saat mengunggah file Excel.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleUploadLedger = async () => {
    if (!ledgerFile || isUploading) return;
    setIsUploading(true);
    setErrorMessage(null);
    setLedgerResult(null);

    try {
      const formData = new FormData();
      formData.append("file", ledgerFile);
      formData.append("replaceExisting", String(replaceLedger));
      formData.append("classMapping", JSON.stringify(classMapping));
      if (activeSemestersMode === "4" || activeSemestersMode === "5") {
        formData.append("activeSemesters", activeSemestersMode);
      }

      const res = await fetch("/api/grades/import-excel", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json()) as LedgerExcelResponse;
      if (!res.ok) {
        setErrorMessage(
          data.error ?? "Gagal mengimpor leger nilai e-Rapor Excel."
        );
        return;
      }

      setLedgerResult(data);
      onImported(
        data.dashboard,
        `Leger ${data.detectedSheets.join(", ")} berhasil diimpor (${data.importedCount + data.updatedCount} siswa, ${data.gradesImportedCount.toLocaleString("id-ID")} nilai mapel).`
      );
    } catch {
      setErrorMessage("Terjadi kesalahan jaringan saat mengunggah file leger.");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
      onClick={() => !isUploading && onClose()}
    >
      <div
        className="animate-modal-in flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-premium"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/30">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold tracking-tight">
                Import Excel (.xlsx) — Data Siswa & Leger e-Rapor
              </h3>
              <p className="mt-0.5 text-xs text-slate-300">
                Mendukung unggah langsung file Excel daftar siswa dan leger
                multi-sheet e-Rapor (SEM 1–SEM 5).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isUploading}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50/80 px-6 py-3">
          <button
            type="button"
            onClick={() => {
              setActiveTab("ledger");
              setErrorMessage(null);
            }}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
              activeTab === "ledger"
                ? "bg-indigo-600 text-white shadow-sm"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
            }`}
          >
            <FileSpreadsheet className="h-4 w-4" />
            Import Leger Nilai e-Rapor (.xlsx)
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab("students");
              setErrorMessage(null);
            }}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
              activeTab === "students"
                ? "bg-indigo-600 text-white shadow-sm"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Users className="h-4 w-4" />
            Import Data Siswa (.xlsx)
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {errorMessage && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {activeTab === "students" ? (
            <>
              {/* Template Download */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
                <div>
                  <p className="text-xs font-bold text-slate-800">
                    Template Excel Data Siswa
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Format kolom: NO, NAMA, NISN, NIS, ORANG TUA (plus opsional
                    KELAS & PEMINATAN)
                  </p>
                </div>
                <a
                  href="/api/templates/excel?type=students"
                  download
                  className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100"
                >
                  <Download className="h-3.5 w-3.5" />
                  Unduh Template Excel Siswa
                </a>
              </div>

              {/* Dropzone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingStudents(true);
                }}
                onDragLeave={() => setIsDraggingStudents(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingStudents(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) {
                    setStudentFile(f);
                    setErrorMessage(null);
                  }
                }}
                onClick={() => studentFileRef.current?.click()}
                className={`cursor-pointer rounded-2xl border-2 border-dashed p-7 text-center transition ${
                  isDraggingStudents
                    ? "border-indigo-500 bg-indigo-50/60"
                    : "border-slate-300 bg-slate-50/50 hover:border-indigo-400 hover:bg-indigo-50/30"
                }`}
              >
                <input
                  ref={studentFileRef}
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setStudentFile(f);
                      setErrorMessage(null);
                    }
                  }}
                  className="hidden"
                />
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-white text-emerald-600 shadow-sm ring-1 ring-slate-200">
                  <Upload className="h-5 w-5" />
                </div>
                <p className="mt-3 text-sm font-bold text-slate-800">
                  {studentFile
                    ? `File terpilih: ${studentFile.name}`
                    : "Seret & lepas file Excel Data Siswa (.xlsx / .xls) di sini"}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Atau klik untuk memilih file dari komputer Anda
                </p>
              </div>

              {/* Replace Option */}
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-amber-200/80 bg-amber-50/40 p-3.5">
                <input
                  type="checkbox"
                  checked={replaceStudents}
                  onChange={(e) => setReplaceStudents(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-amber-300 text-indigo-600 focus:ring-indigo-500"
                />
                <div>
                  <p className="text-xs font-bold text-slate-800">
                    Ganti data simulasi lama dengan data Excel ini
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Jika dicentang, seluruh data siswa lama akan dibersihkan
                    terlebih dahulu sebelum mengimpor daftar baru.
                  </p>
                </div>
              </label>

              {/* Result Summary */}
              {studentResult && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-900">
                  <div className="flex items-center gap-2 font-bold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    Import Data Siswa Berhasil!
                  </div>
                  <p className="mt-1">
                    <strong>{studentResult.importedCount}</strong> siswa baru
                    ditambahkan, <strong>{studentResult.updatedCount}</strong>{" "}
                    siswa diperbarui dari total{" "}
                    <strong>{studentResult.rowCount}</strong> baris.
                  </p>
                  {studentResult.errors.length > 0 && (
                    <ul className="mt-2 list-disc space-y-0.5 pl-4 text-amber-800">
                      {studentResult.errors.slice(0, 5).map((err, i) => (
                        <li key={i}>{err}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </>
          ) : (
            <>
              {/* Template Download & Info */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
                <div>
                  <p className="text-xs font-bold text-slate-800">
                    Template Leger Nilai e-Rapor (Multi-Sheet SEM 1–SEM 5)
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Otomatis membaca mapel terpadu Kelas X (IPA/IPS), mapel
                    peminatan XI–XII, dan mengabaikan Absensi/Ekskul.
                  </p>
                </div>
                <a
                  href="/api/templates/excel?type=ledger"
                  download
                  className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100"
                >
                  <Download className="h-3.5 w-3.5" />
                  Unduh Template Leger e-Rapor
                </a>
              </div>

              {/* Dropzone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingLedger(true);
                }}
                onDragLeave={() => setIsDraggingLedger(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingLedger(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) {
                    setLedgerFile(f);
                    setErrorMessage(null);
                  }
                }}
                onClick={() => ledgerFileRef.current?.click()}
                className={`cursor-pointer rounded-2xl border-2 border-dashed p-6 text-center transition ${
                  isDraggingLedger
                    ? "border-indigo-500 bg-indigo-50/60"
                    : "border-slate-300 bg-slate-50/50 hover:border-indigo-400 hover:bg-indigo-50/30"
                }`}
              >
                <input
                  ref={ledgerFileRef}
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setLedgerFile(f);
                      setErrorMessage(null);
                    }
                  }}
                  className="hidden"
                />
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200">
                  <Upload className="h-5 w-5" />
                </div>
                <p className="mt-2.5 text-sm font-bold text-slate-800">
                  {ledgerFile
                    ? `File terpilih: ${ledgerFile.name}`
                    : "Seret & lepas file Excel Leger e-Rapor (.xlsx / .xls) di sini"}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Langsung mendukung ekspor leger e-Rapor SMA dengan sheet SEM
                  1, SEM 2, SEM 3, SEM 4, SEM 5
                </p>
              </div>

              {/* Collapsible Pemetaan Kelas -> 4 Kelompok Peminatan */}
              <div className="overflow-hidden rounded-xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowMapping((v) => !v)}
                  className="flex w-full items-center justify-between bg-slate-50/80 px-4 py-3 text-left transition hover:bg-slate-100/80"
                >
                  <div className="flex items-center gap-2">
                    <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
                    <div>
                      <p className="text-xs font-bold text-slate-800">
                        Pemetaan Kelas → 4 Kelompok Peminatan
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Default SMAN 1 Prambon: XII 1–3 (P1), XII 4–6 (P2), XII
                        7–8 (P3), XII 9–10 (P4)
                      </p>
                    </div>
                  </div>
                  {showMapping ? (
                    <ChevronUp className="h-4 w-4 text-slate-500" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-slate-500" />
                  )}
                </button>

                {showMapping && (
                  <div className="grid grid-cols-2 gap-2.5 border-t border-slate-200 bg-white p-4 sm:grid-cols-5">
                    {Object.entries(classMapping).map(([cls, peminatan]) => (
                      <div key={cls}>
                        <label className="mb-1 block font-mono text-[11px] font-bold text-slate-700">
                          {cls}
                        </label>
                        <select
                          value={peminatan}
                          onChange={(e) =>
                            setClassMapping((prev) => ({
                              ...prev,
                              [cls]: e.target.value,
                            }))
                          }
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-semibold text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none"
                        >
                          {PEMINATAN_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Active Semesters Mode & Replace Checkbox */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Mode Semester Aktif Setelah Import
                  </label>
                  <select
                    value={activeSemestersMode}
                    onChange={(e) =>
                      setActiveSemestersMode(
                        e.target.value as "keep" | "4" | "5"
                      )
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-xs font-semibold text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none"
                  >
                    <option value="keep">Tetap sesuai konfigurasi</option>
                    <option value="4">4 Semester (Simulasi S1–S4)</option>
                    <option value="5">5 Semester (Resmi S1–S5)</option>
                  </select>
                </div>

                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-amber-200/80 bg-amber-50/40 p-3">
                  <input
                    type="checkbox"
                    checked={replaceLedger}
                    onChange={(e) => setReplaceLedger(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-amber-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <div>
                    <p className="text-xs font-bold text-slate-800">
                      Ganti seluruh data siswa lama
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Bersihkan data simulasi sebelum import leger
                    </p>
                  </div>
                </label>
              </div>

              {/* Result Summary */}
              {ledgerResult && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-900">
                  <div className="flex items-center gap-2 font-bold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    Import Leger e-Rapor Berhasil!
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {ledgerResult.detectedSheets.map((s) => (
                      <span
                        key={s}
                        className="rounded-md bg-emerald-100 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-800"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                  <p className="mt-2">
                    <strong>{ledgerResult.importedCount}</strong> siswa baru,{" "}
                    <strong>{ledgerResult.updatedCount}</strong> siswa
                    diperbarui, total{" "}
                    <strong className="font-mono">
                      {ledgerResult.gradesImportedCount.toLocaleString("id-ID")}
                    </strong>{" "}
                    entri nilai mata pelajaran terimpor.
                  </p>
                  {ledgerResult.errors.length > 0 && (
                    <ul className="mt-2 list-disc space-y-0.5 pl-4 text-amber-800">
                      {ledgerResult.errors.slice(0, 5).map((err, i) => (
                        <li key={i}>{err}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/80 px-6 py-4">
          <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
            <Info className="h-3.5 w-3.5 text-indigo-500" />
            Peringkat per peminatan & gabungan sekolah otomatis dihitung ulang.
          </p>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isUploading}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              Tutup
            </button>
            {activeTab === "students" ? (
              <button
                type="button"
                onClick={() => void handleUploadStudents()}
                disabled={!studentFile || isUploading}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
              >
                {isUploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                Import Data Siswa
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleUploadLedger()}
                disabled={!ledgerFile || isUploading}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
              >
                {isUploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                Import Leger e-Rapor
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
