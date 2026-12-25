"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  FileJson,
  HardDriveDownload,
  HardDriveUpload,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Upload,
  X,
} from "lucide-react";
import type { BackupSummaryCounts, DashboardPayload } from "@/lib/db-service";

interface BackupRestorePanelProps {
  onDashboardUpdated: (updated: DashboardPayload) => void;
  onNotify: (
    type: "success" | "error" | "info",
    title: string,
    description?: string
  ) => void;
}

interface ParsedBackupPreview {
  fileName: string;
  fileSizeKb: number;
  exportedAt: string;
  exportedBy: string;
  schoolName: string;
  academicYear: string;
  studentsCount: number;
  subjectGradesCount: number;
  achievementsCount: number;
  correctionsCount: number;
  declinesCount: number;
  usersCount: number;
  rawPayload: unknown;
}

function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export default function BackupRestorePanel({
  onDashboardUpdated,
  onNotify,
}: BackupRestorePanelProps) {
  const [summary, setSummary] = useState<BackupSummaryCounts | null>(null);
  const [isLoadingSummary, setIsLoadingSummary] = useState(true);
  const [isDownloading, setIsDownloading] = useState(false);

  const [preview, setPreview] = useState<ParsedBackupPreview | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [confirmText, setConfirmText] = useState("");
  const [isRestoring, setIsRestoring] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadSummary = useCallback(async () => {
    setIsLoadingSummary(true);
    try {
      const res = await fetch("/api/admin/backup?summary=1", {
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as BackupSummaryCounts;
        setSummary(data);
      }
    } catch {
      // ignore transient error
    } finally {
      setIsLoadingSummary(false);
    }
  }, []);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const handleDownloadBackup = async () => {
    if (isDownloading) return;
    setIsDownloading(true);
    try {
      const res = await fetch("/api/admin/backup", { cache: "no-store" });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Gagal mengunduh file backup.");
      }

      const disposition = res.headers.get("Content-Disposition") ?? "";
      const match = disposition.match(/filename="([^"]+)"/);
      const filename =
        match?.[1] ?? `backup-snpmb-${new Date().toISOString().slice(0, 10)}.json`;

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);

      onNotify(
        "success",
        "Backup berhasil diunduh",
        `File ${filename} tersimpan di perangkat Anda.`
      );
    } catch (err) {
      onNotify(
        "error",
        "Gagal mengunduh backup",
        err instanceof Error ? err.message : "Terjadi kesalahan."
      );
    } finally {
      setIsDownloading(false);
    }
  };

  const processSelectedFile = async (file: File) => {
    setParseError(null);
    setPreview(null);
    setConfirmText("");

    if (!file.name.toLowerCase().endsWith(".json")) {
      setParseError("Format file harus .json hasil backup SNPMB.");
      return;
    }

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;

      if (
        parsed?.format !== "snpmb-eligible-backup" ||
        parsed?.version !== 1 ||
        !parsed?.data ||
        typeof parsed.data !== "object"
      ) {
        setParseError(
          "File JSON bukan format backup SNPMB Eligible yang valid (format/versi tidak cocok)."
        );
        return;
      }

      const data = parsed.data as Record<string, unknown>;
      const school = data.school as Record<string, unknown> | undefined;
      const students = Array.isArray(data.students) ? data.students : null;
      const subjectGrades = Array.isArray(data.subjectGrades)
        ? data.subjectGrades
        : null;
      const achievements = Array.isArray(data.achievements)
        ? data.achievements
        : null;
      const correctionRequests = Array.isArray(data.correctionRequests)
        ? data.correctionRequests
        : null;
      const declineRequests = Array.isArray(data.declineRequests)
        ? data.declineRequests
        : null;
      const users = Array.isArray(data.users) ? data.users : null;

      if (
        !school ||
        !students ||
        !subjectGrades ||
        !achievements ||
        !correctionRequests ||
        !declineRequests ||
        !users
      ) {
        setParseError(
          "Struktur data di dalam file backup tidak lengkap. Pastikan file tidak rusak."
        );
        return;
      }

      setPreview({
        fileName: file.name,
        fileSizeKb: Math.max(1, Math.round(file.size / 1024)),
        exportedAt:
          typeof parsed.exportedAt === "string" ? parsed.exportedAt : "-",
        exportedBy:
          typeof parsed.exportedBy === "string" ? parsed.exportedBy : "-",
        schoolName: typeof school.name === "string" ? school.name : "-",
        academicYear:
          typeof school.academicYear === "string" ? school.academicYear : "-",
        studentsCount: students.length,
        subjectGradesCount: subjectGrades.length,
        achievementsCount: achievements.length,
        correctionsCount: correctionRequests.length,
        declinesCount: declineRequests.length,
        usersCount: users.length,
        rawPayload: parsed,
      });
    } catch {
      setParseError(
        "Gagal membaca file JSON. Pastikan file backup tidak corrupt."
      );
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processSelectedFile(file);
    }
  };

  const handleClearFile = () => {
    setPreview(null);
    setParseError(null);
    setConfirmText("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleRestore = async () => {
    if (!preview || confirmText.trim().toUpperCase() !== "RESTORE" || isRestoring)
      return;

    setIsRestoring(true);
    try {
      const res = await fetch("/api/admin/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(preview.rawPayload),
      });

      const body = (await res.json().catch(() => ({}))) as {
        restored?: {
          students: number;
          subjectGrades: number;
          users: number;
        };
        dashboard?: DashboardPayload;
        error?: string;
      };

      if (!res.ok || !body.dashboard) {
        throw new Error(
          body.error ?? "Gagal memulihkan database dari file backup."
        );
      }

      onDashboardUpdated(body.dashboard);
      await loadSummary();
      handleClearFile();

      onNotify(
        "success",
        "Restore database berhasil!",
        `Dipulihkan: ${body.restored?.students ?? 0} siswa, ${body.restored?.subjectGrades ?? 0} nilai mapel, dan ${body.restored?.users ?? 0} akun.`
      );
    } catch (err) {
      onNotify(
        "error",
        "Restore gagal",
        err instanceof Error ? err.message : "Terjadi kesalahan saat restore."
      );
    } finally {
      setIsRestoring(false);
    }
  };

  const canExecuteRestore =
    Boolean(preview) &&
    confirmText.trim().toUpperCase() === "RESTORE" &&
    !isRestoring;

  return (
    <div className="space-y-6">
      {/* Live Database Summary */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 sm:text-base">
                Status Database Saat Ini
              </h3>
              <p className="text-xs text-slate-500">
                {summary
                  ? `${summary.schoolName} • TA ${summary.academicYear}`
                  : "Memuat ringkasan data..."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {summary && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${
                  summary.storageMode === "postgres"
                    ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                    : "bg-amber-50 text-amber-700 ring-1 ring-amber-200"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    summary.storageMode === "postgres"
                      ? "bg-emerald-500"
                      : "bg-amber-500"
                  }`}
                />
                {summary.storageMode === "postgres"
                  ? "PostgreSQL Aktif"
                  : "Mode Simulasi Lokal"}
              </span>
            )}
            <button
              type="button"
              onClick={() => void loadSummary()}
              disabled={isLoadingSummary}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isLoadingSummary ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: "Siswa", value: summary?.students ?? 0 },
            { label: "Nilai Mapel", value: summary?.subjectGrades ?? 0 },
            { label: "Prestasi", value: summary?.achievements ?? 0 },
            { label: "Ajuan Nilai", value: summary?.correctionRequests ?? 0 },
            { label: "Ajuan Tolak", value: summary?.declineRequests ?? 0 },
            { label: "Akun User", value: summary?.users ?? 0 },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-3 text-center"
            >
              <p className="text-[11px] font-semibold text-slate-500">
                {stat.label}
              </p>
              <p className="mt-1 font-mono text-xl font-extrabold tabular-nums text-slate-900">
                {isLoadingSummary ? "—" : stat.value.toLocaleString("id-ID")}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Two Columns: Backup & Restore */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Backup Card */}
        <section className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft sm:p-6">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
                <HardDriveDownload className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 sm:text-base">
                  Backup Database Penuh
                </h3>
                <p className="text-xs text-slate-500">
                  Unduh salinan lengkap seluruh data dalam format JSON
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 text-xs text-slate-600">
              <p className="font-bold text-slate-800">
                Data yang ikut dicadangkan:
              </p>
              <ul className="space-y-1.5">
                {[
                  "Konfigurasi sekolah, akreditasi, mode kuota, pemetaan mapel & kelas peminatan",
                  "Seluruh data siswa, status eligible, keputusan terima/tolak & pilihan PTN",
                  "Seluruh rincian nilai rapor mata pelajaran Semester 1–5 & data prestasi",
                  "Riwayat pengajuan pembetulan nilai & pengajuan tolak eligible",
                  "Seluruh akun pengguna (Admin, Panitia, dan Siswa beserta hash sandi)",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => void handleDownloadBackup()}
              disabled={isDownloading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-xs font-extrabold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isDownloading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Menyiapkan File Backup...
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  Unduh Backup Database (.json)
                </>
              )}
            </button>
            <p className="mt-2 text-center text-[11px] text-slate-400">
              Disarankan rutin melakukan backup sebelum impor Excel massal atau perubahan kuota.
            </p>
          </div>
        </section>

        {/* Restore Card */}
        <section className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft sm:p-6">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-200">
                <HardDriveUpload className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 sm:text-base">
                  Restore Database dari Backup
                </h3>
                <p className="text-xs text-slate-500">
                  Pulihkan seluruh data dari file backup <code>.json</code> sebelumnya
                </p>
              </div>
            </div>

            {/* Warning */}
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-3 text-xs text-amber-900">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <p className="leading-relaxed">
                <strong>Perhatian:</strong> Proses restore akan{" "}
                <strong>mengganti seluruh data saat ini</strong> secara atomik dengan isi file backup. Unduh backup terbaru terlebih dahulu sebelum melakukan restore.
              </p>
            </div>

            {/* Dropzone / File Input */}
            <div className="mt-4">
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                className="hidden"
              />

              {!preview ? (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragOver(true);
                  }}
                  onDragLeave={() => setIsDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragOver(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) void processSelectedFile(file);
                  }}
                  className={`flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-8 text-center transition ${
                    isDragOver
                      ? "border-indigo-500 bg-indigo-50/70"
                      : "border-slate-300 bg-slate-50/50 hover:border-indigo-400 hover:bg-indigo-50/30"
                  }`}
                >
                  <Upload className="h-6 w-6 text-indigo-500" />
                  <p className="mt-2 text-xs font-bold text-slate-800">
                    Klik untuk pilih file backup (.json) atau seret ke sini
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Hanya menerima file backup resmi SNPMB Eligible
                  </p>
                </button>
              ) : (
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <FileJson className="h-5 w-5 shrink-0 text-indigo-600" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-slate-900">
                          {preview.fileName}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {preview.fileSizeKb} KB • Backup:{" "}
                          {formatDateTime(preview.exportedAt)} oleh{" "}
                          <strong>{preview.exportedBy}</strong>
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleClearFile}
                      disabled={isRestoring}
                      className="rounded-lg p-1 text-slate-400 hover:bg-white hover:text-slate-600"
                      title="Ganti file"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-white p-3 text-[11px] ring-1 ring-slate-200/70 sm:grid-cols-3">
                    <div>
                      <span className="text-slate-400">Sekolah:</span>
                      <p className="truncate font-bold text-slate-800">
                        {preview.schoolName}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-400">Siswa:</span>
                      <p className="font-mono font-bold text-slate-800">
                        {preview.studentsCount.toLocaleString("id-ID")}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-400">Nilai Mapel:</span>
                      <p className="font-mono font-bold text-slate-800">
                        {preview.subjectGradesCount.toLocaleString("id-ID")}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-400">Prestasi:</span>
                      <p className="font-mono font-bold text-slate-800">
                        {preview.achievementsCount.toLocaleString("id-ID")}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-400">Ajuan:</span>
                      <p className="font-mono font-bold text-slate-800">
                        {preview.correctionsCount + preview.declinesCount}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-400">Akun User:</span>
                      <p className="font-mono font-bold text-slate-800">
                        {preview.usersCount.toLocaleString("id-ID")}
                      </p>
                    </div>
                  </div>

                  {/* Confirmation input */}
                  <div className="mt-3">
                    <label
                      htmlFor="restore-confirm-input"
                      className="mb-1 block text-[11px] font-bold text-slate-700"
                    >
                      Ketik <span className="font-mono text-rose-600">RESTORE</span> untuk mengonfirmasi pemulihan data:
                    </label>
                    <input
                      id="restore-confirm-input"
                      type="text"
                      value={confirmText}
                      disabled={isRestoring}
                      onChange={(e) => setConfirmText(e.target.value)}
                      placeholder="Ketik RESTORE"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 font-mono text-xs font-bold uppercase tracking-wider text-slate-900 focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                    />
                  </div>
                </div>
              )}

              {parseError && (
                <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <span>{parseError}</span>
                </div>
              )}
            </div>
          </div>

          <div className="mt-5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => void handleRestore()}
              disabled={!canExecuteRestore}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-3 text-xs font-extrabold text-white shadow-sm transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
            >
              {isRestoring ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Memulihkan Database...
                </>
              ) : (
                <>
                  <HardDriveUpload className="h-4 w-4" />
                  Pulihkan Database Sekarang
                </>
              )}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
