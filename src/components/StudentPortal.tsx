"use client";

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Compass,
  ExternalLink,
  FileEdit,
  Info,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Paperclip,
  RefreshCw,
  Send,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Upload,
  X,
  XCircle,
} from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { SessionUser } from "@/lib/auth";
import type {
  EligibilityDeclineRequestDto,
  GradeCorrectionRequestDto,
  StudentPortalPayload,
} from "@/lib/db-service";
import { aggregateSubjectGrades } from "@/lib/eligibility";
import {
  groupSubjectGradesForSemester,
  sortSubjectGradesByErapor,
} from "@/lib/subject-order";
import StudentSnpmbAccountSection from "./StudentSnpmbAccountSection";
import UniversityChoicesSection from "./UniversityChoicesSection";

type PortalTab = "overview" | "choices" | "snpmb-account";

interface StudentPortalProps {
  user: SessionUser;
  onLogout: () => Promise<void>;
}

interface SemesterChartPoint {
  label: string;
  semester: number;
  average: number;
  subjectCount: number;
}

interface PortalTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{
    payload?: SemesterChartPoint;
  }>;
}

function StudentTrendTooltip({ active, payload }: PortalTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;
  return (
    <div className="rounded-xl border border-slate-700 bg-slate-900/95 px-3.5 py-2.5 text-white shadow-premium">
      <p className="text-xs font-bold text-slate-200">
        Semester {item.semester}
      </p>
      <p className="mt-1 font-mono text-base font-extrabold tabular-nums text-indigo-300">
        {item.average > 0 ? item.average.toFixed(2) : "Belum ada nilai"}
      </p>
      <p className="mt-0.5 text-[11px] text-slate-400">
        {item.subjectCount} mata pelajaran
      </p>
    </div>
  );
}

function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export default function StudentPortal({ user, onLogout }: StudentPortalProps) {
  const [portalTab, setPortalTab] = useState<PortalTab>("overview");
  const [data, setData] = useState<StudentPortalPayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeSem, setActiveSem] = useState<1 | 2 | 3 | 4 | 5>(1);

  // Correction modal state
  const [showCorrectionModal, setShowCorrectionModal] = useState(false);
  const [corrSemester, setCorrSemester] = useState<number>(1);
  const [corrSubject, setCorrSubject] = useState<string>("");
  const [corrRequestedScore, setCorrRequestedScore] = useState<string>("");
  const [corrReason, setCorrReason] = useState<string>("");
  const [corrEvidenceFile, setCorrEvidenceFile] = useState<File | null>(null);
  const [editingCorrectionId, setEditingCorrectionId] = useState<string | null>(
    null
  );
  const [editingCorrectionHasEvidence, setEditingCorrectionHasEvidence] =
    useState(false);
  const [isSubmittingCorr, setIsSubmittingCorr] = useState(false);
  const [corrError, setCorrError] = useState<string | null>(null);

  // Student grade verification & finalization state
  const [showFinalizeModal, setShowFinalizeModal] = useState(false);
  const [finalizeChecked, setFinalizeChecked] = useState(false);
  const [isFinalizingGrades, setIsFinalizingGrades] = useState(false);
  const [finalizeError, setFinalizeError] = useState<string | null>(null);

  // Student eligibility accept / decline-request state
  const [showDeclineModal, setShowDeclineModal] = useState(false);
  const [declineReason, setDeclineReason] = useState("");
  const [isSubmittingDecision, setIsSubmittingDecision] = useState(false);
  const [declineError, setDeclineError] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const showToast = useCallback((type: "success" | "error", text: string) => {
    setToast({ type, text });
    window.setTimeout(() => setToast(null), 4200);
  }, []);

  const fetchPortal = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/student/me", { cache: "no-store" });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Gagal memuat data portal siswa.");
      }
      const payload = (await res.json()) as StudentPortalPayload;
      setData(payload);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "Terjadi kesalahan memuat data."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchPortal();
  }, [fetchPortal]);

  const student = data?.student ?? null;

  const agg = useMemo(
    () => aggregateSubjectGrades(student?.subjectGrades ?? []),
    [student?.subjectGrades]
  );

  const chartData = useMemo<SemesterChartPoint[]>(() => {
    if (!student) return [];
    return [1, 2, 3, 4, 5].map((sem, idx) => ({
      label: `Sem ${sem}`,
      semester: sem,
      average: student.semesters[idx],
      subjectCount: agg.subjectCountBySemester[idx],
    }));
  }, [student, agg.subjectCountBySemester]);

  const yDomain = useMemo<[number, number]>(() => {
    if (!student) return [60, 100];
    const nonZero = student.semesters.filter((v) => v > 0);
    if (nonZero.length === 0) return [60, 100];
    const min = Math.min(...nonZero);
    return [Math.max(0, Math.floor((min - 5) / 5) * 5), 100];
  }, [student]);

  const activeSemesterSubjects = useMemo(() => {
    if (!student) return [];
    return sortSubjectGradesByErapor(
      student.subjectGrades.filter((g) => g.semester === activeSem)
    );
  }, [student, activeSem]);

  const activeSemesterGroups = useMemo(
    () => groupSubjectGradesForSemester(activeSem, activeSemesterSubjects),
    [activeSem, activeSemesterSubjects]
  );

  const subjectsInCorrSemester = useMemo(() => {
    if (!student) return [];
    return sortSubjectGradesByErapor(
      student.subjectGrades.filter((g) => g.semester === corrSemester)
    );
  }, [student, corrSemester]);

  const currentRecordedScore = useMemo(() => {
    const found = subjectsInCorrSemester.find(
      (g) => g.subjectName === corrSubject
    );
    return found ? found.score : null;
  }, [subjectsInCorrSemester, corrSubject]);

  const openCorrectionFor = (semester: number, subjectName?: string) => {
    setCorrSemester(semester);
    const list = sortSubjectGradesByErapor(
      (student?.subjectGrades ?? []).filter((g) => g.semester === semester)
    );
    const chosen = subjectName ?? list[0]?.subjectName ?? "";
    setCorrSubject(chosen);
    const matched = list.find((g) => g.subjectName === chosen);
    setCorrRequestedScore(matched && matched.score > 0 ? String(matched.score) : "");
    setCorrReason("");
    setCorrEvidenceFile(null);
    setEditingCorrectionId(null);
    setEditingCorrectionHasEvidence(false);
    setCorrError(null);
    setShowCorrectionModal(true);
  };

  const openEditCorrection = (req: GradeCorrectionRequestDto) => {
    setEditingCorrectionId(req.id);
    setEditingCorrectionHasEvidence(Boolean(req.hasEvidence));
    setCorrSemester(req.semester);
    setCorrSubject(req.subjectName);
    setCorrRequestedScore(String(Math.round(req.requestedScore)));
    setCorrReason(req.reason);
    setCorrEvidenceFile(null);
    setCorrError(null);
    setShowCorrectionModal(true);
  };

  const handleSemesterSelectInModal = (sem: number) => {
    setCorrSemester(sem);
    const list = sortSubjectGradesByErapor(
      (student?.subjectGrades ?? []).filter((g) => g.semester === sem)
    );
    const first = list[0];
    setCorrSubject(first?.subjectName ?? "");
    setCorrRequestedScore(first && first.score > 0 ? String(first.score) : "");
  };

  const handleSubmitCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingCorr) return;
    const scoreNum = Number(corrRequestedScore);
    if (!corrSubject) {
      setCorrError("Pilih mata pelajaran terlebih dahulu.");
      return;
    }
    if (!Number.isFinite(scoreNum) || scoreNum <= 0 || scoreNum > 100) {
      setCorrError("Nilai usulan harus berada antara 1 s.d. 100.");
      return;
    }
    if (corrReason.trim().length < 5) {
      setCorrError("Tuliskan alasan pengajuan minimal 5 karakter.");
      return;
    }
    const isEditing = Boolean(editingCorrectionId);
    if (!corrEvidenceFile && (!isEditing || !editingCorrectionHasEvidence)) {
      setCorrError(
        "Wajib mengunggah bukti scan rapor (format PDF, JPG, atau PNG)."
      );
      return;
    }
    if (corrEvidenceFile && corrEvidenceFile.size > 3 * 1024 * 1024) {
      setCorrError("Ukuran file scan rapor maksimal 3 MB.");
      return;
    }

    setIsSubmittingCorr(true);
    setCorrError(null);
    try {
      const formData = new FormData();
      if (!isEditing) {
        formData.append("semester", String(corrSemester));
        formData.append("subjectName", corrSubject);
      }
      formData.append("requestedScore", String(scoreNum));
      formData.append("reason", corrReason.trim());
      if (corrEvidenceFile) {
        formData.append("evidence", corrEvidenceFile);
      }

      const res = await fetch(
        isEditing
          ? `/api/corrections/${editingCorrectionId}`
          : "/api/corrections",
        {
          method: isEditing ? "PUT" : "POST",
          body: formData,
        }
      );

      const body = (await res.json()) as {
        correction?: GradeCorrectionRequestDto;
        error?: string;
      };
      if (!res.ok) {
        setCorrError(body.error ?? "Gagal mengirim pengajuan pembetulan.");
        return;
      }

      setShowCorrectionModal(false);
      setCorrEvidenceFile(null);
      setEditingCorrectionId(null);
      setEditingCorrectionHasEvidence(false);
      showToast(
        "success",
        isEditing
          ? "Pengajuan berhasil diperbaiki & dikirim ulang untuk verifikasi Panitia."
          : "Pengajuan pembetulan nilai & bukti scan rapor berhasil dikirim ke Panitia SNBP."
      );
      await fetchPortal();
    } catch {
      setCorrError("Gagal menghubungi server.");
    } finally {
      setIsSubmittingCorr(false);
    }
  };

  const pendingDeclineRequest = useMemo<EligibilityDeclineRequestDto | null>(() => {
    const list = data?.declineRequests ?? [];
    return list.find((r) => r.status === "PENDING") ?? null;
  }, [data?.declineRequests]);

  const hasPendingCorrection = useMemo(
    () => (data?.correctionRequests ?? []).some((r) => r.status === "PENDING"),
    [data?.correctionRequests]
  );

  const handleFinalizeGrades = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!finalizeChecked || isFinalizingGrades) return;
    setIsFinalizingGrades(true);
    setFinalizeError(null);
    try {
      const res = await fetch("/api/student/finalize-grades", {
        method: "POST",
      });
      const body = (await res.json().catch(() => ({}))) as {
        portal?: StudentPortalPayload;
        error?: string;
      };
      if (!res.ok || !body.portal) {
        setFinalizeError(body.error ?? "Gagal memfinalisasi nilai rapor.");
        return;
      }
      setData(body.portal);
      setShowFinalizeModal(false);
      setFinalizeChecked(false);
      showToast(
        "success",
        "Verifikasi berhasil! Nilai rapor Anda telah difinalisasi dan dikunci."
      );
    } catch {
      setFinalizeError("Gagal menghubungi server.");
    } finally {
      setIsFinalizingGrades(false);
    }
  };

  const handleAcceptEligible = async () => {
    if (isSubmittingDecision) return;
    setIsSubmittingDecision(true);
    try {
      const res = await fetch("/api/student/decision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "ACCEPT" }),
      });
      const body = (await res.json()) as {
        portal?: StudentPortalPayload;
        error?: string;
      };
      if (!res.ok || !body.portal) {
        showToast(
          "error",
          body.error ?? "Gagal mengonfirmasi penerimaan hak eligible."
        );
        return;
      }
      setData(body.portal);
      showToast(
        "success",
        "Konfirmasi Menerima Hak Eligible SNBP berhasil disimpan."
      );
    } catch {
      showToast("error", "Gagal menghubungi server.");
    } finally {
      setIsSubmittingDecision(false);
    }
  };

  const handleSubmitDeclineRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingDecision) return;
    if (declineReason.trim().length < 10) {
      setDeclineError("Tuliskan alasan penolakan minimal 10 karakter.");
      return;
    }
    setIsSubmittingDecision(true);
    setDeclineError(null);
    try {
      const res = await fetch("/api/student/decision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "REQUEST_DECLINE",
          reason: declineReason.trim(),
        }),
      });
      const body = (await res.json()) as {
        portal?: StudentPortalPayload;
        error?: string;
      };
      if (!res.ok || !body.portal) {
        setDeclineError(
          body.error ?? "Gagal mengirim pengajuan penolakan eligible."
        );
        return;
      }
      setData(body.portal);
      setShowDeclineModal(false);
      setDeclineReason("");
      showToast(
        "success",
        "Pengajuan tolak eligible berhasil dikirim. Status Anda tetap Eligible sampai disetujui Panitia SNBP."
      );
    } catch {
      setDeclineError("Gagal menghubungi server.");
    } finally {
      setIsSubmittingDecision(false);
    }
  };

  const heroConfig = useMemo(() => {
    if (!student) return null;
    if (student.status === "ELIGIBLE") {
      return {
        gradient: "from-emerald-600 via-emerald-700 to-teal-700",
        badge: "ELIGIBLE SNBP",
        headline: "Selamat! Anda Masuk Kuota Siswa Eligible SNBP",
        subtext:
          "Peringkat nilai rapor Anda berada dalam kuota resmi sekolah. Pastikan seluruh dokumen & konfirmasi resmi telah dilengkapi.",
      };
    }
    if (student.status === "DECLINED") {
      return {
        gradient: "from-rose-600 via-rose-700 to-slate-800",
        badge: "MENGUNDURKAN DIRI",
        headline: "Status Eligible: Menolak / Mengundurkan Diri",
        subtext:
          "Berdasarkan pencatatan Panitia SNBP, Anda tercatat mengundurkan diri dari jalur SNBP dan kursi kuota telah dialihkan ke peringkat berikutnya.",
      };
    }
    if (student.status === "INCOMPLETE_DATA") {
      return {
        gradient: "from-amber-600 via-amber-700 to-orange-700",
        badge: "PERLU VERIFIKASI",
        headline: "Data Administrasi atau Rapor Belum Lengkap",
        subtext:
          student.adminIssues.join(" • ") ||
          "Segera hubungi Panitia SNBP atau Guru BK untuk melengkapi data Anda.",
      };
    }
    return {
      gradient: "from-slate-700 via-slate-800 to-indigo-900",
      badge: "CADANGAN",
      headline: "Status Saat Ini: Kandidat Cadangan SNBP",
      subtext:
        "Nilai Anda berada di luar batas kuota saat ini. Anda berpeluang naik menjadi Eligible apabila terdapat siswa eligible yang mengundurkan diri.",
    };
  }, [student]);

  const decisionBadge = useMemo(() => {
    if (!student) return null;
    if (student.eligibilityDecision === "ACCEPTED") {
      return {
        label: "Diterima (Konfirmasi Resmi)",
        style: "bg-emerald-500/20 text-emerald-100 border-emerald-300/30",
      };
    }
    if (student.eligibilityDecision === "DECLINED") {
      return {
        label: "Menolak / Mengundurkan Diri",
        style: "bg-rose-500/25 text-rose-100 border-rose-300/30",
      };
    }
    return {
      label: "Menunggu Konfirmasi Panitia",
      style: "bg-white/15 text-white border-white/25",
    };
  }, [student]);

  return (
    <div className="min-h-screen bg-[#f8fafc] pb-14">
      {/* Toast */}
      {toast && (
        <div className="animate-toast-in fixed right-4 top-4 z-50 flex max-w-sm items-center gap-2.5 rounded-2xl border border-emerald-200 bg-white px-4 py-3.5 text-xs font-semibold text-slate-800 shadow-premium">
          {toast.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Executive Header */}
      <header className="relative overflow-hidden bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="relative mx-auto flex max-w-6xl flex-col justify-between gap-4 px-4 py-5 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/95 p-1.5 shadow-sm ring-1 ring-white/25">
              <img
                src="/logo-smapra.png"
                alt="Logo SMA Negeri 1 Prambon"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-emerald-400/30 bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-200">
                  Portal Siswa • SISWA
                </span>
                {data && (
                  <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-slate-200">
                    TA {data.school.academicYear}
                  </span>
                )}
              </div>
              <h1 className="mt-1 text-lg font-extrabold tracking-tight text-white sm:text-xl">
                {data?.school.name ?? "Portal Siswa SNPMB (SNBP)"}
              </h1>
              <p className="text-xs text-slate-300">
                {data ? `NPSN ${data.school.npsn} • ` : ""}
                <span className="font-semibold text-white">{user.name}</span> (
                <span className="font-mono tabular-nums text-indigo-200">
                  {user.username}
                </span>
                )
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void onLogout()}
            className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-rose-500/20 hover:border-rose-400/40 sm:self-center"
          >
            <LogOut className="h-4 w-4" />
            Keluar
          </button>
        </div>
      </header>

      {/* Internal Portal Navigation Tabs — hanya tampil saat tahap pengumuman eligible sudah dibuka */}
      {student && data?.school.showEligibilityToStudents && (
        <div className="border-b border-slate-200/80 bg-white/90 backdrop-blur-sm">
          <div className="mx-auto flex max-w-6xl items-center gap-1.5 overflow-x-auto px-4 py-2.5 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() => setPortalTab("overview")}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                portalTab === "overview"
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <BookOpen className="h-4 w-4" />
              Ringkasan & Nilai Rapor
            </button>

            <button
              type="button"
              onClick={() => setPortalTab("choices")}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                portalTab === "choices"
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Compass className="h-4 w-4" />
              Pilihan Jurusan & Acuan Keketatan SNPMB
              {(() => {
                const count =
                  (student.universityChoice1Program ? 1 : 0) +
                  (student.universityChoice2Program ? 1 : 0);
                return (
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                      count === 2
                        ? portalTab === "choices"
                          ? "bg-emerald-500/30 text-emerald-200"
                          : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                        : count === 1
                        ? portalTab === "choices"
                          ? "bg-indigo-500/30 text-indigo-200"
                          : "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200"
                        : portalTab === "choices"
                        ? "bg-white/20 text-white"
                        : "bg-amber-50 text-amber-700 ring-1 ring-amber-200"
                    }`}
                  >
                    {count > 0 ? `${count}/2 Terisi` : "Belum Diisi"}
                  </span>
                );
              })()}
            </button>

            {student.status === "ELIGIBLE" && (
              <button
                type="button"
                onClick={() => setPortalTab("snpmb-account")}
                className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                  portalTab === "snpmb-account"
                    ? "bg-slate-900 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <KeyRound className="h-4 w-4" />
                Brankas Akun SNPMB
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                    student.snpmbAccountStatus === "SIMPAN_PERMANEN"
                      ? portalTab === "snpmb-account"
                        ? "bg-emerald-500/30 text-emerald-200"
                        : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                      : student.hasSnpmbAccount
                      ? portalTab === "snpmb-account"
                        ? "bg-indigo-500/30 text-indigo-200"
                        : "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200"
                      : portalTab === "snpmb-account"
                      ? "bg-white/20 text-white"
                      : "bg-amber-50 text-amber-700 ring-1 ring-amber-200"
                  }`}
                >
                  {student.snpmbAccountStatus === "SIMPAN_PERMANEN"
                    ? "Permanen"
                    : student.hasSnpmbAccount
                    ? "Tersimpan"
                    : "Belum Diisi"}
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main */}
      <main className="mx-auto max-w-6xl space-y-6 px-4 pt-6 sm:px-6 lg:px-8">
        {isLoading ? (
          <div className="space-y-5">
            <div className="h-48 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            <div className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          </div>
        ) : loadError || !data || !student || !heroConfig ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-white px-6 py-16 text-center shadow-soft">
            <AlertTriangle className="h-8 w-8 text-rose-500" />
            <h2 className="mt-3 text-base font-bold text-slate-900">
              Gagal Memuat Portal Siswa
            </h2>
            <p className="mt-1 max-w-md text-xs text-slate-500">
              {loadError ?? "Data siswa tidak ditemukan."}
            </p>
            <button
              type="button"
              onClick={() => void fetchPortal()}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <RefreshCw className="h-4 w-4" />
              Coba Lagi
            </button>
          </div>
        ) : portalTab === "choices" && data.school.showEligibilityToStudents ? (
          <UniversityChoicesSection
            student={student}
            school={data.school}
            onPortalUpdated={(updatedPortal) => setData(updatedPortal)}
            onNotify={showToast}
          />
        ) : portalTab === "snpmb-account" &&
          data.school.showEligibilityToStudents &&
          student.status === "ELIGIBLE" ? (
          <StudentSnpmbAccountSection
            onNotify={showToast}
            onSaved={fetchPortal}
          />
        ) : (
          <>
            {/* 1. Hero Banner: Tahap Verifikasi Nilai vs Tahap Pengumuman Eligible */}
            {!data.school.showEligibilityToStudents ? (
              <section
                className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${
                  student.gradesFinalized
                    ? "from-emerald-600 via-emerald-700 to-teal-700"
                    : "from-slate-800 via-indigo-900 to-slate-900"
                } p-6 text-white shadow-premium sm:p-7`}
              >
                <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
                <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
                  <div className="max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-3 py-1 text-[11px] font-extrabold tracking-wider">
                        <BookOpen className="h-3.5 w-3.5" />
                        TAHAP VERIFIKASI NILAI
                      </span>
                      {student.gradesFinalized ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/40 bg-emerald-400/20 px-3 py-1 text-[11px] font-bold text-emerald-100">
                          <Lock className="h-3.5 w-3.5" />
                          Nilai Final & Terkunci
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-400/20 px-3 py-1 text-[11px] font-bold text-amber-100">
                          <Clock className="h-3.5 w-3.5" />
                          Menunggu Verifikasi & Finalisasi Anda
                        </span>
                      )}
                    </div>

                    <h2 className="mt-3 text-xl font-extrabold tracking-tight sm:text-2xl">
                      {student.gradesFinalized
                        ? "Terima Kasih! Nilai Rapor Anda Sudah Terverifikasi & Terkunci"
                        : "Periksa & Finalisasi Nilai Rapor Semester 1–5 Anda"}
                    </h2>

                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] font-medium text-white/90">
                      {student.className && (
                        <span className="rounded-md border border-white/20 bg-white/10 px-2 py-0.5 font-mono font-bold">
                          Kelas {student.className}
                        </span>
                      )}
                      <span className="rounded-md border border-white/20 bg-white/10 px-2 py-0.5 font-semibold">
                        {student.major}
                      </span>
                      {student.nis && (
                        <span className="font-mono text-white/80">
                          NIS {student.nis}
                        </span>
                      )}
                    </div>

                    <p className="mt-2.5 text-xs leading-relaxed text-white/85 sm:text-sm">
                      {student.gradesFinalized
                        ? "Seluruh nilai rapor Anda telah terkunci. Status Siswa Eligible, peringkat, dan pengisian pilihan jurusan akan diumumkan oleh sekolah setelah seluruh tahap verifikasi nilai selesai."
                        : "Saat ini sekolah berada pada Tahap Verifikasi Nilai. Cocokkan seluruh nilai rapor Semester 1–5 di bawah dengan buku rapor asli Anda, ajukan pembetulan bila ada selisih, lalu klik Finalisasi & Kunci Nilai. Informasi status Eligible dan pilihan jurusan akan dibuka setelah verifikasi selesai."}
                    </p>
                  </div>

                  {/* Key Numbers (tanpa Peringkat / Cutoff Eligible) */}
                  <div className="grid shrink-0 grid-cols-2 gap-3">
                    <div className="rounded-2xl border border-white/15 bg-black/15 px-5 py-3.5 text-center backdrop-blur-sm">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-white/75">
                        Rerata S1–S{data.school.activeSemesters}
                      </p>
                      <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums">
                        {student.averageScore > 0
                          ? student.averageScore.toFixed(2)
                          : "—"}
                      </p>
                      <p className="mt-0.5 text-[10px] text-white/75">
                        {student.major}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-white/15 bg-black/15 px-5 py-3.5 text-center backdrop-blur-sm">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-white/75">
                        Status Nilai
                      </p>
                      <p className="mt-1 text-base font-extrabold">
                        {student.gradesFinalized ? "FINAL" : "BELUM FINAL"}
                      </p>
                      <p className="mt-0.5 text-[10px] text-white/75">
                        {student.subjectGrades.length} entri mapel
                      </p>
                    </div>
                  </div>
                </div>

                {!student.gradesFinalized && (
                  <div className="relative mt-5 flex flex-col justify-between gap-3 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-xs backdrop-blur-sm sm:flex-row sm:items-center">
                    <div className="flex items-start gap-2">
                      <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-200" />
                      <span className="text-white/90">
                        {hasPendingCorrection
                          ? "Anda memiliki pengajuan pembetulan nilai yang sedang diproses Panitia. Tunggu selesai sebelum melakukan finalisasi."
                          : "Jika seluruh nilai rapor Semester 1–5 di bawah ini sudah sesuai buku rapor asli, silakan klik tombol Finalisasi & Kunci Nilai."}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={
                        hasPendingCorrection ||
                        student.subjectGrades.length === 0
                      }
                      onClick={() => {
                        setFinalizeChecked(false);
                        setFinalizeError(null);
                        setShowFinalizeModal(true);
                      }}
                      className="inline-flex shrink-0 items-center justify-center gap-1.5 self-start rounded-xl bg-emerald-500 px-4 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-white/20 disabled:text-white/60 sm:self-center"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      Finalisasi & Kunci Nilai
                    </button>
                  </div>
                )}
              </section>
            ) : (
            <section
              className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${heroConfig.gradient} p-6 text-white shadow-premium sm:p-7`}
            >
              <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
              <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
                <div className="max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded-full border border-white/25 bg-white/15 px-3 py-1 text-[11px] font-extrabold tracking-wider">
                      {heroConfig.badge}
                    </span>
                    {decisionBadge && (
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold ${decisionBadge.style}`}
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Konfirmasi: {decisionBadge.label}
                      </span>
                    )}
                  </div>

                  <h2 className="mt-3 text-xl font-extrabold tracking-tight sm:text-2xl">
                    {heroConfig.headline}
                  </h2>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] font-medium text-white/90">
                    {student.className && (
                      <span className="rounded-md border border-white/20 bg-white/10 px-2 py-0.5 font-mono font-bold">
                        Kelas {student.className}
                      </span>
                    )}
                    <span className="rounded-md border border-white/20 bg-white/10 px-2 py-0.5 font-semibold">
                      {student.major}
                    </span>
                    {student.nis && (
                      <span className="font-mono text-white/80">
                        NIS {student.nis}
                      </span>
                    )}
                    {student.parentName && (
                      <span className="text-white/80">
                        • Orang Tua: {student.parentName}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-white/85 sm:text-sm">
                    {heroConfig.subtext}
                  </p>
                  {student.decisionReason && (
                    <p className="mt-2 rounded-xl border border-white/20 bg-black/15 px-3.5 py-2 text-xs text-white/90">
                      <span className="font-bold">Catatan Panitia:</span>{" "}
                      {student.decisionReason}
                    </p>
                  )}
                </div>

                {/* Key Numbers */}
                <div className="grid shrink-0 grid-cols-3 gap-2.5 sm:gap-3">
                  <div className="rounded-2xl border border-white/15 bg-black/15 p-3.5 text-center backdrop-blur-sm">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-white/75">
                      Peringkat
                    </p>
                    <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums">
                      {student.rank !== null ? `#${student.rank}` : "—"}
                    </p>
                    <p className="mt-0.5 text-[10px] text-white/75">
                      {data.school.quotaMode === "PER_MAJOR" &&
                      student.groupRank !== null
                        ? `${student.major} #${student.groupRank}`
                        : `Kuota ${data.quota.quotaSeats} kursi`}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-white/15 bg-black/15 p-3.5 text-center backdrop-blur-sm">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-white/75">
                      Rerata S1–S5
                    </p>
                    <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums">
                      {student.averageScore > 0
                        ? student.averageScore.toFixed(2)
                        : "—"}
                    </p>
                    <p className="mt-0.5 text-[10px] text-white/75">
                      {student.major}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-white/15 bg-black/15 p-3.5 text-center backdrop-blur-sm">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-white/75">
                      Cutoff Kuota
                    </p>
                    <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums">
                      {data.cutoffScore !== null
                        ? data.cutoffScore.toFixed(2)
                        : "—"}
                    </p>
                    <p className="mt-0.5 text-[10px] text-white/75">
                      Akreditasi {data.school.accreditation}
                    </p>
                  </div>
                </div>
              </div>

              {/* Compact Target Choices Preview inside Hero */}
              <div className="relative mt-4 flex flex-col justify-between gap-3 rounded-xl border border-white/20 bg-white/10 px-4 py-3 backdrop-blur-sm sm:flex-row sm:items-center">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-white/70">
                      Pilihan 1:
                    </span>{" "}
                    {student.universityChoice1Program ? (
                      <span className="font-bold text-white">
                        {student.universityChoice1Program}
                        <span className="font-normal text-white/80">
                          {" "}
                          — {student.universityChoice1Name}
                        </span>
                      </span>
                    ) : (
                      <span className="italic text-white/70">Belum dipilih</span>
                    )}
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-white/70">
                      Pilihan 2:
                    </span>{" "}
                    {student.universityChoice2Program ? (
                      <span className="font-bold text-white">
                        {student.universityChoice2Program}
                        <span className="font-normal text-white/80">
                          {" "}
                          — {student.universityChoice2Name}
                        </span>
                      </span>
                    ) : (
                      <span className="italic text-white/70">Belum dipilih</span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPortalTab("choices")}
                  className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-lg border border-white/25 bg-white/15 px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-white/25 sm:self-center"
                >
                  <Compass className="h-3.5 w-3.5" />
                  Atur Pilihan & Cek Keketatan
                </button>
              </div>

              {/* Student Self-Service Eligibility Decision / Decline Request Box */}
              {student.status === "ELIGIBLE" ? (
                <div className="relative mt-5 rounded-xl border border-white/25 bg-black/20 p-4 text-xs text-white/95 backdrop-blur-sm">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div className="space-y-1">
                      <p className="font-bold text-white">
                        Konfirmasi Hak Eligible SNBP
                      </p>
                      {pendingDeclineRequest ? (
                        <p className="text-[11px] leading-relaxed text-amber-200">
                          <strong>Pengajuan Tolak Eligible Menunggu Persetujuan Panitia.</strong>{" "}
                          Status Anda saat ini <strong>masih ELIGIBLE</strong> sampai Panitia SNBP menyetujui pengajuan Anda.
                        </p>
                      ) : student.eligibilityDecision === "ACCEPTED" ? (
                        <p className="text-[11px] leading-relaxed text-emerald-100">
                          Anda telah mengonfirmasi <strong>Menerima Hak Eligible SNBP</strong>. Jika berencana mengundurkan diri, Anda tetap dapat mengajukan penolakan untuk diverifikasi Panitia.
                        </p>
                      ) : (
                        <p className="text-[11px] leading-relaxed text-white/85">
                          Konfirmasi apakah Anda menerima hak eligible atau ingin mengajukan penolakan. Pengajuan penolakan dari siswa akan diverifikasi Panitia terlebih dahulu sebelum dikeluarkan dari kuota.
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {student.eligibilityDecision !== "ACCEPTED" && (
                        <button
                          type="button"
                          onClick={() => void handleAcceptEligible()}
                          disabled={isSubmittingDecision}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-extrabold text-emerald-700 shadow-sm transition hover:bg-emerald-50 disabled:opacity-50"
                        >
                          {isSubmittingDecision ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                          {pendingDeclineRequest
                            ? "Batalkan Tolak & Terima Eligible"
                            : "Terima Eligible"}
                        </button>
                      )}

                      {!pendingDeclineRequest && (
                        <button
                          type="button"
                          onClick={() => {
                            setDeclineReason("");
                            setDeclineError(null);
                            setShowDeclineModal(true);
                          }}
                          disabled={isSubmittingDecision}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300/70 bg-rose-500/25 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-rose-500/40 disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Ajukan Tolak Eligible
                        </button>
                      )}
                    </div>
                  </div>

                  {pendingDeclineRequest && (
                    <div className="mt-3 rounded-lg border border-amber-300/40 bg-amber-500/20 px-3 py-2 text-[11px] text-amber-100">
                      <span className="font-bold">Alasan diajukan:</span>{" "}
                      {pendingDeclineRequest.reason} (
                      {formatDateTime(pendingDeclineRequest.createdAt)})
                    </div>
                  )}

                  {!pendingDeclineRequest &&
                    (data.declineRequests ?? []).length > 0 &&
                    data.declineRequests[0]?.status === "REJECTED" && (
                      <div className="mt-3 rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-[11px] text-white/90">
                        <span className="font-bold">
                          Pengajuan penolakan sebelumnya ditolak Panitia (Tetap Eligible)
                        </span>
                        {data.declineRequests[0].reviewNote
                          ? ` — Catatan: ${data.declineRequests[0].reviewNote}`
                          : ""}
                      </div>
                    )}
                </div>
              ) : (
                <div className="relative mt-5 flex items-start gap-2.5 rounded-xl border border-white/20 bg-black/20 px-4 py-3 text-xs text-white/95">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-white" />
                  <span>
                    Keputusan akhir status Eligible dicatat dan diverifikasi oleh{" "}
                    <strong>Panitia SNBP</strong> atau{" "}
                    <strong>Admin Sekolah</strong>.
                  </span>
                </div>
              )}
            </section>
            )}

            {/* 2. Grafik Perkembangan Nilai & Ringkasan */}
            <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft lg:col-span-8 sm:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 sm:text-base">
                      Grafik Perkembangan Nilai Rapor Semester 1–5
                    </h3>
                    <p className="text-xs text-slate-500">
                      Lintasan rata-rata nilai seluruh mata pelajaran tiap
                      semester
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-mono text-xs font-bold tabular-nums ${
                      student.trendSlope > 0
                        ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                        : student.trendSlope < 0
                        ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {student.trendSlope >= 0 ? (
                      <TrendingUp className="h-3.5 w-3.5" />
                    ) : (
                      <TrendingDown className="h-3.5 w-3.5" />
                    )}
                    Tren S5 − S1: {student.trendSlope >= 0 ? "+" : ""}
                    {student.trendSlope.toFixed(2)}
                  </span>
                </div>

                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={chartData}
                      margin={{ top: 12, right: 20, left: 0, bottom: 4 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="#e2e8f0"
                      />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: "#64748b", fontSize: 11, fontWeight: 600 }}
                        axisLine={{ stroke: "#cbd5e1" }}
                        tickLine={false}
                      />
                      <YAxis
                        domain={yDomain}
                        tick={{ fill: "#64748b", fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                        width={40}
                      />
                      <Tooltip content={<StudentTrendTooltip />} />
                      {student.averageScore > 0 && (
                        <ReferenceLine
                          y={student.averageScore}
                          stroke="#6366f1"
                          strokeDasharray="4 4"
                          strokeWidth={1.5}
                        />
                      )}
                      <Line
                        type="monotone"
                        dataKey="average"
                        stroke="#4f46e5"
                        strokeWidth={3}
                        dot={{
                          r: 5,
                          fill: "#ffffff",
                          stroke: "#4f46e5",
                          strokeWidth: 2.5,
                        }}
                        activeDot={{ r: 7, fill: "#4f46e5" }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Right Admin & Achievements Summary */}
              <div className="flex flex-col gap-4 lg:col-span-4">
                <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Kelengkapan Administrasi
                  </h4>
                  <div className="mt-3 space-y-2.5">
                    <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
                      <span className="text-xs font-semibold text-slate-700">
                        Verifikasi NISN
                      </span>
                      {student.hasValidNisn ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                          <CheckCircle2 className="h-3 w-3" /> Valid
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 ring-1 ring-rose-200">
                          <XCircle className="h-3 w-3" /> Belum Valid
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
                      <span className="text-xs font-semibold text-slate-700">
                        Nilai TKA Kemendikdasmen
                      </span>
                      {student.hasTkaScore ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                          <CheckCircle2 className="h-3 w-3" /> Tersedia
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 ring-1 ring-rose-200">
                          <XCircle className="h-3 w-3" /> Belum Ada
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {data.school.showEligibilityToStudents && (
                  <div className="flex-1 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft">
                    <div className="flex items-center justify-between">
                      <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                        <Award className="h-4 w-4 text-amber-500" />
                        Poin Prestasi (Top 3)
                      </h4>
                      <span className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums text-amber-700">
                        {student.achievementPoints.toFixed(0)} pt
                      </span>
                    </div>
                    <div className="mt-3 space-y-2">
                      {student.achievements.length === 0 ? (
                        <p className="text-xs text-slate-400">
                          Belum ada prestasi yang tercatat di sistem.
                        </p>
                      ) : (
                        student.achievements.slice(0, 4).map((a, idx) => (
                          <div
                            key={a.id ?? idx}
                            className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2 text-xs"
                          >
                            <div className="min-w-0 pr-2">
                              <p className="truncate font-semibold text-slate-800">
                                {a.title}
                              </p>
                              <p className="text-[10px] text-slate-500">
                                Tingkat {a.level}
                              </p>
                            </div>
                            <span className="shrink-0 font-mono text-xs font-bold tabular-nums text-amber-700">
                              +{a.points}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* 3. Verifikasi & Cek Nilai Rapor S1-S5 */}
            <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-soft">
              <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:px-6">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-xl ring-1 ${
                      student.gradesFinalized
                        ? "bg-emerald-50 text-emerald-600 ring-emerald-200"
                        : "bg-indigo-50 text-indigo-600 ring-indigo-100"
                    }`}
                  >
                    {student.gradesFinalized ? (
                      <Lock className="h-4 w-4" />
                    ) : (
                      <BookOpen className="h-4 w-4" />
                    )}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900 sm:text-base">
                        Verifikasi & Rincian Nilai Rapor Semester 1–5
                      </h3>
                      {student.gradesFinalized ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                          <Lock className="h-3 w-3" />
                          Nilai Final & Terkunci
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
                          <Clock className="h-3 w-3" />
                          Menunggu Verifikasi Anda
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      {student.gradesFinalized
                        ? "Seluruh nilai rapor Anda telah diverifikasi dan dikunci."
                        : "Periksa kesesuaian nilai rapor fisik Anda. Jika ada selisih klik Ajukan Pembetulan; jika sudah sesuai klik Finalisasi."}
                    </p>
                  </div>
                </div>

                {!student.gradesFinalized && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openCorrectionFor(activeSem)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
                    >
                      <FileEdit className="h-3.5 w-3.5" />
                      Ajukan Pembetulan
                    </button>
                    <button
                      type="button"
                      disabled={
                        hasPendingCorrection ||
                        student.subjectGrades.length === 0
                      }
                      onClick={() => {
                        setFinalizeChecked(false);
                        setFinalizeError(null);
                        setShowFinalizeModal(true);
                      }}
                      title={
                        hasPendingCorrection
                          ? "Selesaikan pengajuan pembetulan nilai yang masih pending terlebih dahulu"
                          : "Finalisasi dan kunci nilai rapor Anda"
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      Finalisasi & Kunci Nilai
                    </button>
                  </div>
                )}
              </div>

              {/* Verifikasi & Finalisasi Status Banner */}
              <div className="border-b border-slate-100 px-5 py-3.5 sm:px-6">
                {student.gradesFinalized ? (
                  <div className="flex flex-col justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-900 sm:flex-row sm:items-center">
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <div>
                        <p className="font-bold text-emerald-900">
                          Nilai Rapor Terverifikasi & Terkunci (Final)
                        </p>
                        <p className="mt-0.5 text-[11px] text-emerald-800/90">
                          {student.gradesFinalizedAt
                            ? `Difinalisasi pada ${formatDateTime(student.gradesFinalizedAt)}`
                            : "Sudah difinalisasi"}
                          {student.gradesFinalizedBy
                            ? ` oleh ${student.gradesFinalizedBy}`
                            : ""}
                          . Hubungi Admin atau Panitia SNBP apabila memerlukan pembukaan kunci nilai.
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col justify-between gap-3 rounded-xl border border-indigo-200/80 bg-indigo-50/60 px-4 py-3 text-xs text-slate-700 sm:flex-row sm:items-center">
                    <div className="flex items-start gap-2.5">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                      <div>
                        <p className="font-bold text-slate-900">
                          Verifikasi Kesesuaian Nilai Rapor
                        </p>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                          {hasPendingCorrection ? (
                            <span className="font-semibold text-amber-700">
                              Anda masih memiliki pengajuan pembetulan nilai yang sedang diproses Panitia. Tombol Finalisasi akan aktif setelah semua pengajuan selesai diverifikasi.
                            </span>
                          ) : (
                            "Periksa seluruh nilai rapor dari Semester 1 hingga Semester 5 di bawah ini. Apabila semua nilai sudah sesuai dengan buku rapor asli, silakan klik tombol Finalisasi & Kunci Nilai."
                          )}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Semester Tabs */}
              <div className="flex items-center gap-2 overflow-x-auto border-b border-slate-100 bg-slate-50/60 px-5 py-3 sm:px-6">
                {([1, 2, 3, 4, 5] as const).map((sem) => {
                  const isActive = activeSem === sem;
                  const semAvg = student.semesters[sem - 1];
                  return (
                    <button
                      key={sem}
                      type="button"
                      onClick={() => setActiveSem(sem)}
                      className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                        isActive
                          ? "bg-slate-900 text-white shadow-sm"
                          : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      <span>Semester {sem}</span>
                      <span
                        className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                          isActive
                            ? "bg-white/20 text-white"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {semAvg > 0 ? semAvg.toFixed(1) : "—"}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Subject Table */}
              <div className="p-5 sm:p-6">
                {activeSemesterSubjects.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-amber-200 bg-amber-50/40 py-10 text-center text-xs text-amber-800">
                    Belum ada nilai mata pelajaran yang tercatat pada Semester{" "}
                    {activeSem}.
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-xl border border-slate-200">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          <th className="w-12 px-4 py-3 text-center">No</th>
                          <th className="px-4 py-3">Mata Pelajaran</th>
                          <th className="px-4 py-3 text-right">Nilai Akhir</th>
                          <th className="px-4 py-3 text-right">Tindakan</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {activeSemesterGroups.map((group) => (
                          <Fragment key={group.title ?? "flat"}>
                            {group.title && (
                              <tr className="bg-slate-100/90">
                                <td
                                  colSpan={4}
                                  className="px-4 py-2 text-xs font-extrabold tracking-wide text-slate-700"
                                >
                                  {group.title}
                                </td>
                              </tr>
                            )}
                            {group.items.map((g, idx) => (
                              <tr
                                key={g.id ?? `${g.subjectName}-${idx}`}
                                className="hover:bg-slate-50/80"
                              >
                                <td className="w-12 px-4 py-3 text-center font-mono text-xs font-semibold text-slate-500">
                                  {idx + 1}
                                </td>
                                <td className="px-4 py-3 font-medium text-slate-800">
                                  {g.subjectName}
                                </td>
                                <td className="px-4 py-3 text-right font-mono text-sm font-bold tabular-nums text-slate-900">
                                  {g.score > 0 ? (
                                    Math.round(g.score)
                                  ) : (
                                    <span className="text-xs font-medium text-slate-400">
                                      —
                                    </span>
                                  )}
                                </td>
                                <td className="px-4 py-3 text-right">
                                  {student.gradesFinalized ? (
                                    <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                                      <Lock className="h-3 w-3" />
                                      Terkunci
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openCorrectionFor(
                                          activeSem,
                                          g.subjectName
                                        )
                                      }
                                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-indigo-600 transition hover:border-indigo-300 hover:bg-indigo-50"
                                    >
                                      <FileEdit className="h-3 w-3" />
                                      Ajukan Pembetulan
                                    </button>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </Fragment>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>

            {/* 4. Riwayat Pengajuan Pembetulan Nilai */}
            <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 sm:text-base">
                    Riwayat Pengajuan Pembetulan Nilai Anda
                  </h3>
                  <p className="text-xs text-slate-500">
                    Pantau status verifikasi dari Panitia SNBP atau Admin
                    Sekolah
                  </p>
                </div>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-bold tabular-nums text-slate-600">
                  {data.correctionRequests.length} pengajuan
                </span>
              </div>

              {data.correctionRequests.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 py-10 text-center text-xs text-slate-500">
                  Anda belum pernah mengirim pengajuan pembetulan nilai.
                </div>
              ) : (
                <div className="space-y-3">
                  {data.correctionRequests.map((req) => (
                    <div
                      key={req.id}
                      className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700 ring-1 ring-indigo-200">
                              Semester {req.semester}
                            </span>
                            <span className="text-sm font-bold text-slate-900">
                              {req.subjectName}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-600">
                            Usulan perubahan:{" "}
                            <span className="font-mono font-bold tabular-nums text-slate-500 line-through">
                              {Math.round(req.currentScore)}
                            </span>{" "}
                            →{" "}
                            <span className="font-mono font-extrabold tabular-nums text-indigo-700">
                              {Math.round(req.requestedScore)}
                            </span>
                          </p>
                        </div>

                        <div className="flex flex-col items-end gap-1">
                          {req.status === "PENDING" ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
                              <Clock className="h-3 w-3" />
                              Menunggu Verifikasi
                            </span>
                          ) : req.status === "APPROVED" ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                              <CheckCircle2 className="h-3 w-3" />
                              Disetujui & Diperbarui
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
                              <XCircle className="h-3 w-3" />
                              Ditolak
                            </span>
                          )}
                          <span className="text-[10px] text-slate-400">
                            {formatDateTime(req.createdAt)}
                          </span>
                        </div>
                      </div>

                      <p className="mt-2.5 rounded-lg bg-white px-3 py-2 text-xs text-slate-700 ring-1 ring-slate-200/70">
                        <span className="font-semibold text-slate-500">
                          Alasan Anda:
                        </span>{" "}
                        {req.reason}
                      </p>

                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        {req.hasEvidence ? (
                          <a
                            href={`/api/corrections/${req.id}/evidence`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-[11px] font-bold text-indigo-700 transition hover:bg-indigo-100"
                          >
                            <Paperclip className="h-3.5 w-3.5" />
                            Lihat Bukti Scan Rapor
                            {req.evidenceFileName
                              ? ` (${req.evidenceFileName})`
                              : ""}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          req.status !== "APPROVED" && (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                              <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                              Belum ada bukti scan rapor
                            </span>
                          )
                        )}

                        {!student.gradesFinalized &&
                          (req.status === "PENDING" ||
                            req.status === "REJECTED") && (
                            <button
                              type="button"
                              onClick={() => openEditCorrection(req)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-[11px] font-bold text-white shadow-sm transition hover:bg-indigo-700"
                            >
                              <FileEdit className="h-3.5 w-3.5" />
                              {!req.hasEvidence
                                ? "Lengkapi Bukti Rapor"
                                : req.status === "REJECTED"
                                ? "Perbaiki & Ajukan Ulang"
                                : "Perbaiki Pengajuan"}
                            </button>
                          )}
                      </div>

                      {(req.reviewNote || req.reviewedBy) && (
                        <div className="mt-2 rounded-lg border border-indigo-100 bg-indigo-50/50 px-3 py-2 text-xs text-indigo-900">
                          <span className="font-bold">
                            Catatan Verifikator
                            {req.reviewedBy ? ` (${req.reviewedBy})` : ""}:
                          </span>{" "}
                          {req.reviewNote ?? "Telah diverifikasi."}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      {/* Modal Pengajuan Pembetulan Nilai */}
      {showCorrectionModal && student && (
        <div
          className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
          onClick={() => !isSubmittingCorr && setShowCorrectionModal(false)}
        >
          <div
            className="animate-modal-in w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-premium"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-slate-100 bg-slate-900 px-6 py-4 text-white">
              <div>
                <h3 className="text-base font-bold">
                  {editingCorrectionId
                    ? "Perbaiki / Lengkapi Bukti Pengajuan Nilai"
                    : "Ajukan Pembetulan Nilai Rapor"}
                </h3>
                <p className="mt-0.5 text-xs text-slate-300">
                  {editingCorrectionId
                    ? "Lengkapi bukti scan rapor (PDF/JPG) atau perbaiki data usulan lalu kirim ulang ke Panitia."
                    : "Pengajuan akan diperiksa oleh Panitia SNBP berdasarkan buku rapor asli."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCorrectionModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitCorrection} className="space-y-4 p-6">
              {corrError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  {corrError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Semester
                  </label>
                  <select
                    value={corrSemester}
                    disabled={Boolean(editingCorrectionId)}
                    onChange={(e) =>
                      handleSemesterSelectInModal(Number(e.target.value))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-sm font-semibold text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
                  >
                    {[1, 2, 3, 4, 5].map((s) => (
                      <option key={s} value={s}>
                        Semester {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Mata Pelajaran
                  </label>
                  <select
                    value={corrSubject}
                    disabled={Boolean(editingCorrectionId)}
                    onChange={(e) => {
                      const subj = e.target.value;
                      setCorrSubject(subj);
                      const found = subjectsInCorrSemester.find(
                        (g) => g.subjectName === subj
                      );
                      if (found) setCorrRequestedScore(String(found.score));
                    }}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-sm font-medium text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none"
                  >
                    {subjectsInCorrSemester.length === 0 ? (
                      <option value="">Tidak ada mapel</option>
                    ) : (
                      subjectsInCorrSemester.map((g, idx) => (
                        <option key={g.id ?? idx} value={g.subjectName}>
                          {g.subjectName}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Nilai Tercatat Saat Ini
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={
                      currentRecordedScore !== null
                        ? Math.round(currentRecordedScore)
                        : "—"
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 font-mono text-sm font-bold tabular-nums text-slate-500"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Nilai Seharusnya (0–100)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    step="0.01"
                    value={corrRequestedScore}
                    onChange={(e) => setCorrRequestedScore(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 font-mono text-sm font-bold tabular-nums text-indigo-700 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Alasan / Bukti Catatan Rapor
                </label>
                <textarea
                  rows={3}
                  value={corrReason}
                  onChange={(e) => setCorrReason(e.target.value)}
                  placeholder="Contoh: Pada buku rapor fisik halaman 12 tertera nilai 92, bukan 88. Siap menunjukkan rapor asli ke wali kelas/panitia."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="corr-evidence-input"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Upload Bukti Scan Rapor{" "}
                  <span className="font-normal text-slate-500">
                    {editingCorrectionId && editingCorrectionHasEvidence
                      ? "(Opsional — unggah file baru untuk mengganti bukti sebelumnya)"
                      : "(Wajib — PDF / JPG / PNG, maks. 3 MB)"}
                  </span>
                </label>
                <input
                  id="corr-evidence-input"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const file = e.target.files?.[0] ?? null;
                    setCorrEvidenceFile(file);
                    setCorrError(null);
                  }}
                  className="hidden"
                />
                {!corrEvidenceFile ? (
                  <label
                    htmlFor="corr-evidence-input"
                    className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/60 px-4 py-4 text-center transition hover:border-indigo-400 hover:bg-indigo-50/40"
                  >
                    <Upload className="h-5 w-5 text-indigo-500" />
                    <span className="mt-1.5 text-xs font-bold text-slate-700">
                      Pilih file scan/foto halaman rapor
                    </span>
                    <span className="mt-0.5 text-[11px] text-slate-400">
                      Format PDF, JPG, JPEG, atau PNG (maksimal 3 MB)
                    </span>
                  </label>
                ) : (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50/50 px-3.5 py-2.5">
                    <div className="flex min-w-0 items-center gap-2">
                      <Paperclip className="h-4 w-4 shrink-0 text-indigo-600" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-slate-800">
                          {corrEvidenceFile.name}
                        </p>
                        <p className="text-[10px] text-slate-500">
                          {Math.max(1, Math.round(corrEvidenceFile.size / 1024))}{" "}
                          KB
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCorrEvidenceFile(null)}
                      className="rounded-lg p-1 text-slate-400 hover:bg-white hover:text-rose-600"
                      title="Ganti file"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setShowCorrectionModal(false)}
                  disabled={isSubmittingCorr}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingCorr || !corrSubject}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
                >
                  {isSubmittingCorr ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  Kirim Pengajuan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Ajukan Tolak Eligible */}
      {showDeclineModal && student && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="animate-modal-in w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-premium">
            <div className="flex items-start justify-between border-b border-slate-100 bg-rose-50/70 px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Ajukan Penolakan Hak Eligible SNBP
                  </h3>
                  <p className="text-xs text-slate-500">
                    Pengajuan akan diverifikasi Panitia SNBP terlebih dahulu
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowDeclineModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleSubmitDeclineRequest}
              className="space-y-4 px-6 py-5"
            >
              <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900">
                <p className="font-bold">Penting untuk diketahui:</p>
                <p className="mt-1 leading-relaxed">
                  Mengirim pengajuan ini <strong>belum langsung mengeluarkan Anda</strong>{" "}
                  dari daftar siswa Eligible. Status Anda tetap{" "}
                  <strong>ELIGIBLE</strong> sampai Panitia SNBP menyetujui
                  pengajuan ini. Jika disetujui, kursi kuota akan dialihkan ke
                  kandidat cadangan berikutnya.
                </p>
              </div>

              {declineError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
                  {declineError}
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Alasan Menolak / Mengundurkan Diri dari SNBP
                </label>
                <textarea
                  rows={4}
                  value={declineReason}
                  onChange={(e) => setDeclineReason(e.target.value)}
                  placeholder="Contoh: Berencana fokus mengikuti seleksi kedinasan / UTBK-SNBT / melanjutkan studi ke luar negeri dengan persetujuan orang tua."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-rose-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                  required
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  Minimal 10 karakter.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setShowDeclineModal(false)}
                  disabled={isSubmittingDecision}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingDecision}
                  className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-rose-700 disabled:opacity-50"
                >
                  {isSubmittingDecision ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  Kirim Pengajuan Tolak
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Modal Konfirmasi Finalisasi & Kunci Nilai */}
      {showFinalizeModal && student && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="animate-modal-in w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 bg-emerald-50/70 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
                  <Lock className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    Finalisasi & Kunci Nilai Rapor
                  </h3>
                  <p className="text-[11px] text-slate-600">
                    Pastikan seluruh nilai Semester 1–5 sudah sesuai rapor asli
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowFinalizeModal(false)}
                disabled={isFinalizingGrades}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleFinalizeGrades} className="space-y-4 p-6">
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs">
                <div>
                  <span className="text-[11px] text-slate-500">Nama Siswa</span>
                  <p className="font-bold text-slate-900">{student.name}</p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500">Kelas / Peminatan</span>
                  <p className="font-bold text-slate-900">
                    {student.className ?? "—"} • {student.major}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500">Rerata Nilai S1–S5</span>
                  <p className="font-mono text-sm font-extrabold text-indigo-700">
                    {student.averageScore > 0
                      ? student.averageScore.toFixed(2)
                      : "—"}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500">Total Entri Mapel</span>
                  <p className="font-mono text-sm font-extrabold text-slate-900">
                    {student.subjectGrades.length} nilai
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-3 text-xs text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <p className="leading-relaxed">
                  Setelah difinalisasi, <strong>nilai rapor Anda akan dikunci</strong> dan tombol pengajuan pembetulan nilai akan dinonaktifkan. Pembukaan kunci hanya dapat dilakukan oleh Admin atau Panitia SNBP.
                </p>
              </div>

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-xs text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50/30">
                <input
                  type="checkbox"
                  checked={finalizeChecked}
                  onChange={(e) => setFinalizeChecked(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span className="leading-relaxed">
                  Saya menyatakan telah memeriksa seluruh nilai rapor Semester 1–5 dan memastikan seluruh nilai <strong>sudah sesuai dengan buku rapor asli</strong>.
                </span>
              </label>

              {finalizeError && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <span>{finalizeError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setShowFinalizeModal(false)}
                  disabled={isFinalizingGrades}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={!finalizeChecked || isFinalizingGrades}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
                >
                  {isFinalizingGrades ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Mengunci Nilai...
                    </>
                  ) : (
                    <>
                      <Lock className="h-4 w-4" />
                      Finalisasi & Kunci Nilai
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
