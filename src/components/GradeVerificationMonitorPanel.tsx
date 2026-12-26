"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  Download,
  Lock,
  LockOpen,
  Search,
  Users,
  X,
} from "lucide-react";
import type { DashboardStudentDto } from "@/lib/db-service";

type VerificationFilter = "ALL" | "FINALIZED" | "PENDING";

interface GradeVerificationMonitorPanelProps {
  students: DashboardStudentDto[];
  onToggleGradeLock: (student: DashboardStudentDto) => Promise<void>;
  onNotify: (
    type: "success" | "error" | "info",
    title: string,
    description?: string
  ) => void;
}

function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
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

function escapeCsvCell(val: string | number | null | undefined): string {
  const str = val === null || val === undefined ? "" : String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export default function GradeVerificationMonitorPanel({
  students,
  onToggleGradeLock,
  onNotify,
}: GradeVerificationMonitorPanelProps) {
  const [statusFilter, setStatusFilter] = useState<VerificationFilter>("ALL");
  const [classFilter, setClassFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const summary = useMemo(() => {
    const total = students.length;
    const finalized = students.filter((s) => s.gradesFinalized).length;
    const pending = total - finalized;
    const percent = total > 0 ? Math.round((finalized / total) * 100) : 0;
    return { total, finalized, pending, percent };
  }, [students]);

  const classBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { className: string; total: number; finalized: number; pending: number }
    >();
    for (const s of students) {
      const cls = s.className?.trim() || "Tanpa Kelas";
      const entry = map.get(cls) ?? {
        className: cls,
        total: 0,
        finalized: 0,
        pending: 0,
      };
      entry.total += 1;
      if (s.gradesFinalized) {
        entry.finalized += 1;
      } else {
        entry.pending += 1;
      }
      map.set(cls, entry);
    }

    return Array.from(map.values()).sort((a, b) =>
      a.className.localeCompare(b.className, "id", {
        numeric: true,
        sensitivity: "base",
      })
    );
  }, [students]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students
      .filter((s) => {
        if (statusFilter === "FINALIZED" && !s.gradesFinalized) return false;
        if (statusFilter === "PENDING" && s.gradesFinalized) return false;
        const cls = s.className?.trim() || "Tanpa Kelas";
        if (classFilter !== "ALL" && cls !== classFilter) return false;
        if (q) {
          const hay = `${s.name} ${s.nisn} ${cls} ${s.major}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const clsA = a.className?.trim() || "Tanpa Kelas";
        const clsB = b.className?.trim() || "Tanpa Kelas";
        const clsCmp = clsA.localeCompare(clsB, "id", {
          numeric: true,
          sensitivity: "base",
        });
        if (clsCmp !== 0) return clsCmp;
        return a.name.localeCompare(b.name, "id", { sensitivity: "base" });
      });
  }, [students, statusFilter, classFilter, searchQuery]);

  const handleToggle = async (student: DashboardStudentDto) => {
    if (togglingId) return;
    setTogglingId(student.id);
    try {
      await onToggleGradeLock(student);
    } finally {
      setTogglingId(null);
    }
  };

  const handleCopyPendingList = async () => {
    const pendingList = filteredStudents.filter((s) => !s.gradesFinalized);
    if (pendingList.length === 0) {
      onNotify(
        "info",
        "Semua sudah finalisasi",
        "Tidak ada siswa yang belum finalisasi pada filter saat ini."
      );
      return;
    }

    const grouped = new Map<string, DashboardStudentDto[]>();
    for (const s of pendingList) {
      const cls = s.className?.trim() || "Tanpa Kelas";
      const list = grouped.get(cls) ?? [];
      list.push(s);
      grouped.set(cls, list);
    }

    const lines: string[] = [
      `*Daftar Siswa Belum Finalisasi Nilai Rapor (${pendingList.length} siswa)*`,
      "",
    ];
    for (const [cls, list] of grouped.entries()) {
      lines.push(`*${cls}* (${list.length} siswa):`);
      list.forEach((s, idx) => {
        lines.push(`${idx + 1}. ${s.name} (${s.nisn})`);
      });
      lines.push("");
    }

    try {
      await navigator.clipboard.writeText(lines.join("\n").trim());
      onNotify(
        "success",
        "Daftar berhasil disalin",
        `${pendingList.length} siswa belum finalisasi siap ditempel ke WhatsApp.`
      );
    } catch {
      onNotify(
        "error",
        "Gagal menyalin ke clipboard",
        "Browser tidak mengizinkan akses clipboard otomatis."
      );
    }
  };

  const handleExportCsv = () => {
    const headers = [
      "No",
      "Kelas",
      "Peminatan",
      "NISN",
      "Nama Siswa",
      "Rerata S1-S5",
      "Status Verifikasi",
      "Waktu Finalisasi",
      "Difinalisasi Oleh",
    ];
    const rows = filteredStudents.map((s, idx) => [
      idx + 1,
      s.className ?? "",
      s.major,
      s.nisn,
      s.name,
      s.averageScore > 0 ? s.averageScore.toFixed(2) : "0",
      s.gradesFinalized ? "SUDAH FINAL" : "BELUM FINAL",
      s.gradesFinalizedAt ? formatDateTime(s.gradesFinalizedAt) : "",
      s.gradesFinalizedBy ?? "",
    ]);

    const csv = [headers, ...rows]
      .map((r) => r.map(escapeCsvCell).join(","))
      .join("\r\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const suffix =
      classFilter === "ALL" ? "semua-kelas" : classFilter.replace(/\s+/g, "-");
    a.download = `monitoring-verifikasi-nilai-${suffix}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* 1. KPI Summary Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">Total Siswa</span>
            <Users className="h-4 w-4 text-indigo-500" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-slate-900">
            {summary.total}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Terdaftar di {classBreakdown.length} kelas
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-700">
              Sudah Finalisasi
            </span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-emerald-700">
            {summary.finalized}
          </p>
          <p className="mt-1 text-[11px] text-emerald-700/80">
            Nilai rapor sudah diverifikasi & terkunci
          </p>
        </div>

        <div className="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-800">
              Belum Finalisasi
            </span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-amber-800">
            {summary.pending}
          </p>
          <p className="mt-1 text-[11px] text-amber-800/80">
            Menunggu verifikasi dari siswa
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">
              Progres Keseluruhan
            </span>
            <ClipboardCheck className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-indigo-700">
            {summary.percent}%
          </p>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${summary.percent}%` }}
            />
          </div>
        </div>
      </section>

      {/* 2. Rekap Progres per Kelas */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 sm:text-base">
              Progres Verifikasi Nilai per Kelas
            </h3>
            <p className="text-xs text-slate-500">
              Klik salah satu kartu kelas untuk menyaring daftar siswa di bawah.
            </p>
          </div>
          {classFilter !== "ALL" && (
            <button
              type="button"
              onClick={() => setClassFilter("ALL")}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              <X className="h-3.5 w-3.5" />
              Tampilkan Semua Kelas
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
          {classBreakdown.map((cls) => {
            const pct =
              cls.total > 0 ? Math.round((cls.finalized / cls.total) * 100) : 0;
            const isSelected = classFilter === cls.className;
            const allDone = cls.pending === 0 && cls.total > 0;
            return (
              <button
                key={cls.className}
                type="button"
                onClick={() =>
                  setClassFilter(isSelected ? "ALL" : cls.className)
                }
                className={`rounded-xl border p-3.5 text-left transition ${
                  isSelected
                    ? "border-indigo-500 bg-indigo-50/70 ring-2 ring-indigo-500/20"
                    : allDone
                    ? "border-emerald-200 bg-emerald-50/30 hover:border-emerald-300"
                    : "border-slate-200 bg-slate-50/50 hover:border-indigo-300 hover:bg-white"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-extrabold text-slate-900">
                    {cls.className}
                  </span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                      allDone
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-slate-200/80 text-slate-700"
                    }`}
                  >
                    {pct}%
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                  <div
                    className={`h-full rounded-full transition-all ${
                      allDone ? "bg-emerald-500" : "bg-indigo-500"
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-emerald-700">
                    ✓ {cls.finalized}
                  </span>
                  <span className="font-semibold text-amber-700">
                    Belum: {cls.pending}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Tabel Monitoring Detail Siswa */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-soft">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-5 sm:px-6">
          <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
            {/* Status Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "ALL", label: "Semua", count: summary.total },
                  {
                    id: "FINALIZED",
                    label: "Sudah Finalisasi",
                    count: summary.finalized,
                  },
                  {
                    id: "PENDING",
                    label: "Belum Finalisasi",
                    count: summary.pending,
                  },
                ] as const
              ).map((tab) => {
                const active = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                      active
                        ? "bg-slate-900 text-white shadow-sm"
                        : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] ${
                        active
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

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyPendingList()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 transition hover:bg-amber-100"
              >
                <Copy className="h-3.5 w-3.5" />
                Salin Daftar Belum Final (WA)
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
            </div>
          </div>

          {/* Search & Class Select */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="relative sm:col-span-8">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama siswa, NISN, atau kelas..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-9 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="sm:col-span-4">
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="ALL">Semua Kelas ({summary.total} siswa)</option>
                {classBreakdown.map((cls) => (
                  <option key={cls.className} value={cls.className}>
                    {cls.className} — {cls.finalized}/{cls.total} final
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          {filteredStudents.length === 0 ? (
            <div className="py-14 text-center text-xs text-slate-500">
              Tidak ada siswa yang cocok dengan filter saat ini.
            </div>
          ) : (
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="w-12 px-4 py-3 text-center">No</th>
                  <th className="px-4 py-3">Siswa & NISN</th>
                  <th className="px-4 py-3">Kelas / Peminatan</th>
                  <th className="px-4 py-3 text-right">Rerata S1–S5</th>
                  <th className="px-4 py-3 text-center">Status Verifikasi</th>
                  <th className="px-4 py-3">Waktu Finalisasi</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.map((student, idx) => (
                  <tr key={student.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 text-center font-mono text-slate-400">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">{student.name}</p>
                      <p className="font-mono text-[11px] text-slate-500">
                        NISN {student.nisn}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700">
                        {student.className ?? "—"}
                      </span>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {student.major}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-sm font-bold tabular-nums text-slate-900">
                      {student.averageScore > 0
                        ? student.averageScore.toFixed(2)
                        : "—"}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {student.gradesFinalized ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                          <Lock className="h-3 w-3" />
                          Sudah Final
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700">
                          <Clock className="h-3 w-3" />
                          Belum Final
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[11px] text-slate-600">
                      {student.gradesFinalized ? (
                        <div>
                          <p className="font-semibold text-slate-800">
                            {formatDateTime(student.gradesFinalizedAt)}
                          </p>
                          {student.gradesFinalizedBy && (
                            <p className="text-[10px] text-slate-400">
                              oleh {student.gradesFinalizedBy}
                            </p>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        disabled={togglingId === student.id}
                        onClick={() => void handleToggle(student)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition disabled:opacity-50 ${
                          student.gradesFinalized
                            ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                            : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        }`}
                      >
                        {student.gradesFinalized ? (
                          <>
                            <LockOpen className="h-3.5 w-3.5" />
                            Buka Kunci
                          </>
                        ) : (
                          <>
                            <Lock className="h-3.5 w-3.5" />
                            Kunci Nilai
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
