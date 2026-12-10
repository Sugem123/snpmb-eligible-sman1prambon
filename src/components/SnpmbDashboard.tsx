"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ChevronDown,
  Database,
  Download,
  FileDown,
  FileEdit,
  FileSpreadsheet,
  GraduationCap,
  Loader2,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
  X,
} from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import {
  generateEligiblePdssCsv,
  generateTemplateCsv,
} from "@/lib/csv";
import type {
  CreateStudentInput,
  DashboardPayload,
  DashboardStudentDto,
  UpdateGradesInput,
  UpdateSchoolInput,
} from "@/lib/db-service";
import type { EligibilityDecision } from "@/lib/eligibility";
import AddStudentModal from "./AddStudentModal";
import CorrectionRequestsPanel from "./CorrectionRequestsPanel";
import CsvImportModal, { triggerCsvDownload } from "./CsvImportModal";
import EligibilityDecisionModal from "./EligibilityDecisionModal";
import ExcelImportModal from "./ExcelImportModal";
import GradeEditorModal from "./GradeEditorModal";
import KpiAndChartSection from "./KpiAndChartSection";
import RankingTable from "./RankingTable";
import SchoolConfigPanel from "./SchoolConfigPanel";
import TrendDetailModal from "./TrendDetailModal";
import UserManagementPanel from "./UserManagementPanel";

type DashboardTab = "ranking" | "corrections" | "users";

interface SnpmbDashboardProps {
  user: SessionUser;
  onLogout: () => Promise<void>;
}

interface ToastMessage {
  id: number;
  type: "success" | "error" | "info";
  title: string;
  description?: string;
}

interface ApiErrorBody {
  error?: string;
}

interface ImportApiResponse {
  format: string;
  importedCount: number;
  updatedCount: number;
  errors: string[];
  dashboard: DashboardPayload;
}

async function parseErrorMessage(
  res: Response,
  fallback: string
): Promise<string> {
  try {
    const data = (await res.json()) as ApiErrorBody;
    return data.error ?? fallback;
  } catch {
    return fallback;
  }
}

export default function SnpmbDashboard({
  user,
  onLogout,
}: SnpmbDashboardProps) {
  const [activeTab, setActiveTab] = useState<DashboardTab>("ranking");
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [isSavingSchool, setIsSavingSchool] = useState(false);
  const [isSavingGrades, setIsSavingGrades] = useState(false);
  const [isAddingStudent, setIsAddingStudent] = useState(false);
  const [isImportingCsv, setIsImportingCsv] = useState(false);
  const [isDeletingStudent, setIsDeletingStudent] = useState(false);
  const [isSavingDecision, setIsSavingDecision] = useState(false);

  // Modals state
  const [editingStudent, setEditingStudent] =
    useState<DashboardStudentDto | null>(null);
  const [trendStudent, setTrendStudent] =
    useState<DashboardStudentDto | null>(null);
  const [decisionStudent, setDecisionStudent] =
    useState<DashboardStudentDto | null>(null);
  const [deletingStudent, setDeletingStudent] =
    useState<DashboardStudentDto | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showExcelModal, setShowExcelModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showTemplateMenu, setShowTemplateMenu] = useState(false);

  const templateMenuRef = useRef<HTMLDivElement | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback(
    (type: ToastMessage["type"], title: string, description?: string) => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev, { id, type, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const dismissToast = (id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const fetchDashboard = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/eligibility", { cache: "no-store" });
      if (!res.ok) {
        const msg = await parseErrorMessage(
          res,
          "Gagal memuat data dashboard SNPMB."
        );
        throw new Error(msg);
      }
      const data = (await res.json()) as DashboardPayload;
      setDashboard(data);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat menghubungi server."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchDashboard();
  }, [fetchDashboard]);

  // Close template dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        templateMenuRef.current &&
        !templateMenuRef.current.contains(e.target as Node)
      ) {
        setShowTemplateMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSaveSchool = async (input: UpdateSchoolInput) => {
    setIsSavingSchool(true);
    try {
      const res = await fetch("/api/school", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      if (!res.ok) {
        const msg = await parseErrorMessage(
          res,
          "Gagal menyimpan konfigurasi sekolah."
        );
        throw new Error(msg);
      }
      const updated = (await res.json()) as DashboardPayload;
      setDashboard(updated);
      pushToast(
        "success",
        "Konfigurasi sekolah diperbarui",
        `Kuota aktif ${updated.quota.totalPercent}% (${updated.quota.quotaSeats} kursi SNBP).`
      );
    } catch (err) {
      pushToast(
        "error",
        "Gagal menyimpan konfigurasi",
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setIsSavingSchool(false);
    }
  };

  const handleSaveGrades = async (
    studentId: string,
    payload: UpdateGradesInput
  ) => {
    setIsSavingGrades(true);
    try {
      const res = await fetch(`/api/students/${studentId}/grades`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const msg = await parseErrorMessage(
          res,
          "Gagal menyimpan nilai rapor siswa."
        );
        throw new Error(msg);
      }
      const updated = (await res.json()) as DashboardPayload;
      setDashboard(updated);
      setEditingStudent(null);
      pushToast(
        "success",
        "Nilai rapor & prestasi disimpan",
        "Peringkat dan status eligible seluruh siswa telah dihitung ulang."
      );
    } catch (err) {
      pushToast(
        "error",
        "Gagal menyimpan nilai",
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setIsSavingGrades(false);
    }
  };

  const handleAddStudent = async (
    input: CreateStudentInput,
    openEditorAfter: boolean
  ) => {
    setIsAddingStudent(true);
    try {
      const res = await fetch("/api/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      if (!res.ok) {
        const msg = await parseErrorMessage(res, "Gagal menambahkan siswa.");
        throw new Error(msg);
      }
      const updated = (await res.json()) as DashboardPayload;
      setDashboard(updated);
      setShowAddModal(false);
      pushToast(
        "success",
        "Siswa berhasil ditambahkan",
        `${input.name} (${input.nisn}) telah masuk ke daftar kandidat.`
      );

      if (openEditorAfter) {
        const created = updated.students.find(
          (s) => s.nisn === input.nisn.trim()
        );
        if (created) {
          setEditingStudent(created);
        }
      }
    } catch (err) {
      pushToast(
        "error",
        "Gagal menambahkan siswa",
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setIsAddingStudent(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingStudent || isDeletingStudent) return;
    setIsDeletingStudent(true);
    try {
      const res = await fetch(`/api/students/${deletingStudent.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const msg = await parseErrorMessage(res, "Gagal menghapus siswa.");
        throw new Error(msg);
      }
      const updated = (await res.json()) as DashboardPayload;
      setDashboard(updated);
      const removedName = deletingStudent.name;
      setDeletingStudent(null);
      pushToast(
        "info",
        "Data siswa dihapus",
        `${removedName} telah dihapus dan peringkat dihitung ulang.`
      );
    } catch (err) {
      pushToast(
        "error",
        "Gagal menghapus siswa",
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setIsDeletingStudent(false);
    }
  };

  const handleImportCsv = async (csvText: string) => {
    setIsImportingCsv(true);
    try {
      const res = await fetch("/api/grades/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csvText }),
      });
      if (!res.ok) {
        const msg = await parseErrorMessage(
          res,
          "Gagal mengimpor file CSV nilai rapor."
        );
        throw new Error(msg);
      }
      const data = (await res.json()) as ImportApiResponse;
      setDashboard(data.dashboard);
      setShowImportModal(false);
      pushToast(
        "success",
        `Import CSV berhasil (${data.format})`,
        `${data.importedCount} siswa baru ditambahkan, ${data.updatedCount} siswa diperbarui.`
      );
    } catch (err) {
      pushToast(
        "error",
        "Import CSV gagal",
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setIsImportingCsv(false);
    }
  };

  const handleSaveDecision = async (
    studentId: string,
    decision: EligibilityDecision,
    reason: string
  ) => {
    setIsSavingDecision(true);
    try {
      const res = await fetch(`/api/students/${studentId}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          ...(reason ? { reason } : {}),
        }),
      });
      if (!res.ok) {
        const msg = await parseErrorMessage(
          res,
          "Gagal memperbarui keputusan eligible siswa."
        );
        throw new Error(msg);
      }
      const updated = (await res.json()) as DashboardPayload;
      setDashboard(updated);
      const targetName = decisionStudent?.name ?? "Siswa";
      setDecisionStudent(null);

      if (decision === "DECLINED") {
        pushToast(
          "info",
          `${targetName} ditandai Menolak / Mengundurkan Diri`,
          "1 kursi kuota telah dibebaskan dan kandidat cadangan peringkat berikutnya otomatis naik."
        );
      } else if (decision === "ACCEPTED") {
        pushToast(
          "success",
          `Konfirmasi Diterima disimpan`,
          `${targetName} tercatat menerima hak eligible SNBP.`
        );
      } else {
        pushToast(
          "info",
          "Status konfirmasi direset",
          `${targetName} dikembalikan ke status Menunggu Konfirmasi.`
        );
      }
    } catch (err) {
      pushToast(
        "error",
        "Gagal menyimpan konfirmasi",
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setIsSavingDecision(false);
    }
  };

  const handleExportPdss = () => {
    if (!dashboard) return;
    const eligibleCount = dashboard.students.filter(
      (s) => s.status === "ELIGIBLE"
    ).length;

    if (eligibleCount === 0) {
      pushToast(
        "error",
        "Tidak ada siswa eligible",
        "Belum ada siswa berstatus ELIGIBLE untuk diekspor ke PDSS."
      );
      return;
    }

    const csv = generateEligiblePdssCsv(
      dashboard.students,
      dashboard.school.name,
      dashboard.school.npsn
    );
    const safeNpsn = dashboard.school.npsn.replace(/[^a-zA-Z0-9]/g, "");
    triggerCsvDownload(`eligible_snbp_pdss_${safeNpsn}.csv`, csv);
    pushToast(
      "success",
      "Export PDSS berhasil diunduh",
      `${eligibleCount} siswa eligible diekspor ke format CSV siap PDSS.`
    );
  };

  const handleDownloadTemplate = (format: "LONG" | "WIDE" | "SUMMARY") => {
    const content = generateTemplateCsv(format);
    triggerCsvDownload(
      `template_nilai_snpmb_${format.toLowerCase()}.csv`,
      content
    );
    setShowTemplateMenu(false);
    pushToast(
      "info",
      `Template ${format} diunduh`,
      "Gunakan file tersebut sebagai acuan pengisian nilai rapor."
    );
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] pb-14">
      {/* Floating Toast Container */}
      <div className="pointer-events-none fixed right-4 top-4 z-[60] flex w-full max-w-sm flex-col gap-2.5 sm:right-6 sm:top-6">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`animate-toast-in pointer-events-auto flex items-start gap-3 rounded-2xl border p-4 shadow-premium backdrop-blur-md ${
              toast.type === "success"
                ? "border-emerald-200 bg-white/95 text-slate-900"
                : toast.type === "error"
                ? "border-rose-200 bg-white/95 text-slate-900"
                : "border-indigo-200 bg-white/95 text-slate-900"
            }`}
          >
            <div
              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                toast.type === "success"
                  ? "bg-emerald-100 text-emerald-600"
                  : toast.type === "error"
                  ? "bg-rose-100 text-rose-600"
                  : "bg-indigo-100 text-indigo-600"
              }`}
            >
              {toast.type === "success" ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : toast.type === "error" ? (
                <AlertTriangle className="h-4 w-4" />
              ) : (
                <FileDown className="h-4 w-4" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-slate-900">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Executive Dark-Navy Header Banner */}
      <header className="relative overflow-hidden bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white">
        {/* Subtle decorative glow */}
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-emerald-500/10 blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
            {/* Brand & Identity */}
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-indigo-200 ring-1 ring-white/20 backdrop-blur-sm">
                <GraduationCap className="h-6 w-6" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center rounded-full border border-indigo-400/30 bg-indigo-500/20 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-indigo-200">
                    PDSS • SNBP{" "}
                    {dashboard?.school.academicYear ?? "2025/2026"}
                  </span>

                  {dashboard && (
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-sm ${
                        dashboard.storageMode === "postgres"
                          ? "border-emerald-400/30 bg-emerald-500/15 text-emerald-200"
                          : "border-amber-400/30 bg-amber-500/15 text-amber-200"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          dashboard.storageMode === "postgres"
                            ? "bg-emerald-400"
                            : "bg-amber-400"
                        }`}
                      />
                      <Database className="h-3 w-3" />
                      {dashboard.storageMode === "postgres"
                        ? "PostgreSQL"
                        : "Mode Simulasi Lokal"}
                    </span>
                  )}
                </div>

                <h1 className="mt-1.5 text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                  Sistem Penentuan Siswa Eligible SNPMB (SNBP)
                </h1>
                <p className="mt-0.5 text-xs text-slate-300 sm:text-sm">
                  {dashboard ? (
                    <>
                      <span className="font-semibold text-white">
                        {dashboard.school.name}
                      </span>{" "}
                      • NPSN{" "}
                      <span className="font-mono tabular-nums text-indigo-200">
                        {dashboard.school.npsn}
                      </span>
                    </>
                  ) : (
                    "Memuat profil sekolah & pemeringkatan kandidat..."
                  )}
                </p>
              </div>
            </div>

            {/* Action Toolbar */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                disabled={!dashboard}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-white/20 disabled:opacity-50"
              >
                <UserPlus className="h-4 w-4 text-indigo-300" />
                Tambah Siswa
              </button>

              {/* Template Dropdown */}
              <div className="relative" ref={templateMenuRef}>
                <button
                  type="button"
                  onClick={() => setShowTemplateMenu((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-white/20"
                >
                  <FileSpreadsheet className="h-4 w-4 text-sky-300" />
                  Template CSV
                  <ChevronDown className="h-3.5 w-3.5 text-slate-300" />
                </button>

                {showTemplateMenu && (
                  <div className="animate-modal-in absolute right-0 z-30 mt-2 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 text-slate-800 shadow-premium">
                    <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Template Excel (.xlsx)
                    </p>
                    <a
                      href="/api/templates/excel?type=students"
                      download
                      onClick={() => setShowTemplateMenu(false)}
                      className="flex w-full flex-col rounded-lg px-3 py-2 text-left transition hover:bg-emerald-50"
                    >
                      <span className="text-xs font-bold text-emerald-800">
                        Template Excel Data Siswa
                      </span>
                      <span className="text-[11px] text-slate-500">
                        NO, NAMA, NISN, NIS, ORANG TUA
                      </span>
                    </a>
                    <a
                      href="/api/templates/excel?type=ledger"
                      download
                      onClick={() => setShowTemplateMenu(false)}
                      className="flex w-full flex-col rounded-lg px-3 py-2 text-left transition hover:bg-emerald-50"
                    >
                      <span className="text-xs font-bold text-emerald-800">
                        Template Excel Leger e-Rapor
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Multi-sheet SEM 1–SEM 5 SMAN 1 Prambon
                      </span>
                    </a>
                    <div className="my-1 border-t border-slate-100" />
                    <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Template CSV (.csv)
                    </p>
                    <button
                      type="button"
                      onClick={() => handleDownloadTemplate("LONG")}
                      className="flex w-full flex-col rounded-lg px-3 py-2 text-left transition hover:bg-indigo-50"
                    >
                      <span className="text-xs font-bold text-slate-900">
                        Template Format Long
                      </span>
                      <span className="text-[11px] text-slate-500">
                        1 baris per mapel per semester
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadTemplate("WIDE")}
                      className="flex w-full flex-col rounded-lg px-3 py-2 text-left transition hover:bg-indigo-50"
                    >
                      <span className="text-xs font-bold text-slate-900">
                        Template Format Wide
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Kolom mapel melebar per semester
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadTemplate("SUMMARY")}
                      className="flex w-full flex-col rounded-lg px-3 py-2 text-left transition hover:bg-indigo-50"
                    >
                      <span className="text-xs font-bold text-slate-900">
                        Template Format Summary
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Ringkasan rerata S1–S5 per siswa
                      </span>
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowExcelModal(true)}
                disabled={!dashboard}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-500 px-3.5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-400 disabled:opacity-50"
              >
                <FileSpreadsheet className="h-4 w-4" />
                Import Excel
              </button>

              <button
                type="button"
                onClick={() => setShowImportModal(true)}
                disabled={!dashboard}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-white/20 disabled:opacity-50"
              >
                <Upload className="h-4 w-4 text-amber-300" />
                Import CSV
              </button>

              <button
                type="button"
                onClick={handleExportPdss}
                disabled={!dashboard}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-400 disabled:opacity-50"
              >
                <Download className="h-4 w-4" />
                Export Eligible PDSS
              </button>

              {/* User Profile & Logout */}
              <div className="ml-1 flex items-center gap-2 border-l border-white/15 pl-3">
                <div className="hidden text-right sm:block">
                  <p className="text-xs font-bold leading-tight text-white">
                    {user.name}
                  </p>
                  <span
                    className={`mt-0.5 inline-flex rounded px-1.5 py-0.5 text-[9px] font-extrabold tracking-wider ${
                      user.role === "ADMIN"
                        ? "bg-indigo-500/30 text-indigo-200 ring-1 ring-indigo-400/40"
                        : "bg-sky-500/30 text-sky-200 ring-1 ring-sky-400/40"
                    }`}
                  >
                    {user.role}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void onLogout()}
                  title="Keluar dari akun"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-2.5 text-xs font-semibold text-white transition hover:border-rose-400/40 hover:bg-rose-500/20"
                >
                  <LogOut className="h-4 w-4" />
                  <span className="hidden md:inline">Keluar</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Navigation Tabs */}
      <div className="border-b border-slate-200/80 bg-white/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-4 py-2 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => setActiveTab("ranking")}
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
              activeTab === "ranking"
                ? "bg-slate-900 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <Award className="h-4 w-4" />
            Pemeringkatan & Kuota
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("corrections")}
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
              activeTab === "corrections"
                ? "bg-slate-900 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <FileEdit className="h-4 w-4" />
            Pembetulan Nilai
            {dashboard && dashboard.pendingCorrectionsCount > 0 && (
              <span className="rounded-full bg-amber-500 px-2 py-0.5 font-mono text-[10px] font-extrabold tabular-nums text-white">
                {dashboard.pendingCorrectionsCount}
              </span>
            )}
          </button>

          {user.role === "ADMIN" && (
            <button
              type="button"
              onClick={() => setActiveTab("users")}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                activeTab === "users"
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              Manajemen Akun
            </button>
          )}
        </div>
      </div>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl space-y-6 px-4 pt-6 sm:px-6 lg:px-8">
        {isLoading ? (
          <div className="space-y-6">
            <div className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-white p-6" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white"
                />
              ))}
            </div>
            <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          </div>
        ) : loadError || !dashboard ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-white px-6 py-16 text-center shadow-soft">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-base font-bold text-slate-900">
              Gagal Memuat Data Dashboard
            </h2>
            <p className="mt-1 max-w-md text-xs text-slate-500">
              {loadError ?? "Data tidak tersedia saat ini."}
            </p>
            <button
              type="button"
              onClick={() => void fetchDashboard()}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
            >
              <RefreshCw className="h-4 w-4" />
              Muat Ulang
            </button>
          </div>
        ) : (
          <>
            {activeTab === "ranking" && (
              <>
                {/* 1. Panel Konfigurasi Sekolah */}
                <SchoolConfigPanel
                  school={dashboard.school}
                  isSaving={isSavingSchool}
                  onSave={handleSaveSchool}
                />

                {/* 2. Dashboard KPI & Grafik Distribusi */}
                <KpiAndChartSection
                  school={dashboard.school}
                  quota={dashboard.quota}
                  cutoffScore={dashboard.cutoffScore}
                  summary={dashboard.summary}
                  majorBreakdown={dashboard.majorBreakdown}
                  quotaMode={dashboard.school.quotaMode}
                  students={dashboard.students}
                />

                {/* 3. Tabel Pemeringkatan Interaktif */}
                <RankingTable
                  students={dashboard.students}
                  majorBreakdown={dashboard.majorBreakdown}
                  onEditGrades={(student) => setEditingStudent(student)}
                  onViewTrend={(student) => setTrendStudent(student)}
                  onConfirmDecision={(student) => setDecisionStudent(student)}
                  onRequestDelete={(student) => setDeletingStudent(student)}
                />
              </>
            )}

            {activeTab === "corrections" && (
              <CorrectionRequestsPanel
                onDashboardUpdated={(updated) => setDashboard(updated)}
                onNotify={pushToast}
              />
            )}

            {activeTab === "users" && user.role === "ADMIN" && (
              <UserManagementPanel
                currentUserId={user.id}
                students={dashboard.students}
                onNotify={pushToast}
              />
            )}

            {/* Footer Note */}
            <footer className="flex flex-col items-center justify-between gap-2 rounded-2xl border border-slate-200/70 bg-white/70 px-5 py-3.5 text-xs text-slate-500 sm:flex-row">
              <p>
                <span className="font-semibold text-slate-700">
                  Aturan Tie-Breaker SNPMB:
                </span>{" "}
                1) Total Rerata S1–S5 → 2) Poin Prestasi (Top 3) → 3) Tren Nilai
                (S5 − S1) → 4) Urutan NISN.
              </p>
              <p className="font-mono text-[11px] tabular-nums text-slate-400">
                SNPMB Eligible Engine • {dashboard.school.academicYear}
              </p>
            </footer>
          </>
        )}
      </main>

      {/* Modals */}
      {editingStudent && dashboard && (
        <GradeEditorModal
          student={editingStudent}
          allStudents={dashboard.students}
          school={dashboard.school}
          isSaving={isSavingGrades}
          onClose={() => setEditingStudent(null)}
          onSave={handleSaveGrades}
        />
      )}

      {trendStudent && (
        <TrendDetailModal
          student={trendStudent}
          onClose={() => setTrendStudent(null)}
          onOpenGradeEditor={(student) => setEditingStudent(student)}
        />
      )}

      {decisionStudent && (
        <EligibilityDecisionModal
          student={decisionStudent}
          isSubmitting={isSavingDecision}
          onClose={() => setDecisionStudent(null)}
          onSubmit={handleSaveDecision}
        />
      )}

      {showImportModal && (
        <CsvImportModal
          isImporting={isImportingCsv}
          onClose={() => setShowImportModal(false)}
          onImport={handleImportCsv}
        />
      )}

      {showExcelModal && (
        <ExcelImportModal
          onClose={() => setShowExcelModal(false)}
          onImported={(updatedDashboard, summaryText) => {
            setDashboard(updatedDashboard);
            pushToast("success", "Import Excel berhasil", summaryText);
          }}
        />
      )}

      {showAddModal && (
        <AddStudentModal
          isSubmitting={isAddingStudent}
          onClose={() => setShowAddModal(false)}
          onSubmit={handleAddStudent}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deletingStudent && (
        <div
          className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
          onClick={() => !isDeletingStudent && setDeletingStudent(null)}
        >
          <div
            className="animate-modal-in w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-premium"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 ring-1 ring-rose-200">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Hapus Data Siswa?
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Anda akan menghapus{" "}
                  <span className="font-bold text-slate-800">
                    {deletingStudent.name}
                  </span>{" "}
                  (NISN{" "}
                  <span className="font-mono tabular-nums">
                    {deletingStudent.nisn}
                  </span>
                  ) beserta seluruh nilai rapor dan prestasinya. Peringkat
                  eligible akan otomatis dihitung ulang.
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeletingStudent(null)}
                disabled={isDeletingStudent}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={isDeletingStudent}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-60"
              >
                {isDeletingStudent ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
                Ya, Hapus Siswa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
