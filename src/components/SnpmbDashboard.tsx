"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Award,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Database,
  Download,
  FileDown,
  FileEdit,
  FileSpreadsheet,
  KeyRound,
  Layers,
  Loader2,
  LogOut,
  Menu,
  Printer,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
  X,
} from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import type {
  CreateStudentInput,
  DashboardPayload,
  DashboardStudentDto,
  UpdateGradesInput,
  UpdateSchoolInput,
} from "@/lib/db-service";
import type { EligibilityDecision } from "@/lib/eligibility";
import AddStudentModal from "./AddStudentModal";
import BackupRestorePanel from "./BackupRestorePanel";
import CorrectionRequestsPanel from "./CorrectionRequestsPanel";
import DeclineRequestsPanel from "./DeclineRequestsPanel";
import EligibilityDecisionModal from "./EligibilityDecisionModal";
import ExcelImportModal from "./ExcelImportModal";
import FillQuotaModal from "./FillQuotaModal";
import GradeEditorModal from "./GradeEditorModal";
import GradeVerificationMonitorPanel from "./GradeVerificationMonitorPanel";
import KpiAndChartSection from "./KpiAndChartSection";
import RankingTable from "./RankingTable";
import SchoolConfigPanel, { type ConfigTab } from "./SchoolConfigPanel";
import SnpmbAccountsPanel from "./SnpmbAccountsPanel";
import TrendDetailModal from "./TrendDetailModal";
import UserManagementPanel from "./UserManagementPanel";

type DashboardTab =
  | "ranking"
  | "verification"
  | "snpmb-accounts"
  | "corrections"
  | "decline-requests"
  | "users"
  | "settings-school"
  | "settings-mapel"
  | "settings-peminatan"
  | "backup-restore";

const PAGE_META: Record<DashboardTab, { title: string; subtitle: string }> = {
  ranking: {
    title: "Pemeringkatan & Kuota SNBP",
    subtitle:
      "Ringkasan KPI, distribusi nilai, dan pemeringkatan siswa eligible",
  },
  verification: {
    title: "Monitoring Verifikasi Nilai Siswa",
    subtitle:
      "Pantau siswa yang sudah dan belum memfinalisasi nilai rapor per kelas",
  },
  "snpmb-accounts": {
    title: "Brankas Akun SNPMB Siswa Eligible",
    subtitle:
      "Simpan & bantu pulihkan catatan akun portal SNPMB (email & password terenkripsi AES-256-GCM)",
  },
  corrections: {
    title: "Pembetulan Nilai Rapor",
    subtitle: "Verifikasi pengajuan perbaikan nilai rapor dari siswa",
  },
  "decline-requests": {
    title: "Ajuan Tolak Eligible",
    subtitle:
      "Persetujuan atau penolakan pengajuan mundur eligible dari siswa",
  },
  users: {
    title: "Manajemen Akun",
    subtitle: "Kelola akun Administrator, Panitia, dan Portal Siswa",
  },
  "settings-school": {
    title: "Pengaturan Sekolah & Kuota",
    subtitle: "Identitas sekolah, akreditasi, mode kuota, dan semester aktif",
  },
  "settings-mapel": {
    title: "Pengaturan Pemetaan Mapel",
    subtitle:
      "Konversi kode singkatan mapel Excel (misal BIN = Bahasa Indonesia)",
  },
  "settings-peminatan": {
    title: "Pengaturan Kelas Peminatan",
    subtitle:
      "Pemetaan rombel/kelas ke kelompok peminatan untuk kuota SNBP",
  },
  "backup-restore": {
    title: "Backup & Restore Database",
    subtitle:
      "Cadangkan seluruh data ke file JSON dan pulihkan kapan saja dengan aman",
  },
};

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
  const [isDeletingStudent, setIsDeletingStudent] = useState(false);
  const [isSavingDecision, setIsSavingDecision] = useState(false);
  const [isExportingPdss, setIsExportingPdss] = useState(false);

  // Modals state
  const [editingStudent, setEditingStudent] =
    useState<DashboardStudentDto | null>(null);
  const [trendStudent, setTrendStudent] =
    useState<DashboardStudentDto | null>(null);
  const [decisionStudent, setDecisionStudent] =
    useState<DashboardStudentDto | null>(null);
  const [deletingStudent, setDeletingStudent] =
    useState<DashboardStudentDto | null>(null);
  const [showExcelModal, setShowExcelModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showFillQuotaModal, setShowFillQuotaModal] = useState(false);
  const [showTemplateMenu, setShowTemplateMenu] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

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

  const handleToggleGradeLock = async (student: DashboardStudentDto) => {
    const nextFinalized = !student.gradesFinalized;
    try {
      const res = await fetch(`/api/students/${student.id}/finalize-grades`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ finalized: nextFinalized }),
      });

      if (!res.ok) {
        const errMsg = await parseErrorMessage(
          res,
          "Gagal mengubah status kunci nilai siswa."
        );
        pushToast("error", "Gagal mengubah kunci nilai", errMsg);
        return;
      }

      const updated = (await res.json()) as DashboardPayload;
      setDashboard(updated);
      pushToast(
        "success",
        nextFinalized ? "Nilai siswa dikunci (Final)" : "Kunci nilai siswa dibuka",
        nextFinalized
          ? `Nilai rapor ${student.name} telah difinalisasi dan dikunci.`
          : `Nilai rapor ${student.name} sekarang dapat diubah/diajukan pembetulan kembali.`
      );
    } catch {
      pushToast("error", "Kesalahan jaringan", "Gagal menghubungi server.");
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

  const handleExportPdss = async () => {
    if (!dashboard || isExportingPdss) return;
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

    setIsExportingPdss(true);
    try {
      const res = await fetch("/api/export/pdss", { cache: "no-store" });
      if (!res.ok) {
        const msg = await parseErrorMessage(
          res,
          "Gagal mengunduh file Excel PDSS."
        );
        throw new Error(msg);
      }
      const blob = await res.blob();
      const safeSchool = dashboard.school.name
        .replace(/[^a-zA-Z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "");
      const safeNpsn = dashboard.school.npsn.replace(/[^a-zA-Z0-9]/g, "");
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `Data_Eligible_PDSS_${safeSchool}_${safeNpsn}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);

      pushToast(
        "success",
        "Export Excel PDSS berhasil diunduh",
        `${eligibleCount} siswa eligible diekspor ke Excel (.xlsx) rapi & siap PDSS.`
      );
    } catch (err) {
      pushToast(
        "error",
        "Gagal Export Excel PDSS",
        err instanceof Error ? err.message : "Terjadi kesalahan."
      );
    } finally {
      setIsExportingPdss(false);
    }
  };

  const selectTab = (tab: DashboardTab) => {
    setActiveTab(tab);
    setMobileSidebarOpen(false);
  };

  const isSettingsTab =
    activeTab === "settings-school" ||
    activeTab === "settings-mapel" ||
    activeTab === "settings-peminatan";

  const currentSettingsSection: ConfigTab =
    activeTab === "settings-mapel"
      ? "mapel"
      : activeTab === "settings-peminatan"
        ? "peminatan"
        : "school";

  const handleSettingsSectionChange = (section: ConfigTab) => {
    if (section === "mapel") setActiveTab("settings-mapel");
    else if (section === "peminatan") setActiveTab("settings-peminatan");
    else setActiveTab("settings-school");
  };

  const userInitials =
    user.name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "AD";

  const mapelCount = dashboard
    ? Object.keys(dashboard.school.subjectMapping ?? {}).length
    : 0;
  const classMappingCount = dashboard
    ? Object.keys(dashboard.school.classPeminatanMapping ?? {}).length
    : 0;

  return (
    <div className="min-h-screen bg-[#f8fafc]">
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

      {/* Mobile Sidebar Backdrop */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-gradient-to-b from-slate-950 via-slate-900 to-indigo-950 text-white shadow-2xl transition-transform duration-200 ease-out lg:translate-x-0 ${
          mobileSidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/95 p-1 shadow-sm ring-1 ring-white/20">
              <img
                src="/logo-smapra.png"
                alt="Logo SMA Negeri 1 Prambon"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold tracking-tight text-white">
                SNPMB Eligible
              </p>
              <p className="truncate text-[11px] font-medium text-indigo-200/80">
                PDSS • SNBP {dashboard?.school.academicYear ?? "2025/2026"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Tutup menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* School Badge Card */}
        <div className="border-b border-white/10 px-4 py-3">
          <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5">
            <p className="truncate text-xs font-bold text-white">
              {dashboard?.school.name ?? "Memuat sekolah..."}
            </p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] tabular-nums text-slate-300">
                NPSN {dashboard?.school.npsn ?? "—"}
              </span>
              {dashboard && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    dashboard.storageMode === "postgres"
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-amber-500/20 text-amber-300"
                  }`}
                >
                  <Database className="h-2.5 w-2.5" />
                  {dashboard.storageMode === "postgres" ? "PG" : "Lokal"}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {/* Group 1: Menu Utama */}
          <div>
            <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Menu Utama
            </p>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => selectTab("ranking")}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition ${
                  activeTab === "ranking"
                    ? "bg-indigo-500 text-white shadow-sm shadow-indigo-950/50"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Award className="h-4 w-4 shrink-0" />
                <span className="truncate">Pemeringkatan & Kuota</span>
              </button>

              <button
                type="button"
                onClick={() => selectTab("verification")}
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition ${
                  activeTab === "verification"
                    ? "bg-indigo-500 text-white shadow-sm shadow-indigo-950/50"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <ClipboardCheck className="h-4 w-4 shrink-0" />
                  <span className="truncate">Monitoring Verifikasi</span>
                </span>
                {dashboard && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                      activeTab === "verification"
                        ? "bg-white/20 text-white"
                        : "bg-emerald-500/20 text-emerald-300"
                    }`}
                  >
                    {dashboard.students.filter((s) => s.gradesFinalized).length}/
                    {dashboard.students.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => selectTab("snpmb-accounts")}
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition ${
                  activeTab === "snpmb-accounts"
                    ? "bg-indigo-500 text-white shadow-sm shadow-indigo-950/50"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <KeyRound className="h-4 w-4 shrink-0" />
                  <span className="truncate">Akun SNPMB Siswa</span>
                </span>
                {dashboard && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                      activeTab === "snpmb-accounts"
                        ? "bg-white/20 text-white"
                        : "bg-indigo-500/25 text-indigo-200"
                    }`}
                  >
                    {
                      dashboard.students.filter(
                        (s) => s.status === "ELIGIBLE" && s.hasSnpmbAccount
                      ).length
                    }
                    /
                    {
                      dashboard.students.filter((s) => s.status === "ELIGIBLE")
                        .length
                    }
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => selectTab("corrections")}
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition ${
                  activeTab === "corrections"
                    ? "bg-indigo-500 text-white shadow-sm shadow-indigo-950/50"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <FileEdit className="h-4 w-4 shrink-0" />
                  <span className="truncate">Pembetulan Nilai</span>
                </span>
                {dashboard && dashboard.pendingCorrectionsCount > 0 && (
                  <span className="rounded-full bg-amber-500 px-2 py-0.5 font-mono text-[10px] font-extrabold tabular-nums text-white">
                    {dashboard.pendingCorrectionsCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => selectTab("decline-requests")}
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition ${
                  activeTab === "decline-requests"
                    ? "bg-indigo-500 text-white shadow-sm shadow-indigo-950/50"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <UserMinus className="h-4 w-4 shrink-0" />
                  <span className="truncate">Ajuan Tolak Eligible</span>
                </span>
                {dashboard && dashboard.pendingDeclineRequestsCount > 0 && (
                  <span className="rounded-full bg-rose-500 px-2 py-0.5 font-mono text-[10px] font-extrabold tabular-nums text-white">
                    {dashboard.pendingDeclineRequestsCount}
                  </span>
                )}
              </button>

              {user.role === "ADMIN" && (
                <button
                  type="button"
                  onClick={() => selectTab("users")}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition ${
                    activeTab === "users"
                      ? "bg-indigo-500 text-white shadow-sm shadow-indigo-950/50"
                      : "text-slate-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span className="truncate">Manajemen Akun</span>
                </button>
              )}
            </div>
          </div>

          {/* Group 2: Pengaturan */}
          <div>
            <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Pengaturan
            </p>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => selectTab("settings-school")}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition ${
                  activeTab === "settings-school"
                    ? "bg-indigo-500 text-white shadow-sm shadow-indigo-950/50"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Building2 className="h-4 w-4 shrink-0" />
                <span className="truncate">Sekolah & Kuota</span>
              </button>

              <button
                type="button"
                onClick={() => selectTab("settings-mapel")}
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition ${
                  activeTab === "settings-mapel"
                    ? "bg-indigo-500 text-white shadow-sm shadow-indigo-950/50"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <BookOpen className="h-4 w-4 shrink-0" />
                  <span className="truncate">Pemetaan Mapel</span>
                </span>
                {mapelCount > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                      activeTab === "settings-mapel"
                        ? "bg-white/20 text-white"
                        : "bg-white/10 text-slate-300"
                    }`}
                  >
                    {mapelCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => selectTab("settings-peminatan")}
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition ${
                  activeTab === "settings-peminatan"
                    ? "bg-indigo-500 text-white shadow-sm shadow-indigo-950/50"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <Layers className="h-4 w-4 shrink-0" />
                  <span className="truncate">Kelas Peminatan</span>
                </span>
                {classMappingCount > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                      activeTab === "settings-peminatan"
                        ? "bg-white/20 text-white"
                        : "bg-white/10 text-slate-300"
                    }`}
                  >
                    {classMappingCount}
                  </span>
                )}
              </button>

              {user.role === "ADMIN" && (
                <button
                  type="button"
                  onClick={() => selectTab("backup-restore")}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition ${
                    activeTab === "backup-restore"
                      ? "bg-indigo-500 text-white shadow-sm shadow-indigo-950/50"
                      : "text-slate-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Database className="h-4 w-4 shrink-0" />
                  <span className="truncate">Backup & Restore</span>
                </button>
              )}
            </div>
          </div>
        </nav>

        {/* Sidebar Footer: User Profile & Logout */}
        <div className="border-t border-white/10 p-3">
          <div className="flex items-center gap-2.5 rounded-xl bg-white/5 px-3 py-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500/30 text-xs font-extrabold text-indigo-200 ring-1 ring-indigo-400/40">
              {userInitials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold leading-tight text-white">
                {user.name}
              </p>
              <span
                className={`mt-0.5 inline-flex rounded px-1.5 py-0.5 text-[9px] font-extrabold tracking-wider ${
                  user.role === "ADMIN"
                    ? "bg-indigo-500/30 text-indigo-200"
                    : "bg-sky-500/30 text-sky-200"
                }`}
              >
                {user.role}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void onLogout()}
              title="Keluar dari akun"
              className="rounded-lg p-2 text-slate-300 transition hover:bg-rose-500/20 hover:text-rose-200"
              aria-label="Keluar dari akun"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Layout Container (offset by sidebar on lg+) */}
      <div className="flex min-h-screen flex-col lg:pl-64">
        {/* Slim Sticky Topbar */}
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 lg:hidden"
                aria-label="Buka menu navigasi"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-sm font-extrabold tracking-tight text-slate-900 sm:text-base">
                  {PAGE_META[activeTab].title}
                </h1>
                <p className="hidden truncate text-xs text-slate-500 sm:block">
                  {PAGE_META[activeTab].subtitle}
                </p>
              </div>
            </div>

            {/* Quick Action Toolbar */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                disabled={!dashboard}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
              >
                <UserPlus className="h-4 w-4 text-indigo-600" />
                <span className="hidden sm:inline">Tambah Siswa</span>
              </button>

              <button
                type="button"
                onClick={() => setShowFillQuotaModal(true)}
                disabled={!dashboard}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 shadow-sm transition hover:bg-indigo-100 disabled:opacity-50"
                title="Tambahkan siswa cadangan ke Eligible secara otomatis atau manual"
              >
                <UserCheck className="h-4 w-4 text-indigo-600" />
                <span className="hidden sm:inline">Lengkapi Kuota</span>
              </button>

              {/* Template Excel Dropdown */}
              <div className="relative" ref={templateMenuRef}>
                <button
                  type="button"
                  onClick={() => setShowTemplateMenu((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 hover:text-slate-900"
                >
                  <FileSpreadsheet className="h-4 w-4 text-sky-600" />
                  <span className="hidden sm:inline">Template Excel</span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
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
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowExcelModal(true)}
                disabled={!dashboard}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span>Import Excel</span>
              </button>

              <button
                type="button"
                onClick={() => void handleExportPdss()}
                disabled={!dashboard || isExportingPdss}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
              >
                {isExportingPdss ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                <span className="hidden md:inline">Export PDSS (.xlsx)</span>
              </button>

              <a
                href="/laporan-eligible"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-slate-800"
                title="Buka pratinjau cetak & simpan laporan PDF siswa eligible"
              >
                <Printer className="h-4 w-4" />
                <span className="hidden md:inline">Cetak PDF</span>
              </a>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8">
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
                  {/* 0. Status Tahapan Portal Siswa & Progres Finalisasi Nilai */}
                  {(() => {
                    const totalSiswa = dashboard.students.length;
                    const finalizedCount = dashboard.students.filter(
                      (s) => s.gradesFinalized
                    ).length;
                    const pct =
                      totalSiswa > 0
                        ? Math.round((finalizedCount / totalSiswa) * 100)
                        : 0;
                    const isPublished =
                      dashboard.school.showEligibilityToStudents;

                    return (
                      <section
                        className={`flex flex-col justify-between gap-4 rounded-2xl border px-5 py-4 shadow-soft sm:flex-row sm:items-center ${
                          isPublished
                            ? "border-emerald-200/80 bg-emerald-50/60"
                            : "border-indigo-200/80 bg-indigo-50/60"
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                                isPublished
                                  ? "bg-emerald-600 text-white"
                                  : "bg-indigo-600 text-white"
                              }`}
                            >
                              {isPublished
                                ? "TAHAP PENGUMUMAN ELIGIBLE AKTIF"
                                : "TAHAP VERIFIKASI NILAI SISWA"}
                            </span>
                            <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-[11px] font-bold text-slate-700 ring-1 ring-slate-200">
                              Finalisasi Nilai: {finalizedCount}/{totalSiswa} siswa ({pct}%)
                            </span>
                          </div>
                          <p className="text-xs text-slate-600">
                            {isPublished
                              ? "Status Eligible, peringkat, konfirmasi terima/tolak, dan pilihan jurusan saat ini TAMPIL di akun siswa."
                              : "Status Eligible, peringkat, dan pilihan jurusan saat ini DISEMBUNYIKAN dari akun siswa agar siswa fokus verifikasi & finalisasi nilai rapor."}
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={isSavingSchool}
                          onClick={() =>
                            void handleSaveSchool({
                              showEligibilityToStudents: !isPublished,
                            })
                          }
                          className={`inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-xl px-4 py-2.5 text-xs font-bold shadow-sm transition disabled:opacity-50 sm:self-center ${
                            isPublished
                              ? "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                              : "bg-emerald-600 text-white hover:bg-emerald-700"
                          }`}
                        >
                          {isSavingSchool ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <ShieldCheck className="h-3.5 w-3.5" />
                          )}
                          {isPublished
                            ? "Sembunyikan Kembali (Mode Verifikasi)"
                            : "Publikasikan Status Eligible ke Siswa"}
                        </button>
                      </section>
                    );
                  })()}

                  {/* 1. Dashboard KPI & Grafik Distribusi */}
                  <KpiAndChartSection
                    school={dashboard.school}
                    quota={dashboard.quota}
                    cutoffScore={dashboard.cutoffScore}
                    summary={dashboard.summary}
                    majorBreakdown={dashboard.majorBreakdown}
                    quotaMode={dashboard.school.quotaMode}
                    students={dashboard.students}
                  />

                  {/* 2. Tabel Pemeringkatan Interaktif */}
                  <RankingTable
                    students={dashboard.students}
                    majorBreakdown={dashboard.majorBreakdown}
                    onEditGrades={(student) => setEditingStudent(student)}
                    onViewTrend={(student) => setTrendStudent(student)}
                    onConfirmDecision={(student) => setDecisionStudent(student)}
                    onToggleGradeLock={(student) =>
                      void handleToggleGradeLock(student)
                    }
                    onRequestDelete={(student) => setDeletingStudent(student)}
                  />
                </>
              )}

              {isSettingsTab && (
                <SchoolConfigPanel
                  school={dashboard.school}
                  isSaving={isSavingSchool}
                  onSave={handleSaveSchool}
                  activeSection={currentSettingsSection}
                  onSectionChange={handleSettingsSectionChange}
                  standalone
                />
              )}

              {activeTab === "verification" && (
                <GradeVerificationMonitorPanel
                  students={dashboard.students}
                  onToggleGradeLock={handleToggleGradeLock}
                  onNotify={pushToast}
                />
              )}

              {activeTab === "snpmb-accounts" && (
                <SnpmbAccountsPanel
                  students={dashboard.students}
                  onDashboardUpdated={(updated) => setDashboard(updated)}
                  onNotify={pushToast}
                />
              )}

              {activeTab === "corrections" && (
                <CorrectionRequestsPanel
                  students={dashboard.students}
                  onDashboardUpdated={(updated) => setDashboard(updated)}
                  onNotify={pushToast}
                />
              )}

              {activeTab === "decline-requests" && (
                <DeclineRequestsPanel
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

              {activeTab === "backup-restore" && user.role === "ADMIN" && (
                <BackupRestorePanel
                  onDashboardUpdated={(updated) => setDashboard(updated)}
                  onNotify={pushToast}
                />
              )}

              {/* Footer Note */}
              <footer className="flex flex-col items-center justify-between gap-2 rounded-2xl border border-slate-200/70 bg-white/70 px-5 py-3.5 text-xs text-slate-500 sm:flex-row">
                <p>
                  <span className="font-semibold text-slate-700">
                    Aturan Tie-Breaker SNPMB:
                  </span>{" "}
                  1) Total Rerata S1–S5 → 2) Poin Prestasi (Top 3) → 3) Tren
                  Nilai (S5 − S1) → 4) Urutan NISN.
                </p>
                <p className="font-mono text-[11px] tabular-nums text-slate-400">
                  SNPMB Eligible Engine • {dashboard.school.academicYear}
                </p>
              </footer>
            </>
          )}
        </main>
      </div>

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

      {showExcelModal && (
        <ExcelImportModal
          defaultClassMapping={dashboard?.school.classPeminatanMapping}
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

      {showFillQuotaModal && dashboard && (
        <FillQuotaModal
          dashboard={dashboard}
          onClose={() => setShowFillQuotaModal(false)}
          onUpdated={(updated) => setDashboard(updated)}
          onNotify={pushToast}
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
