"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Award,
  BookOpen,
  CheckCircle2,
  Lock,
  LockOpen,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  UserCheck,
  Users,
  X,
  XCircle,
} from "lucide-react";
import type { DashboardStudentDto } from "@/lib/db-service";
import type {
  EligibilityStatus,
  MajorQuotaBreakdown,
} from "@/lib/eligibility";

type FilterTab = "ALL" | EligibilityStatus;

interface RankingTableProps {
  students: DashboardStudentDto[];
  majorBreakdown: MajorQuotaBreakdown[];
  onEditGrades: (student: DashboardStudentDto) => void;
  onViewTrend: (student: DashboardStudentDto) => void;
  onConfirmDecision: (student: DashboardStudentDto) => void;
  onToggleGradeLock: (student: DashboardStudentDto) => void;
  onRequestDelete: (student: DashboardStudentDto) => void;
}

function RankBadge({ rank }: { rank: number | null }) {
  if (rank === null) {
    return (
      <span className="inline-flex h-8 w-10 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 font-mono text-xs font-semibold text-slate-400">
        —
      </span>
    );
  }

  if (rank === 1) {
    return (
      <span className="inline-flex h-8 min-w-[2.5rem] items-center justify-center rounded-lg border border-amber-300 bg-gradient-to-b from-amber-50 to-amber-100/90 px-2 font-mono text-xs font-extrabold tabular-nums text-amber-800 shadow-sm">
        #1
      </span>
    );
  }

  if (rank === 2) {
    return (
      <span className="inline-flex h-8 min-w-[2.5rem] items-center justify-center rounded-lg border border-slate-300 bg-gradient-to-b from-slate-50 to-slate-200/80 px-2 font-mono text-xs font-extrabold tabular-nums text-slate-700 shadow-sm">
        #2
      </span>
    );
  }

  if (rank === 3) {
    return (
      <span className="inline-flex h-8 min-w-[2.5rem] items-center justify-center rounded-lg border border-orange-300 bg-gradient-to-b from-orange-50 to-orange-100/90 px-2 font-mono text-xs font-extrabold tabular-nums text-orange-800 shadow-sm">
        #3
      </span>
    );
  }

  return (
    <span className="inline-flex h-8 min-w-[2.5rem] items-center justify-center rounded-lg border border-slate-200 bg-white px-2 font-mono text-xs font-bold tabular-nums text-slate-600">
      #{rank}
    </span>
  );
}

function StatusBadge({ status }: { status: EligibilityStatus }) {
  if (status === "ELIGIBLE") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold tracking-wide text-emerald-700">
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
        ELIGIBLE
      </span>
    );
  }

  if (status === "DECLINED") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold tracking-wide text-rose-700">
        <XCircle className="h-3.5 w-3.5 text-rose-600" />
        MENGUNDURKAN DIRI
      </span>
    );
  }

  if (status === "NOT_ELIGIBLE") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] font-bold tracking-wide text-slate-700">
        <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
        CADANGAN
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold tracking-wide text-amber-700">
      <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
      PERLU VERIFIKASI
    </span>
  );
}

export default function RankingTable({
  students,
  majorBreakdown,
  onEditGrades,
  onViewTrend,
  onConfirmDecision,
  onToggleGradeLock,
  onRequestDelete,
}: RankingTableProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<FilterTab>("ALL");
  const [selectedMajor, setSelectedMajor] = useState<string>("ALL");

  const availableMajors = useMemo(() => {
    const set = new Set<string>();
    for (const grp of majorBreakdown) {
      if (grp.major) set.add(grp.major);
    }
    for (const s of students) {
      if (s.major) set.add(s.major);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "id"));
  }, [majorBreakdown, students]);

  const counts = useMemo(() => {
    let eligible = 0;
    let notEligible = 0;
    let declined = 0;
    let incomplete = 0;
    for (const s of students) {
      if (s.status === "ELIGIBLE") eligible++;
      else if (s.status === "NOT_ELIGIBLE") notEligible++;
      else if (s.status === "DECLINED") declined++;
      else incomplete++;
    }
    return {
      ALL: students.length,
      ELIGIBLE: eligible,
      NOT_ELIGIBLE: notEligible,
      DECLINED: declined,
      INCOMPLETE_DATA: incomplete,
    };
  }, [students]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((student) => {
      if (activeTab !== "ALL" && student.status !== activeTab) {
        return false;
      }
      if (selectedMajor !== "ALL" && student.major !== selectedMajor) {
        return false;
      }
      if (!q) return true;
      return (
        student.name.toLowerCase().includes(q) ||
        student.nisn.toLowerCase().includes(q) ||
        (student.nis ?? "").toLowerCase().includes(q) ||
        (student.className ?? "").toLowerCase().includes(q) ||
        (student.parentName ?? "").toLowerCase().includes(q) ||
        student.major.toLowerCase().includes(q)
      );
    });
  }, [students, searchQuery, activeTab, selectedMajor]);

  const tabs: { id: FilterTab; label: string; count: number; accent: string }[] =
    [
      {
        id: "ALL",
        label: "Semua",
        count: counts.ALL,
        accent: "bg-slate-900 text-white",
      },
      {
        id: "ELIGIBLE",
        label: "Eligible",
        count: counts.ELIGIBLE,
        accent: "bg-emerald-600 text-white",
      },
      {
        id: "NOT_ELIGIBLE",
        label: "Cadangan",
        count: counts.NOT_ELIGIBLE,
        accent: "bg-slate-700 text-white",
      },
      {
        id: "DECLINED",
        label: "Mengundurkan Diri",
        count: counts.DECLINED,
        accent: "bg-rose-600 text-white",
      },
      {
        id: "INCOMPLETE_DATA",
        label: "Perlu Verifikasi",
        count: counts.INCOMPLETE_DATA,
        accent: "bg-amber-600 text-white",
      },
    ];

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-soft">
      {/* Header & Controls */}
      <div className="border-b border-slate-100 p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
              <UserCheck className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold tracking-tight text-slate-900 sm:text-base">
                Tabel Pemeringkatan Siswa Eligible SNBP
              </h2>
              <p className="text-xs text-slate-500">
                Menampilkan{" "}
                <span className="font-mono font-semibold tabular-nums text-slate-700">
                  {filteredStudents.length}
                </span>{" "}
                dari{" "}
                <span className="font-mono font-semibold tabular-nums text-slate-700">
                  {students.length}
                </span>{" "}
                siswa terdaftar
              </p>
            </div>
          </div>

          {/* Search & Peminatan Filter */}
          <div className="flex w-full flex-col gap-2 sm:flex-row lg:w-auto">
            {availableMajors.length > 1 && (
              <select
                value={selectedMajor}
                onChange={(e) => setSelectedMajor(e.target.value)}
                aria-label="Filter Kelompok Peminatan"
                className="rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="ALL">Semua Peminatan</option>
                {availableMajors.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            )}

            <div className="relative w-full lg:w-72">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama, NISN, NIS, kelas..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pl-10 pr-9 text-sm text-slate-900 transition placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Hapus pencarian"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Filter tabs */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  isActive
                    ? `${tab.accent} shadow-sm`
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                    isActive
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Responsive Table */}
      <div className="overflow-x-auto">
        {filteredStudents.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <Users className="h-6 w-6" />
            </div>
            <p className="mt-3 text-sm font-bold text-slate-700">
              Tidak ada siswa yang sesuai filter
            </p>
            <p className="mt-1 max-w-sm text-xs text-slate-500">
              Coba ubah kata kunci pencarian atau pilih tab status lainnya untuk
              melihat daftar siswa.
            </p>
            {(searchQuery || activeTab !== "ALL" || selectedMajor !== "ALL") && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setActiveTab("ALL");
                  setSelectedMajor("ALL");
                }}
                className="mt-4 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Reset Filter
              </button>
            )}
          </div>
        ) : (
          <table className="w-full min-w-[1200px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3.5 text-center">Peringkat</th>
                <th className="px-4 py-3.5">Nama & NISN</th>
                <th className="px-3 py-3.5">Peminatan</th>
                <th className="px-3 py-3.5">Pilihan Jurusan (PTN)</th>
                <th className="px-3 py-3.5">Rerata S1–S5</th>
                <th className="px-3 py-3.5 text-right">Total Rerata</th>
                <th className="px-3 py-3.5 text-center">Poin Prestasi</th>
                <th className="px-3 py-3.5 text-center">Syarat Admin</th>
                <th className="px-3 py-3.5 text-center">Status</th>
                <th className="px-4 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredStudents.map((student) => {
                const isEligible = student.status === "ELIGIBLE";
                const isIncomplete = student.status === "INCOMPLETE_DATA";
                const nisnOk =
                  student.hasValidNisn && /^\d{8,10}$/.test(student.nisn.trim());

                return (
                  <tr
                    key={student.id}
                    className={`group transition-colors ${
                      isEligible
                        ? "hover:bg-emerald-50/40"
                        : isIncomplete
                        ? "bg-amber-50/20 hover:bg-amber-50/50"
                        : "hover:bg-slate-50/90"
                    }`}
                  >
                    {/* Peringkat */}
                    <td className="px-4 py-3.5 text-center">
                      <div className="flex flex-col items-center gap-1">
                        <RankBadge rank={student.rank} />
                        {student.groupRank !== null && (
                          <span
                            title={`Peringkat #${student.groupRank} di ${student.major}`}
                            className="rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums text-indigo-700 ring-1 ring-indigo-200/70"
                          >
                            Grup #{student.groupRank}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Nama & NISN */}
                    <td className="px-4 py-3.5">
                      <div className="flex items-start gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-slate-900">
                              {student.name}
                            </span>
                            {student.className && (
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-600 ring-1 ring-slate-200/80">
                                {student.className}
                              </span>
                            )}
                            {student.adminIssues.length > 0 && (
                              <span
                                title={student.adminIssues.join(" • ")}
                                className="inline-flex cursor-help items-center text-amber-500"
                              >
                                <AlertTriangle className="h-3.5 w-3.5" />
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="font-mono text-xs tabular-nums text-slate-500">
                              NISN {student.nisn}
                            </span>
                            {student.nis && (
                              <span className="font-mono text-[11px] tabular-nums text-slate-400">
                                • NIS {student.nis}
                              </span>
                            )}
                            <span className="text-[11px] text-slate-400">
                              • {student.subjectGrades.length} mapel
                            </span>
                          </div>
                          {student.parentName && (
                            <p className="mt-0.5 text-[11px] text-slate-400">
                              Ortu: {student.parentName}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Peminatan */}
                    <td className="px-3 py-3.5">
                      <span className="inline-flex rounded-lg border border-slate-200/80 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700">
                        {student.major}
                      </span>
                    </td>

                    {/* Pilihan Jurusan (PTN) */}
                    <td className="max-w-[210px] px-3 py-3.5">
                      {student.universityChoice1Program ||
                      student.universityChoice2Program ? (
                        <div className="space-y-1.5 text-xs">
                          {student.universityChoice1Program && (
                            <div className="leading-tight">
                              <p className="truncate font-bold text-slate-800">
                                <span className="mr-1 rounded bg-indigo-50 px-1 py-0.5 font-mono text-[9px] font-extrabold text-indigo-700">
                                  P1
                                </span>
                                {student.universityChoice1Program}
                              </p>
                              <p className="truncate pl-5 text-[10px] text-slate-500">
                                {student.universityChoice1Name ?? "—"}
                              </p>
                            </div>
                          )}
                          {student.universityChoice2Program && (
                            <div className="leading-tight">
                              <p className="truncate font-semibold text-slate-700">
                                <span className="mr-1 rounded bg-slate-100 px-1 py-0.5 font-mono text-[9px] font-extrabold text-slate-600">
                                  P2
                                </span>
                                {student.universityChoice2Program}
                              </p>
                              <p className="truncate pl-5 text-[10px] text-slate-400">
                                {student.universityChoice2Name ?? "—"}
                              </p>
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs italic text-slate-400">
                          Belum memilih
                        </span>
                      )}
                    </td>

                    {/* Rerata S1-S5 */}
                    <td className="px-3 py-3.5">
                      <div className="grid grid-cols-5 gap-1">
                        {student.semesters.map((val, idx) => {
                          const missing = !Number.isFinite(val) || val <= 0;
                          return (
                            <div
                              key={idx}
                              title={`Semester ${idx + 1}: ${
                                missing ? "Belum ada nilai" : val.toFixed(2)
                              }`}
                              className={`flex flex-col items-center rounded-md border px-1.5 py-1 ${
                                missing
                                  ? "border-amber-200 bg-amber-50 text-amber-700"
                                  : "border-slate-200/70 bg-slate-50/70 text-slate-700"
                              }`}
                            >
                              <span className="text-[9px] font-bold uppercase text-slate-400">
                                S{idx + 1}
                              </span>
                              <span className="font-mono text-[11px] font-semibold tabular-nums">
                                {missing ? "—" : val.toFixed(1)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </td>

                    {/* Total Rerata + Trend */}
                    <td className="px-3 py-3.5 text-right">
                      <div className="flex flex-col items-end">
                        <span className="font-mono text-sm font-extrabold tabular-nums text-slate-900">
                          {student.averageScore > 0
                            ? student.averageScore.toFixed(2)
                            : "—"}
                        </span>
                        <span
                          className={`mt-0.5 inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                            student.trendSlope > 0
                              ? "bg-emerald-50 text-emerald-700"
                              : student.trendSlope < 0
                              ? "bg-rose-50 text-rose-700"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {student.trendSlope > 0 ? (
                            <TrendingUp className="h-2.5 w-2.5" />
                          ) : student.trendSlope < 0 ? (
                            <TrendingDown className="h-2.5 w-2.5" />
                          ) : null}
                          {student.trendSlope >= 0 ? "+" : ""}
                          {student.trendSlope.toFixed(2)}
                        </span>
                      </div>
                    </td>

                    {/* Poin Prestasi */}
                    <td className="px-3 py-3.5 text-center">
                      <div className="inline-flex flex-col items-center">
                        <span
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 font-mono text-xs font-bold tabular-nums ${
                            student.achievementPoints > 0
                              ? "border-amber-200 bg-amber-50 text-amber-700"
                              : "border-slate-200 bg-slate-50 text-slate-400"
                          }`}
                        >
                          <Award className="h-3 w-3" />
                          {student.achievementPoints.toFixed(0)}
                        </span>
                        <span className="mt-0.5 text-[10px] text-slate-400">
                          {student.achievements.length} prestasi
                        </span>
                      </div>
                    </td>

                    {/* Syarat Admin */}
                    <td className="px-3 py-3.5 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <span
                          title={
                            nisnOk
                              ? "NISN Valid & Terverifikasi"
                              : "NISN belum valid"
                          }
                          className={`inline-flex items-center gap-0.5 rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${
                            nisnOk
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-rose-200 bg-rose-50 text-rose-700"
                          }`}
                        >
                          NISN
                          {nisnOk ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : (
                            <XCircle className="h-3 w-3" />
                          )}
                        </span>
                        <span
                          title={
                            student.hasTkaScore
                              ? "Nilai TKA Kemendikdasmen tersedia"
                              : "Nilai TKA belum tersedia"
                          }
                          className={`inline-flex items-center gap-0.5 rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${
                            student.hasTkaScore
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-rose-200 bg-rose-50 text-rose-700"
                          }`}
                        >
                          TKA
                          {student.hasTkaScore ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : (
                            <XCircle className="h-3 w-3" />
                          )}
                        </span>
                      </div>
                    </td>

                    {/* Status */}
                    <td className="px-3 py-3.5 text-center">
                      <div className="flex flex-col items-center gap-1">
                        <StatusBadge status={student.status} />
                        {student.status !== "INCOMPLETE_DATA" && (
                          <span
                            className={`text-[10px] font-semibold ${
                              student.eligibilityDecision === "ACCEPTED"
                                ? "text-emerald-600"
                                : student.eligibilityDecision === "DECLINED"
                                ? "text-rose-600"
                                : "text-slate-400"
                            }`}
                          >
                            {student.eligibilityDecision === "ACCEPTED"
                              ? "✓ Diterima"
                              : student.eligibilityDecision === "DECLINED"
                              ? "✗ Menolak"
                              : "Menunggu konfirmasi"}
                          </span>
                        )}
                        {student.gradesFinalized && (
                          <span
                            title={
                              student.gradesFinalizedBy
                                ? `Difinalisasi oleh ${student.gradesFinalizedBy}`
                                : "Nilai rapor sudah final & terkunci"
                            }
                            className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700"
                          >
                            <Lock className="h-2.5 w-2.5" />
                            Nilai Final
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Aksi */}
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        {student.status !== "INCOMPLETE_DATA" && (
                          <button
                            type="button"
                            onClick={() => onConfirmDecision(student)}
                            title="Konfirmasi Terima / Tolak Eligible"
                            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                              student.eligibilityDecision === "ACCEPTED"
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                : student.eligibilityDecision === "DECLINED"
                                ? "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                                : "border-slate-200 bg-white text-sky-600 hover:border-sky-300 hover:bg-sky-50"
                            }`}
                          >
                            <UserCheck className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onToggleGradeLock(student)}
                          title={
                            student.gradesFinalized
                              ? "Buka Kunci Finalisasi Nilai"
                              : "Kunci / Finalisasi Nilai Siswa"
                          }
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                            student.gradesFinalized
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-amber-50 hover:border-amber-300 hover:text-amber-700"
                              : "border-slate-200 bg-white text-slate-400 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700"
                          }`}
                        >
                          {student.gradesFinalized ? (
                            <Lock className="h-4 w-4" />
                          ) : (
                            <LockOpen className="h-4 w-4" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditGrades(student)}
                          title="Kelola Nilai Rapor Mapel"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-indigo-600 transition hover:border-indigo-300 hover:bg-indigo-50"
                        >
                          <BookOpen className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onViewTrend(student)}
                          title="Detail Tren Nilai"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-emerald-600 transition hover:border-emerald-300 hover:bg-emerald-50"
                        >
                          <TrendingUp className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestDelete(student)}
                          title="Hapus Siswa"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
