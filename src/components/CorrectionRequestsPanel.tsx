"use client";

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileEdit,
  Loader2,
  Lock,
  Paperclip,
  RefreshCw,
  RotateCcw,
  X,
  XCircle,
} from "lucide-react";
import type {
  DashboardPayload,
  DashboardStudentDto,
  GradeCorrectionRequestDto,
} from "@/lib/db-service";
import { groupSubjectGradesForSemester } from "@/lib/subject-order";

type CorrectionFilter = "ALL" | "PENDING" | "APPROVED" | "REJECTED";

interface CorrectionRequestsPanelProps {
  students: DashboardStudentDto[];
  onDashboardUpdated: (dashboard: DashboardPayload) => void;
  onNotify: (
    type: "success" | "error" | "info",
    title: string,
    description?: string
  ) => void;
}

interface CorrectionsListResponse {
  corrections: GradeCorrectionRequestDto[];
}

interface ReviewResponse {
  correction: GradeCorrectionRequestDto;
  dashboard: DashboardPayload;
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

export default function CorrectionRequestsPanel({
  students,
  onDashboardUpdated,
  onNotify,
}: CorrectionRequestsPanelProps) {
  const [corrections, setCorrections] = useState<GradeCorrectionRequestDto[]>(
    []
  );
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<CorrectionFilter>("ALL");
  const [revertingId, setRevertingId] = useState<string | null>(null);
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkNote, setBulkNote] = useState<string>("");
  const [isBulkProcessing, setIsBulkProcessing] = useState(false);

  // Floating Student Grades Drawer/Modal
  const [viewingGradesTarget, setViewingGradesTarget] = useState<{
    studentId: string;
    highlightSemester: number;
    highlightSubject: string;
  } | null>(null);
  const [floatingSem, setFloatingSem] = useState<1 | 2 | 3 | 4 | 5>(1);

  const viewingStudent = useMemo(
    () =>
      viewingGradesTarget
        ? students.find((s) => s.id === viewingGradesTarget.studentId) ?? null
        : null,
    [students, viewingGradesTarget]
  );

  const floatingGroups = useMemo(() => {
    if (!viewingStudent) return [];
    const inSem = viewingStudent.subjectGrades.filter(
      (g) => g.semester === floatingSem
    );
    return groupSubjectGradesForSemester(floatingSem, inSem);
  }, [viewingStudent, floatingSem]);

  const openFloatingGrades = (item: GradeCorrectionRequestDto) => {
    const sem = (
      item.semester >= 1 && item.semester <= 5 ? item.semester : 1
    ) as 1 | 2 | 3 | 4 | 5;
    setFloatingSem(sem);
    setViewingGradesTarget({
      studentId: item.studentId,
      highlightSemester: item.semester,
      highlightSubject: item.subjectName,
    });
  };
  const [processingId, setProcessingId] = useState<string | null>(null);

  const loadCorrections = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/corrections", { cache: "no-store" });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(
          body.error ?? "Gagal memuat daftar pengajuan pembetulan nilai."
        );
      }
      const data = (await res.json()) as CorrectionsListResponse;
      setCorrections(data.corrections);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menghubungi server."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCorrections();
  }, [loadCorrections]);

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const c of corrections) {
      if (c.status === "PENDING") pending++;
      else if (c.status === "APPROVED") approved++;
      else rejected++;
    }
    return {
      ALL: corrections.length,
      PENDING: pending,
      APPROVED: approved,
      REJECTED: rejected,
    };
  }, [corrections]);

  const filtered = useMemo(() => {
    if (activeFilter === "ALL") return corrections;
    return corrections.filter((c) => c.status === activeFilter);
  }, [corrections, activeFilter]);

  const handleReopenToPending = async (item: GradeCorrectionRequestDto) => {
    setProcessingId(item.id);
    try {
      const res = await fetch(`/api/corrections/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "REOPEN" }),
      });
      const body = (await res.json()) as {
        correction?: GradeCorrectionRequestDto;
        dashboard?: DashboardPayload;
        error?: string;
      };
      if (!res.ok || !body.correction || !body.dashboard) {
        onNotify(
          "error",
          "Gagal mengembalikan status",
          body.error ?? "Terjadi kesalahan saat mengembalikan ke Menunggu."
        );
        return;
      }
      setCorrections((prev) =>
        prev.map((c) => (c.id === item.id ? body.correction! : c))
      );
      onDashboardUpdated(body.dashboard);
      onNotify(
        "success",
        "Dikembalikan ke Menunggu Verifikasi",
        `Pengajuan ${item.studentName} (${item.subjectName} Sem ${item.semester}) kembali berstatus Menunggu.`
      );
    } catch {
      onNotify("error", "Kesalahan jaringan", "Gagal menghubungi server.");
    } finally {
      setProcessingId(null);
    }
  };

  const handleRevertApproved = async (item: GradeCorrectionRequestDto) => {
    setProcessingId(item.id);
    try {
      const note =
        (notesById[item.id] ?? "").trim() ||
        "Persetujuan dibatalkan — mohon ajukan ulang dengan melampirkan bukti scan rapor (PDF/JPG).";
      const res = await fetch(`/api/corrections/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "REVERT",
          reviewNote: note,
        }),
      });
      const body = (await res.json()) as {
        correction?: GradeCorrectionRequestDto;
        dashboard?: DashboardPayload;
        error?: string;
      };
      if (!res.ok || !body.correction || !body.dashboard) {
        onNotify(
          "error",
          "Gagal membatalkan persetujuan",
          body.error ?? "Terjadi kesalahan saat membatalkan persetujuan."
        );
        return;
      }

      setCorrections((prev) =>
        prev.map((c) => (c.id === item.id ? body.correction! : c))
      );
      setRevertingId(null);
      onDashboardUpdated(body.dashboard);
      onNotify(
        "success",
        "Persetujuan dibatalkan & nilai dikembalikan",
        `Nilai ${item.subjectName} (Sem ${item.semester}) milik ${item.studentName} dikembalikan ke ${Math.round(item.currentScore)}.`
      );
    } catch {
      onNotify("error", "Kesalahan jaringan", "Gagal menghubungi server.");
    } finally {
      setProcessingId(null);
    }
  };

  const handleReview = async (
    item: GradeCorrectionRequestDto,
    status: "APPROVED" | "REJECTED"
  ) => {
    if (processingId) return;
    setProcessingId(item.id);
    try {
      const reviewNote = notesById[item.id]?.trim() || undefined;
      const res = await fetch(`/api/corrections/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, reviewNote }),
      });

      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Gagal memproses verifikasi.");
      }

      const data = (await res.json()) as ReviewResponse;
      setCorrections((prev) =>
        prev.map((c) => (c.id === data.correction.id ? data.correction : c))
      );
      onDashboardUpdated(data.dashboard);

      if (status === "APPROVED") {
        onNotify(
          "success",
          "Pembetulan nilai disetujui",
          `Nilai ${item.subjectName} (Sem ${item.semester}) milik ${item.studentName} diperbarui ke ${item.requestedScore.toFixed(2)} & peringkat dihitung ulang.`
        );
      } else {
        onNotify(
          "info",
          "Pengajuan pembetulan ditolak",
          `Pengajuan ${item.studentName} untuk ${item.subjectName} ditandai ditolak.`
        );
      }
    } catch (err) {
      onNotify(
        "error",
        "Verifikasi gagal",
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setProcessingId(null);
    }
  };

  const pendingInFiltered = useMemo(
    () => filtered.filter((c) => c.status === "PENDING"),
    [filtered]
  );

  const pendingWithoutEvidence = useMemo(
    () => pendingInFiltered.filter((c) => !c.hasEvidence),
    [pendingInFiltered]
  );

  const selectedPendingIds = useMemo(() => {
    const validSet = new Set(pendingInFiltered.map((c) => c.id));
    return selectedIds.filter((id) => validSet.has(id));
  }, [selectedIds, pendingInFiltered]);

  const allPendingSelected =
    pendingInFiltered.length > 0 &&
    selectedPendingIds.length === pendingInFiltered.length;

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAllPending = () => {
    if (allPendingSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(pendingInFiltered.map((c) => c.id));
    }
  };

  const selectPendingWithoutEvidence = () => {
    setSelectedIds(pendingWithoutEvidence.map((c) => c.id));
    setBulkNote(
      "Mohon lengkapi bukti scan rapor (PDF/JPG) melalui tombol Perbaiki / Lengkapi Bukti Rapor di akun siswa."
    );
  };

  const handleBulkReview = async (status: "APPROVED" | "REJECTED") => {
    if (selectedPendingIds.length === 0 || isBulkProcessing) return;
    setIsBulkProcessing(true);
    try {
      const res = await fetch("/api/corrections/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ids: selectedPendingIds,
          status,
          reviewNote: bulkNote.trim() || undefined,
        }),
      });
      const body = (await res.json()) as {
        processedCount?: number;
        dashboard?: DashboardPayload;
        error?: string;
      };
      if (!res.ok || !body.dashboard) {
        onNotify(
          "error",
          "Verifikasi massal gagal",
          body.error ?? "Gagal memproses pengajuan terpilih."
        );
        return;
      }

      setSelectedIds([]);
      setBulkNote("");
      onDashboardUpdated(body.dashboard);
      await loadCorrections();
      onNotify(
        status === "APPROVED" ? "success" : "info",
        status === "APPROVED"
          ? `${body.processedCount ?? 0} pengajuan disetujui`
          : `${body.processedCount ?? 0} pengajuan ditolak`,
        status === "APPROVED"
          ? "Seluruh nilai rapor yang disetujui telah diperbarui & peringkat dihitung ulang."
          : "Pengajuan terpilih ditandai ditolak. Siswa dapat memperbaiki & melengkapi bukti scan rapor."
      );
    } catch {
      onNotify("error", "Kesalahan jaringan", "Gagal menghubungi server.");
    } finally {
      setIsBulkProcessing(false);
    }
  };

  const tabs: { id: CorrectionFilter; label: string; count: number }[] = [
    { id: "ALL", label: "Semua", count: counts.ALL },
    { id: "PENDING", label: "Menunggu", count: counts.PENDING },
    { id: "APPROVED", label: "Disetujui", count: counts.APPROVED },
    { id: "REJECTED", label: "Ditolak", count: counts.REJECTED },
  ];

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-soft">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-200">
            <FileEdit className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold tracking-tight text-slate-900">
              Verifikasi Pengajuan Pembetulan Nilai Siswa
            </h2>
            <p className="text-xs text-slate-500">
              Periksa selisih nilai rapor yang diajukan siswa. Menyetujui akan
              otomatis memperbarui nilai & menghitung ulang peringkat SNBP.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadCorrections()}
          disabled={isLoading}
          className="inline-flex items-center gap-1.5 self-start rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 sm:self-center"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
          Muat Ulang
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50/60 px-5 py-3 sm:px-6">
        {tabs.map((tab) => {
          const active = activeFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveFilter(tab.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? "bg-slate-900 text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                  active
                    ? "bg-white/20 text-white"
                    : tab.id === "PENDING" && tab.count > 0
                    ? "bg-amber-100 text-amber-700"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Content */}
      <div className="p-5 sm:p-6">
        {/* Bulk Selection Toolbar & Action Bar (for PENDING items) */}
        {!isLoading && !error && pendingInFiltered.length > 0 && (
          <div className="mb-4 space-y-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-800">
                  <input
                    type="checkbox"
                    checked={allPendingSelected}
                    onChange={toggleSelectAllPending}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  Pilih Semua Menunggu ({pendingInFiltered.length})
                </label>

                {pendingWithoutEvidence.length > 0 && (
                  <button
                    type="button"
                    onClick={selectPendingWithoutEvidence}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800 transition hover:bg-amber-100"
                  >
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                    Pilih Tanpa Bukti Rapor ({pendingWithoutEvidence.length})
                  </button>
                )}
              </div>

              {selectedPendingIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  Batal Pilih ({selectedPendingIds.length})
                </button>
              )}
            </div>

            {selectedPendingIds.length > 0 && (
              <div className="flex flex-col gap-2.5 border-t border-slate-200/80 pt-3 sm:flex-row sm:items-center">
                <input
                  type="text"
                  value={bulkNote}
                  onChange={(e) => setBulkNote(e.target.value)}
                  disabled={isBulkProcessing}
                  placeholder="Catatan massal opsional (mis. Mohon lengkapi bukti scan rapor PDF/JPG)"
                  className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isBulkProcessing}
                    onClick={() => void handleBulkReview("REJECTED")}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                  >
                    {isBulkProcessing ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5" />
                    )}
                    Tolak Terpilih ({selectedPendingIds.length})
                  </button>
                  <button
                    type="button"
                    disabled={isBulkProcessing}
                    onClick={() => void handleBulkReview("APPROVED")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {isBulkProcessing ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    )}
                    Setujui Terpilih ({selectedPendingIds.length})
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {isLoading ? (
          <div className="flex items-center justify-center py-14 text-xs font-semibold text-slate-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-600" />
            Memuat pengajuan pembetulan nilai...
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-rose-200 bg-rose-50/40 py-12 text-center">
            <AlertTriangle className="h-7 w-7 text-rose-500" />
            <p className="mt-2 text-sm font-bold text-slate-800">{error}</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 py-14 text-center">
            <CheckCircle2 className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-bold text-slate-600">
              Tidak ada pengajuan pada kategori ini
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Semua pengajuan pembetulan nilai siswa akan muncul di sini.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((item) => {
              const delta = item.requestedScore - item.currentScore;
              const isPending = item.status === "PENDING";
              const isBusy = processingId === item.id || isBulkProcessing;
              const isSelected = selectedPendingIds.includes(item.id);

              return (
                <div
                  key={item.id}
                  className={`rounded-2xl border p-4 transition sm:p-5 ${
                    isSelected
                      ? "border-indigo-400 bg-indigo-50/30 ring-2 ring-indigo-500/20"
                      : isPending
                      ? "border-amber-200 bg-amber-50/20"
                      : "border-slate-200/80 bg-white"
                  }`}
                >
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div className="flex items-start gap-3">
                      {isPending && (
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectOne(item.id)}
                          aria-label={`Pilih pengajuan ${item.studentName}`}
                          className="mt-1 h-4 w-4 shrink-0 cursor-pointer rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                      )}
                      <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">
                          {item.studentName}
                        </span>
                        <span className="font-mono text-xs tabular-nums text-slate-500">
                          NISN {item.studentNisn}
                        </span>
                        <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                          {item.studentMajor}
                        </span>
                        {!item.hasEvidence && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                            <AlertTriangle className="h-3 w-3" />
                            Belum Ada Bukti Rapor
                          </span>
                        )}
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                        <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-bold text-indigo-700 ring-1 ring-indigo-200">
                          Semester {item.semester}
                        </span>
                        <span className="font-bold text-slate-800">
                          {item.subjectName}
                        </span>
                        <span className="text-slate-300">•</span>
                        <span className="inline-flex items-center gap-1.5 font-mono font-bold tabular-nums">
                          <span className="text-slate-500">
                            {Math.round(item.currentScore)}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                          <span className="text-indigo-700">
                            {Math.round(item.requestedScore)}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] ${
                              delta >= 0
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-rose-50 text-rose-700"
                            }`}
                          >
                            {delta >= 0 ? "+" : ""}
                            {delta.toFixed(2)}
                          </span>
                        </span>
                      </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-start gap-1 sm:items-end">
                      {isPending ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
                          <Clock className="h-3 w-3" />
                          Menunggu Verifikasi
                        </span>
                      ) : item.status === "APPROVED" ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" />
                          Disetujui
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
                          <XCircle className="h-3 w-3" />
                          Ditolak
                        </span>
                      )}
                      <span className="text-[10px] text-slate-400">
                        Diajukan {formatDateTime(item.createdAt)}
                      </span>
                    </div>
                  </div>

                  {/* Student Reason */}
                  <div className="mt-3 rounded-xl border border-slate-200/70 bg-white px-3.5 py-2.5 text-xs text-slate-700">
                    <span className="font-bold text-slate-500">
                      Alasan Siswa:
                    </span>{" "}
                    {item.reason}
                  </div>

                  {/* Bukti Scan Rapor & Tombol Daftar Nilai Siswa (Floating) */}
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    {item.hasEvidence && (
                      <a
                        href={`/api/corrections/${item.id}/evidence`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100"
                      >
                        <Paperclip className="h-3.5 w-3.5" />
                        Lihat Bukti Scan Rapor
                        {item.evidenceFileName
                          ? ` (${item.evidenceFileName})`
                          : ""}
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => openFloatingGrades(item)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                    >
                      <BookOpen className="h-3.5 w-3.5 text-indigo-600" />
                      Daftar Nilai Siswa
                    </button>
                  </div>

                  {/* Action area for PENDING vs Review summary for processed */}
                  {isPending ? (
                    <div className="mt-3.5 flex flex-col gap-2.5 border-t border-amber-200/60 pt-3.5 sm:flex-row sm:items-center">
                      <input
                        type="text"
                        value={notesById[item.id] ?? ""}
                        onChange={(e) =>
                          setNotesById((prev) => ({
                            ...prev,
                            [item.id]: e.target.value,
                          }))
                        }
                        placeholder="Catatan verifikasi opsional (mis. Sesuai buku rapor asli)"
                        className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleReview(item, "REJECTED")}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Tolak
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleReview(item, "APPROVED")}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                          Setujui & Update Nilai
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2 text-xs text-slate-600">
                        <span>
                          <span className="font-semibold text-slate-700">
                            Catatan Verifikator:
                          </span>{" "}
                          {item.reviewNote ?? "—"}
                        </span>
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="text-[11px] text-slate-400">
                            {item.reviewedBy ? `Oleh ${item.reviewedBy}` : ""}
                            {item.reviewedAt
                              ? ` • ${formatDateTime(item.reviewedAt)}`
                              : ""}
                          </span>
                          {item.status === "REJECTED" && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleReopenToPending(item)}
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800 transition hover:bg-amber-100 disabled:opacity-50"
                            >
                              {isBusy ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <RotateCcw className="h-3 w-3" />
                              )}
                              Batalkan Tolak (Kembali ke Menunggu)
                            </button>
                          )}
                          {item.status === "APPROVED" &&
                            revertingId !== item.id && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setRevertingId(item.id);
                                  setNotesById((prev) => ({
                                    ...prev,
                                    [item.id]:
                                      prev[item.id] ??
                                      "Persetujuan dibatalkan — mohon ajukan ulang dengan melampirkan bukti scan rapor (PDF/JPG).",
                                  }));
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                              >
                                <RotateCcw className="h-3 w-3" />
                                Batalkan Persetujuan
                              </button>
                            )}
                        </div>
                      </div>

                      {item.status === "APPROVED" &&
                        revertingId === item.id && (
                          <div className="flex flex-col gap-2.5 rounded-xl border border-rose-200 bg-rose-50/70 p-3 sm:flex-row sm:items-center">
                            <input
                              type="text"
                              value={notesById[item.id] ?? ""}
                              onChange={(e) =>
                                setNotesById((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.value,
                                }))
                              }
                              placeholder="Alasan pembatalan (akan tampil di akun siswa)"
                              className="flex-1 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                            />
                            <div className="flex shrink-0 items-center gap-2">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setRevertingId(null)}
                                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                              >
                                Tutup
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleRevertApproved(item)}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-50"
                              >
                                {isBusy ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <RotateCcw className="h-3.5 w-3.5" />
                                )}
                                Ya, Batalkan & Kembalikan Nilai ke{" "}
                                {Math.round(item.currentScore)}
                              </button>
                            </div>
                          </div>
                        )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Floating Modal Daftar Nilai Siswa */}
      {viewingGradesTarget && viewingStudent && (
        <div
          className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm"
          onClick={() => setViewingGradesTarget(null)}
        >
          <div
            className="animate-modal-in flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-[#0C1B33] px-5 py-4 text-white">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-white/15 px-2 py-0.5 font-mono text-[11px] font-bold text-[#E6C88B]">
                    {viewingStudent.className ?? "—"}
                  </span>
                  <span className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-slate-200">
                    {viewingStudent.major}
                  </span>
                  {viewingStudent.gradesFinalized ? (
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/25 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                      <Lock className="h-3 w-3" />
                      Nilai Final
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/25 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                      <Clock className="h-3 w-3" />
                      Belum Final
                    </span>
                  )}
                </div>
                <h3 className="mt-1.5 truncate text-base font-extrabold text-white">
                  {viewingStudent.name}
                </h3>
                <p className="text-xs text-slate-300">
                  NISN{" "}
                  <span className="font-mono font-semibold text-white">
                    {viewingStudent.nisn}
                  </span>{" "}
                  • Rerata S1–S5:{" "}
                  <span className="font-mono font-bold text-[#E6C88B]">
                    {viewingStudent.averageScore > 0
                      ? viewingStudent.averageScore.toFixed(2)
                      : "—"}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingGradesTarget(null)}
                aria-label="Tutup daftar nilai"
                className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Semester Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-200 bg-slate-50 px-5 py-2.5">
              {([1, 2, 3, 4, 5] as const).map((sem) => {
                const isActive = floatingSem === sem;
                const isRequestedSem =
                  viewingGradesTarget.highlightSemester === sem;
                const avg = viewingStudent.semesters[sem - 1];
                return (
                  <button
                    key={sem}
                    type="button"
                    onClick={() => setFloatingSem(sem)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                      isActive
                        ? "bg-slate-900 text-white shadow-sm"
                        : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <span>Sem {sem}</span>
                    {isRequestedSem && (
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          isActive ? "bg-amber-400" : "bg-amber-500"
                        }`}
                      />
                    )}
                    <span
                      className={`rounded px-1 py-0.5 font-mono text-[10px] ${
                        isActive
                          ? "bg-white/20 text-white"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {avg > 0 ? avg.toFixed(1) : "—"}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Scrollable Grade Table */}
            <div className="flex-1 overflow-y-auto p-5">
              {floatingGroups.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 py-10 text-center text-xs text-slate-500">
                  Belum ada nilai tercatat pada Semester {floatingSem}.
                </div>
              ) : (
                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="w-11 px-3 py-2.5 text-center">No</th>
                        <th className="px-3 py-2.5">Mata Pelajaran</th>
                        <th className="px-4 py-2.5 text-right">Nilai Akhir</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {floatingGroups.map((group) => (
                        <Fragment key={group.title ?? "flat"}>
                          {group.title && (
                            <tr className="bg-slate-100/90">
                              <td
                                colSpan={3}
                                className="px-3.5 py-2 text-[11px] font-extrabold tracking-wide text-slate-700"
                              >
                                {group.title}
                              </td>
                            </tr>
                          )}
                          {group.items.map((g, idx) => {
                            const isHighlighted =
                              floatingSem ===
                                viewingGradesTarget.highlightSemester &&
                              g.subjectName.toLowerCase() ===
                                viewingGradesTarget.highlightSubject.toLowerCase();
                            return (
                              <tr
                                key={g.id ?? `${g.subjectName}-${idx}`}
                                className={
                                  isHighlighted
                                    ? "bg-amber-50/90 font-semibold"
                                    : "hover:bg-slate-50/80"
                                }
                              >
                                <td className="px-3 py-2.5 text-center font-mono text-slate-500">
                                  {idx + 1}
                                </td>
                                <td className="px-3 py-2.5 text-slate-800">
                                  <span>{g.subjectName}</span>
                                  {isHighlighted && (
                                    <span className="ml-2 inline-flex rounded bg-amber-200/80 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                                      Diajukan
                                    </span>
                                  )}
                                </td>
                                <td className="px-4 py-2.5 text-right font-mono text-sm font-bold tabular-nums text-slate-900">
                                  {g.score > 0 ? Math.round(g.score) : "—"}
                                </td>
                              </tr>
                            );
                          })}
                        </Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end border-t border-slate-100 bg-slate-50/70 px-5 py-3">
              <button
                type="button"
                onClick={() => setViewingGradesTarget(null)}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white transition hover:bg-slate-800"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
