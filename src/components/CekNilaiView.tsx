"use client";

import Link from "next/link";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Clock,
  Copy,
  FileEdit,
  Info,
  Loader2,
  Lock,
  LogIn,
  RefreshCw,
  Search,
  TrendingDown,
  TrendingUp,
  User,
  Users,
  X,
} from "lucide-react";
import {
  compareSubjectNamesForMatrix,
  groupSubjectGradesForSemester,
  sortSubjectGradesByErapor,
} from "@/lib/subject-order";

interface SchoolSummary {
  name: string;
  npsn: string;
  academicYear: string;
  activeSemesters: 4 | 5;
}

interface StudentDirectoryItem {
  id: string;
  name: string;
  className: string;
  major: string;
  gradesFinalized: boolean;
  gradesFinalizedAt: string | null;
}

interface SubjectGradeItem {
  semester: number;
  subjectName: string;
  score: number;
}

interface StudentGradeDetail {
  id: string;
  name: string;
  nisn: string;
  nis: string | null;
  className: string;
  major: string;
  semesters: [number, number, number, number, number];
  averageScore: number;
  trendSlope: number;
  gradesFinalized: boolean;
  gradesFinalizedAt: string | null;
  subjectGrades: SubjectGradeItem[];
}

interface DirectoryPayload {
  school: SchoolSummary;
  classes: string[];
  students: StudentDirectoryItem[];
}

interface DetailPayload {
  school: SchoolSummary;
  student: StudentGradeDetail;
}

type SemesterTab = "ALL" | 1 | 2 | 3 | 4 | 5;
type PageMode = "ceknilai" | "verifikasi";
type MonitorFilter = "ALL" | "FINALIZED" | "PENDING";

function formatShortDateTime(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export default function CekNilaiView() {
  const [pageMode, setPageMode] = useState<PageMode>("ceknilai");
  const [monitorClass, setMonitorClass] = useState<string>("ALL");
  const [monitorStatus, setMonitorStatus] = useState<MonitorFilter>("ALL");
  const [monitorSearch, setMonitorSearch] = useState<string>("");
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);

  const [school, setSchool] = useState<SchoolSummary | null>(null);
  const [classes, setClasses] = useState<string[]>([]);
  const [directory, setDirectory] = useState<StudentDirectoryItem[]>([]);
  const [isLoadingDirectory, setIsLoadingDirectory] = useState(true);
  const [directoryError, setDirectoryError] = useState<string | null>(null);

  const [selectedClass, setSelectedClass] = useState<string>("");
  const [selectedStudentId, setSelectedStudentId] = useState<string>("");
  const [studentQuery, setStudentQuery] = useState<string>("");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const [studentDetail, setStudentDetail] = useState<StudentGradeDetail | null>(
    null
  );
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<SemesterTab>("ALL");

  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const loadDirectory = useCallback(async () => {
    setIsLoadingDirectory(true);
    setDirectoryError(null);
    try {
      const res = await fetch("/api/ceknilai", { cache: "no-store" });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Gagal memuat daftar kelas dan siswa.");
      }
      const data = (await res.json()) as DirectoryPayload;
      setSchool(data.school);
      setClasses(data.classes);
      setDirectory(data.students);
    } catch (err) {
      setDirectoryError(
        err instanceof Error ? err.message : "Gagal terhubung ke server."
      );
    } finally {
      setIsLoadingDirectory(false);
    }
  }, []);

  useEffect(() => {
    void loadDirectory();
  }, [loadDirectory]);

  // Close searchable dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const classCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of directory) {
      map.set(item.className, (map.get(item.className) ?? 0) + 1);
    }
    return map;
  }, [directory]);

  const verificationSummary = useMemo(() => {
    const total = directory.length;
    const finalized = directory.filter((s) => s.gradesFinalized).length;
    const pending = total - finalized;
    const percent = total > 0 ? Math.round((finalized / total) * 100) : 0;
    return { total, finalized, pending, percent };
  }, [directory]);

  const classVerificationStats = useMemo(() => {
    const map = new Map<
      string,
      { className: string; total: number; finalized: number; pending: number }
    >();
    for (const s of directory) {
      const entry = map.get(s.className) ?? {
        className: s.className,
        total: 0,
        finalized: 0,
        pending: 0,
      };
      entry.total += 1;
      if (s.gradesFinalized) entry.finalized += 1;
      else entry.pending += 1;
      map.set(s.className, entry);
    }
    return Array.from(map.values()).sort((a, b) =>
      a.className.localeCompare(b.className, "id", {
        numeric: true,
        sensitivity: "base",
      })
    );
  }, [directory]);

  const filteredMonitorStudents = useMemo(() => {
    const q = monitorSearch.trim().toLowerCase();
    return directory.filter((s) => {
      if (monitorClass !== "ALL" && s.className !== monitorClass) return false;
      if (monitorStatus === "FINALIZED" && !s.gradesFinalized) return false;
      if (monitorStatus === "PENDING" && s.gradesFinalized) return false;
      if (q && !`${s.name} ${s.className} ${s.major}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [directory, monitorClass, monitorStatus, monitorSearch]);

  const handleCopyPendingWa = async () => {
    const pending = filteredMonitorStudents.filter((s) => !s.gradesFinalized);
    if (pending.length === 0) {
      setCopiedMsg("Semua siswa pada filter ini sudah finalisasi!");
      window.setTimeout(() => setCopiedMsg(null), 3000);
      return;
    }
    const grouped = new Map<string, StudentDirectoryItem[]>();
    for (const s of pending) {
      const list = grouped.get(s.className) ?? [];
      list.push(s);
      grouped.set(s.className, list);
    }
    const lines: string[] = [
      `*Daftar Siswa Belum Finalisasi Nilai Rapor (${pending.length} siswa)*`,
      "",
    ];
    for (const [cls, list] of grouped.entries()) {
      lines.push(`*${cls}* (${list.length} siswa):`);
      list.forEach((s, idx) => lines.push(`${idx + 1}. ${s.name}`));
      lines.push("");
    }
    try {
      await navigator.clipboard.writeText(lines.join("\n").trim());
      setCopiedMsg(`Disalin (${pending.length} siswa belum finalisasi)`);
      window.setTimeout(() => setCopiedMsg(null), 3000);
    } catch {
      setCopiedMsg("Gagal menyalin ke clipboard");
      window.setTimeout(() => setCopiedMsg(null), 3000);
    }
  };

  const studentsInClass = useMemo(() => {
    if (!selectedClass) return [];
    return directory.filter((s) => s.className === selectedClass);
  }, [directory, selectedClass]);

  const filteredStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    if (!q) return studentsInClass;
    return studentsInClass.filter((s) => s.name.toLowerCase().includes(q));
  }, [studentsInClass, studentQuery]);

  const selectedDirectoryStudent = useMemo(
    () => directory.find((s) => s.id === selectedStudentId) ?? null,
    [directory, selectedStudentId]
  );

  const loadStudentDetail = useCallback(async (studentId: string) => {
    setIsLoadingDetail(true);
    setDetailError(null);
    try {
      const res = await fetch(
        `/api/ceknilai?studentId=${encodeURIComponent(studentId)}`,
        { cache: "no-store" }
      );
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Gagal memuat rincian nilai siswa.");
      }
      const data = (await res.json()) as DetailPayload;
      setSchool(data.school);
      setStudentDetail(data.student);
      setActiveTab("ALL");
    } catch (err) {
      setStudentDetail(null);
      setDetailError(
        err instanceof Error ? err.message : "Gagal memuat nilai siswa."
      );
    } finally {
      setIsLoadingDetail(false);
    }
  }, []);

  const handleSelectClass = (cls: string) => {
    setSelectedClass(cls);
    setSelectedStudentId("");
    setStudentQuery("");
    setStudentDetail(null);
    setDetailError(null);
    setIsDropdownOpen(Boolean(cls));
    if (cls) {
      window.setTimeout(() => searchInputRef.current?.focus(), 50);
    }
  };

  const handleSelectStudent = (item: StudentDirectoryItem) => {
    setSelectedStudentId(item.id);
    setStudentQuery(item.name);
    setIsDropdownOpen(false);
    void loadStudentDetail(item.id);
  };

  const handleClearStudent = () => {
    setSelectedStudentId("");
    setStudentQuery("");
    setStudentDetail(null);
    setDetailError(null);
    setIsDropdownOpen(true);
    window.setTimeout(() => searchInputRef.current?.focus(), 20);
  };

  const activeSemesterCount = school?.activeSemesters ?? 5;
  const semesterNumbers = useMemo(
    () =>
      Array.from({ length: activeSemesterCount }, (_, i) => (i + 1) as 1 | 2 | 3 | 4 | 5),
    [activeSemesterCount]
  );

  // Matrix rows for "Semua Semester" view
  const subjectMatrix = useMemo(() => {
    if (!studentDetail) return [];
    const map = new Map<string, Record<number, number>>();
    for (const g of studentDetail.subjectGrades) {
      const row = map.get(g.subjectName) ?? {};
      row[g.semester] = g.score;
      map.set(g.subjectName, row);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => compareSubjectNamesForMatrix(a, b))
      .map(([subjectName, scores]) => {
        const vals = semesterNumbers
          .map((sem) => scores[sem])
          .filter((v): v is number => typeof v === "number" && v > 0);
        const avg =
          vals.length > 0
            ? vals.reduce((sum, v) => sum + v, 0) / vals.length
            : null;
        return { subjectName, scores, avg };
      });
  }, [studentDetail, semesterNumbers]);

  const activeSemesterSubjects = useMemo(() => {
    if (!studentDetail || activeTab === "ALL") return [];
    return sortSubjectGradesByErapor(
      studentDetail.subjectGrades.filter((g) => g.semester === activeTab)
    );
  }, [studentDetail, activeTab]);

  const activeSemesterGroups = useMemo(() => {
    if (activeTab === "ALL") return [];
    return groupSubjectGradesForSemester(activeTab, activeSemesterSubjects);
  }, [activeTab, activeSemesterSubjects]);

  return (
    <div className="min-h-screen bg-[#f8fafc] pb-16">
      {/* Header */}
      <header className="relative overflow-hidden bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-emerald-500/15 blur-3xl" />

        <div className="relative mx-auto flex max-w-5xl flex-col justify-between gap-4 px-4 py-6 sm:flex-row sm:items-center sm:px-6 lg:px-8">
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
                <span className="rounded-full border border-indigo-400/30 bg-indigo-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-200">
                  Cek Nilai Langsung • Hanya Lihat
                </span>
                {school && (
                  <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-slate-200">
                    TA {school.academicYear}
                  </span>
                )}
              </div>
              <h1 className="mt-1 text-lg font-extrabold tracking-tight text-white sm:text-xl">
                Cek Nilai Rapor Siswa — {school?.name ?? "SNPMB"}
              </h1>
              <p className="text-xs text-slate-300">
                {school ? `NPSN ${school.npsn} • ` : ""}
                Pilih kelas lalu cari nama siswa untuk melihat rincian nilai rapor Semester 1–{activeSemesterCount}.
              </p>
            </div>
          </div>

          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white transition hover:border-indigo-300/60 hover:bg-indigo-500/30 sm:self-center"
          >
            <LogIn className="h-4 w-4" />
            Login Portal Siswa
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 pt-6 sm:px-6 lg:px-8">
        {/* Top Mode Tabs: Cek Nilai vs Pantau Verifikasi Wali Kelas */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-2 shadow-soft">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPageMode("ceknilai")}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                pageMode === "ceknilai"
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <BookOpen className="h-4 w-4" />
              Cek Nilai Siswa
            </button>
            <button
              type="button"
              onClick={() => setPageMode("verifikasi")}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                pageMode === "verifikasi"
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <ClipboardCheck className="h-4 w-4" />
              Pantau Verifikasi Kelas (Wali Kelas)
              {!isLoadingDirectory && verificationSummary.total > 0 && (
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                    pageMode === "verifikasi"
                      ? "bg-emerald-500/30 text-emerald-200"
                      : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                  }`}
                >
                  {verificationSummary.finalized}/{verificationSummary.total} Final
                </span>
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={() => void loadDirectory()}
            disabled={isLoadingDirectory}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoadingDirectory ? "animate-spin" : ""}`}
            />
            Refresh Data
          </button>
        </div>

        {pageMode === "verifikasi" ? (
          <div className="space-y-5">
            {/* Summary Strip */}
            <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-soft">
                <p className="text-[11px] font-semibold text-slate-500">Total Siswa</p>
                <p className="mt-1 font-mono text-2xl font-extrabold text-slate-900">
                  {verificationSummary.total}
                </p>
              </div>
              <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-4 shadow-soft">
                <p className="text-[11px] font-semibold text-emerald-700">Sudah Final</p>
                <p className="mt-1 font-mono text-2xl font-extrabold text-emerald-700">
                  {verificationSummary.finalized}
                </p>
              </div>
              <div className="rounded-2xl border border-amber-200/80 bg-amber-50/50 p-4 shadow-soft">
                <p className="text-[11px] font-semibold text-amber-800">Belum Final</p>
                <p className="mt-1 font-mono text-2xl font-extrabold text-amber-800">
                  {verificationSummary.pending}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-soft">
                <p className="text-[11px] font-semibold text-slate-500">Progres</p>
                <p className="mt-1 font-mono text-2xl font-extrabold text-indigo-700">
                  {verificationSummary.percent}%
                </p>
              </div>
            </section>

            {/* Rekap per Kelas */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft sm:p-6">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900 sm:text-base">
                    Progres Verifikasi Nilai per Kelas
                  </h2>
                  <p className="text-xs text-slate-500">
                    Klik kelas untuk memantau daftar siswa yang sudah dan belum finalisasi nilai.
                  </p>
                </div>
                {monitorClass !== "ALL" && (
                  <button
                    type="button"
                    onClick={() => setMonitorClass("ALL")}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    <X className="h-3.5 w-3.5" />
                    Semua Kelas
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5">
                {classVerificationStats.map((cls) => {
                  const pct =
                    cls.total > 0
                      ? Math.round((cls.finalized / cls.total) * 100)
                      : 0;
                  const active = monitorClass === cls.className;
                  const allDone = cls.pending === 0 && cls.total > 0;
                  return (
                    <button
                      key={cls.className}
                      type="button"
                      onClick={() =>
                        setMonitorClass(active ? "ALL" : cls.className)
                      }
                      className={`rounded-xl border p-3 text-left transition ${
                        active
                          ? "border-indigo-500 bg-indigo-50/70 ring-2 ring-indigo-500/20"
                          : allDone
                          ? "border-emerald-200 bg-emerald-50/30 hover:border-emerald-300"
                          : "border-slate-200 bg-slate-50/60 hover:border-indigo-300 hover:bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-extrabold text-slate-900">
                          {cls.className}
                        </span>
                        <span className="rounded-full bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700 ring-1 ring-slate-200">
                          {pct}%
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                        <div
                          className={`h-full rounded-full ${
                            allDone ? "bg-emerald-500" : "bg-indigo-500"
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-[11px]">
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

            {/* Daftar Status Siswa */}
            <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-soft">
              <div className="flex flex-col gap-3 border-b border-slate-100 p-5 sm:px-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: "ALL", label: "Semua" },
                        { id: "FINALIZED", label: "Sudah Final" },
                        { id: "PENDING", label: "Belum Final" },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setMonitorStatus(f.id)}
                        className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                          monitorStatus === f.id
                            ? "bg-slate-900 text-white"
                            : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    {copiedMsg && (
                      <span className="text-xs font-semibold text-emerald-700">
                        {copiedMsg}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleCopyPendingWa()}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 transition hover:bg-amber-100"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Salin Daftar Belum Final (WA)
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                  <div className="relative sm:col-span-8">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={monitorSearch}
                      onChange={(e) => setMonitorSearch(e.target.value)}
                      placeholder="Cari nama siswa atau kelas..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-9 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <select
                      value={monitorClass}
                      onChange={(e) => setMonitorClass(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    >
                      <option value="ALL">
                        Semua Kelas ({verificationSummary.total} siswa)
                      </option>
                      {classVerificationStats.map((cls) => (
                        <option key={cls.className} value={cls.className}>
                          {cls.className} ({cls.finalized}/{cls.total} final)
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                {filteredMonitorStudents.length === 0 ? (
                  <div className="py-12 text-center text-xs text-slate-500">
                    Tidak ada siswa yang cocok dengan filter saat ini.
                  </div>
                ) : (
                  <table className="w-full min-w-[600px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="w-12 px-4 py-3 text-center">No</th>
                        <th className="px-4 py-3">Nama Siswa</th>
                        <th className="px-4 py-3">Kelas</th>
                        <th className="px-4 py-3 text-center">Status Verifikasi</th>
                        <th className="px-4 py-3">Waktu Final</th>
                        <th className="px-4 py-3 text-right">Nilai</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredMonitorStudents.map((item, idx) => (
                        <tr key={item.id} className="hover:bg-slate-50/80">
                          <td className="px-4 py-3 text-center font-mono text-slate-400">
                            {idx + 1}
                          </td>
                          <td className="px-4 py-3 font-bold text-slate-900">
                            {item.name}
                          </td>
                          <td className="px-4 py-3">
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700">
                              {item.className}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center">
                            {item.gradesFinalized ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                                <CheckCircle2 className="h-3 w-3" />
                                Sudah Final
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
                                <Clock className="h-3 w-3" />
                                Belum Final
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-[11px] text-slate-500">
                            {formatShortDateTime(item.gradesFinalizedAt)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setPageMode("ceknilai");
                                setSelectedClass(item.className);
                                handleSelectStudent(item);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100"
                            >
                              <BookOpen className="h-3 w-3" />
                              Lihat Nilai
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
        ) : (
          <>
        {/* Notice Banner */}
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-indigo-200/80 bg-indigo-50/70 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5">
          <div className="flex items-start gap-3">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
            <p className="text-xs leading-relaxed text-slate-700">
              Halaman ini bersifat <strong className="text-slate-900">hanya lihat (read-only)</strong> untuk memudahkan pengecekan nilai rapor. Jika ditemukan selisih nilai dan ingin{" "}
              <strong className="text-indigo-700">mengajukan pembetulan/perubahan nilai</strong>, silakan login terlebih dahulu ke Portal Siswa.
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex shrink-0 items-center justify-center gap-1.5 self-start rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700 sm:self-center"
          >
            <FileEdit className="h-3.5 w-3.5" />
            Login Ajukan Perubahan
          </Link>
        </div>

        {/* Filter Card: Pilih Kelas & Cari Nama Siswa */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 sm:text-base">
                Pilih Kelas & Cari Nama Siswa
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                1. Pilih kelas terlebih dahulu, kemudian 2. cari dan pilih nama Anda dari daftar dropdown.
              </p>
            </div>
            {!isLoadingDirectory && directory.length > 0 && (
              <span className="hidden rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-[11px] font-bold text-slate-600 sm:inline-flex sm:items-center sm:gap-1.5">
                <Users className="h-3.5 w-3.5 text-slate-500" />
                {classes.length} kelas • {directory.length} siswa
              </span>
            )}
          </div>

          {directoryError ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-rose-200 bg-rose-50/50 px-4 py-8 text-center">
              <AlertTriangle className="h-6 w-6 text-rose-500" />
              <p className="mt-2 text-xs font-semibold text-rose-700">
                {directoryError}
              </p>
              <button
                type="button"
                onClick={() => void loadDirectory()}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Coba Lagi
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
              {/* Step 1: Class Dropdown */}
              <div className="md:col-span-4">
                <label
                  htmlFor="ceknilai-class"
                  className="mb-1.5 block text-xs font-bold text-slate-700"
                >
                  1. Pilih Kelas
                </label>
                <div className="relative">
                  <select
                    id="ceknilai-class"
                    value={selectedClass}
                    disabled={isLoadingDirectory}
                    onChange={(e) => handleSelectClass(e.target.value)}
                    className="w-full appearance-none rounded-xl border border-slate-200 bg-slate-50/70 py-3 pl-3.5 pr-10 text-sm font-semibold text-slate-900 transition focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <option value="">
                      {isLoadingDirectory
                        ? "Memuat daftar kelas..."
                        : "-- Pilih Kelas --"}
                    </option>
                    {classes.map((cls) => (
                      <option key={cls} value={cls}>
                        {cls} ({classCounts.get(cls) ?? 0} siswa)
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                </div>
              </div>

              {/* Step 2: Searchable Student Name Dropdown */}
              <div className="md:col-span-8" ref={dropdownRef}>
                <label
                  htmlFor="ceknilai-student-search"
                  className="mb-1.5 block text-xs font-bold text-slate-700"
                >
                  2. Cari & Pilih Nama Siswa
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    ref={searchInputRef}
                    id="ceknilai-student-search"
                    type="text"
                    autoComplete="off"
                    disabled={!selectedClass || isLoadingDirectory}
                    value={studentQuery}
                    onFocus={() => {
                      if (selectedClass) setIsDropdownOpen(true);
                    }}
                    onChange={(e) => {
                      const val = e.target.value;
                      setStudentQuery(val);
                      setIsDropdownOpen(true);
                      if (
                        selectedDirectoryStudent &&
                        val !== selectedDirectoryStudent.name
                      ) {
                        setSelectedStudentId("");
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") {
                        setIsDropdownOpen(false);
                      } else if (
                        e.key === "Enter" &&
                        isDropdownOpen &&
                        filteredStudents.length === 1
                      ) {
                        e.preventDefault();
                        handleSelectStudent(filteredStudents[0]);
                      }
                    }}
                    placeholder={
                      !selectedClass
                        ? "Pilih kelas terlebih dahulu..."
                        : `Ketik atau pilih nama siswa di kelas ${selectedClass}...`
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-3 pl-10 pr-16 text-sm font-medium text-slate-900 transition placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                  />

                  <div className="absolute right-2.5 top-1/2 flex -translate-y-1/2 items-center gap-1">
                    {studentQuery && selectedClass && (
                      <button
                        type="button"
                        onClick={handleClearStudent}
                        title="Hapus pilihan"
                        className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!selectedClass || isLoadingDirectory}
                      onClick={() => setIsDropdownOpen((prev) => !prev)}
                      aria-label="Buka daftar nama siswa"
                      className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:opacity-40"
                    >
                      <ChevronDown
                        className={`h-4 w-4 transition-transform ${
                          isDropdownOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                  </div>

                  {/* Dropdown Options */}
                  {isDropdownOpen && selectedClass && (
                    <div className="absolute left-0 right-0 top-full z-30 mt-1.5 max-h-72 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
                      {filteredStudents.length === 0 ? (
                        <div className="px-3 py-6 text-center text-xs text-slate-500">
                          Nama siswa{" "}
                          <span className="font-semibold text-slate-700">
                            &ldquo;{studentQuery}&rdquo;
                          </span>{" "}
                          tidak ditemukan di kelas {selectedClass}.
                        </div>
                      ) : (
                        <ul role="listbox" className="space-y-0.5">
                          {filteredStudents.map((item) => {
                            const isSelected = item.id === selectedStudentId;
                            return (
                              <li key={item.id}>
                                <button
                                  type="button"
                                  role="option"
                                  aria-selected={isSelected}
                                  onClick={() => handleSelectStudent(item)}
                                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs transition ${
                                    isSelected
                                      ? "bg-indigo-50 font-bold text-indigo-700"
                                      : "font-medium text-slate-700 hover:bg-slate-100"
                                  }`}
                                >
                                  <div className="flex min-w-0 items-center gap-2.5">
                                    <User
                                      className={`h-3.5 w-3.5 shrink-0 ${
                                        isSelected
                                          ? "text-indigo-600"
                                          : "text-slate-400"
                                      }`}
                                    />
                                    <span className="truncate">{item.name}</span>
                                  </div>
                                  <div className="ml-2 flex shrink-0 items-center gap-1.5">
                                    {item.gradesFinalized ? (
                                      <span className="inline-flex items-center gap-0.5 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                                        <Lock className="h-2.5 w-2.5" />
                                        Final
                                      </span>
                                    ) : (
                                      <span className="rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-amber-200">
                                        Belum
                                      </span>
                                    )}
                                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                                      {item.major}
                                    </span>
                                    {isSelected && (
                                      <Check className="h-3.5 w-3.5 text-indigo-600" />
                                    )}
                                  </div>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Loading Detail State */}
        {isLoadingDetail && (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-white px-6 py-16 text-center shadow-soft">
            <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
            <p className="mt-3 text-xs font-semibold text-slate-600">
              Memuat rincian nilai rapor siswa...
            </p>
          </div>
        )}

        {/* Detail Error State */}
        {!isLoadingDetail && detailError && (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-white px-6 py-12 text-center shadow-soft">
            <AlertTriangle className="h-7 w-7 text-rose-500" />
            <p className="mt-2 text-sm font-bold text-slate-900">
              Gagal Memuat Nilai Siswa
            </p>
            <p className="mt-1 text-xs text-slate-500">{detailError}</p>
          </div>
        )}

        {/* Empty State before selecting student */}
        {!isLoadingDetail && !detailError && !studentDetail && (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/70 px-6 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
              <BookOpen className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-sm font-bold text-slate-900">
              Belum Ada Siswa yang Dipilih
            </h3>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">
              Silakan pilih <strong>Kelas</strong> terlebih dahulu, lalu cari dan pilih{" "}
              <strong>Nama Siswa</strong> pada dropdown di atas untuk melihat rincian nilai rapor Semester 1–{activeSemesterCount}.
            </p>
          </div>
        )}

        {/* Student Grade Detail (Read-Only) */}
        {!isLoadingDetail && !detailError && studentDetail && (
          <>
            {/* Student Summary Card */}
            <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-6 text-white shadow-premium">
              <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md border border-indigo-400/30 bg-indigo-500/20 px-2.5 py-0.5 font-mono text-[11px] font-bold text-indigo-200">
                      Kelas {studentDetail.className}
                    </span>
                    <span className="rounded-md border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-slate-200">
                      {studentDetail.major}
                    </span>
                    {studentDetail.gradesFinalized ? (
                      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-400/40 bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-200">
                        <Lock className="h-3 w-3" />
                        Sudah Verifikasi & Final
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/40 bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
                        <Clock className="h-3 w-3" />
                        Belum Finalisasi
                      </span>
                    )}
                  </div>
                  <h2 className="mt-2.5 text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                    {studentDetail.name}
                  </h2>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300">
                    <span>
                      NISN:{" "}
                      <span className="font-mono font-semibold text-white">
                        {studentDetail.nisn}
                      </span>
                    </span>
                    {studentDetail.nis && (
                      <span>
                        NIS:{" "}
                        <span className="font-mono font-semibold text-white">
                          {studentDetail.nis}
                        </span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Average & Trend */}
                <div className="flex flex-wrap items-center gap-3">
                  <div className="rounded-2xl border border-white/15 bg-white/10 px-5 py-3 text-center backdrop-blur-sm">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                      Rerata S1–S{activeSemesterCount}
                    </p>
                    <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-white">
                      {studentDetail.averageScore > 0
                        ? studentDetail.averageScore.toFixed(2)
                        : "—"}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-center backdrop-blur-sm">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                      Tren Nilai
                    </p>
                    <p
                      className={`mt-1 inline-flex items-center gap-1 font-mono text-lg font-extrabold tabular-nums ${
                        studentDetail.trendSlope > 0
                          ? "text-emerald-300"
                          : studentDetail.trendSlope < 0
                          ? "text-rose-300"
                          : "text-slate-200"
                      }`}
                    >
                      {studentDetail.trendSlope >= 0 ? (
                        <TrendingUp className="h-4 w-4" />
                      ) : (
                        <TrendingDown className="h-4 w-4" />
                      )}
                      {studentDetail.trendSlope >= 0 ? "+" : ""}
                      {studentDetail.trendSlope.toFixed(2)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Per-Semester Quick Strip */}
              <div
                className={`mt-5 grid gap-2.5 border-t border-white/10 pt-4 ${
                  activeSemesterCount === 4
                    ? "grid-cols-2 sm:grid-cols-4"
                    : "grid-cols-2 sm:grid-cols-5"
                }`}
              >
                {semesterNumbers.map((sem) => {
                  const avg = studentDetail.semesters[sem - 1];
                  return (
                    <div
                      key={sem}
                      className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-center"
                    >
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Semester {sem}
                      </p>
                      <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-white">
                        {avg > 0 ? avg.toFixed(2) : "—"}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Grades Table Card (Read-Only) */}
            <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-soft">
              <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:px-6">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
                    <BookOpen className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 sm:text-base">
                      Rincian Nilai Rapor Semester 1–{activeSemesterCount}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Mode hanya lihat — cocokan dengan buku rapor fisik Anda.
                    </p>
                  </div>
                </div>

                <Link
                  href="/"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100"
                >
                  <FileEdit className="h-3.5 w-3.5" />
                  Ajukan Pembetulan (Login)
                </Link>
              </div>

              {/* Semester Tabs */}
              <div className="flex items-center gap-2 overflow-x-auto border-b border-slate-100 bg-slate-50/60 px-5 py-3 sm:px-6">
                <button
                  type="button"
                  onClick={() => setActiveTab("ALL")}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    activeTab === "ALL"
                      ? "bg-slate-900 text-white shadow-sm"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  Semua Semester
                </button>
                {semesterNumbers.map((sem) => {
                  const isActive = activeTab === sem;
                  const semAvg = studentDetail.semesters[sem - 1];
                  return (
                    <button
                      key={sem}
                      type="button"
                      onClick={() => setActiveTab(sem)}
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

              {/* Table Content */}
              <div className="p-5 sm:p-6">
                {activeTab === "ALL" ? (
                  subjectMatrix.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-amber-200 bg-amber-50/40 py-10 text-center text-xs text-amber-800">
                      Belum ada data nilai mata pelajaran yang tercatat untuk siswa ini.
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-slate-200">
                      <table className="w-full min-w-[600px] text-left text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            <th className="px-4 py-3">Mata Pelajaran</th>
                            {semesterNumbers.map((sem) => (
                              <th key={sem} className="px-3 py-3 text-right">
                                Sem {sem}
                              </th>
                            ))}
                            <th className="px-4 py-3 text-right text-indigo-700">
                              Rata-rata
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {subjectMatrix.map((row) => (
                            <tr
                              key={row.subjectName}
                              className="hover:bg-slate-50/80"
                            >
                              <td className="px-4 py-3 font-medium text-slate-800">
                                {row.subjectName}
                              </td>
                              {semesterNumbers.map((sem) => {
                                const val = row.scores[sem];
                                return (
                                  <td
                                    key={sem}
                                    className="px-3 py-3 text-right font-mono text-xs font-semibold tabular-nums text-slate-700"
                                  >
                                    {typeof val === "number" && val > 0
                                      ? Math.round(val)
                                      : "—"}
                                  </td>
                                );
                              })}
                              <td className="px-4 py-3 text-right font-mono text-xs font-extrabold tabular-nums text-indigo-700">
                                {row.avg !== null ? row.avg.toFixed(2) : "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )
                ) : activeSemesterSubjects.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-amber-200 bg-amber-50/40 py-10 text-center text-xs text-amber-800">
                    Belum ada nilai mata pelajaran yang tercatat pada Semester{" "}
                    {activeTab}.
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-xl border border-slate-200">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          <th className="w-12 px-4 py-3 text-center">No</th>
                          <th className="px-4 py-3">Mata Pelajaran</th>
                          <th className="px-4 py-3 text-right">Nilai Akhir</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {activeSemesterGroups.map((group) => (
                          <Fragment key={group.title ?? "flat"}>
                            {group.title && (
                              <tr className="bg-slate-100/90">
                                <td
                                  colSpan={3}
                                  className="px-4 py-2 text-xs font-extrabold tracking-wide text-slate-700"
                                >
                                  {group.title}
                                </td>
                              </tr>
                            )}
                            {group.items.map((g, idx) => (
                              <tr
                                key={`${g.subjectName}-${idx}`}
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
                              </tr>
                            ))}
                          </Fragment>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Bottom CTA for Grade Correction */}
                <div className="mt-5 flex flex-col justify-between gap-3 rounded-xl border border-amber-200/80 bg-amber-50/60 px-4 py-3.5 sm:flex-row sm:items-center">
                  <div className="text-xs text-amber-900">
                    <p className="font-bold">
                      Menemukan kesalahan atau selisih nilai rapor?
                    </p>
                    <p className="mt-0.5 text-[11px] text-amber-800/90">
                      Pengajuan pembetulan nilai hanya dapat dilakukan setelah login ke Portal Siswa menggunakan NISN dan kata sandi Anda.
                    </p>
                  </div>
                  <Link
                    href="/"
                    className="inline-flex shrink-0 items-center justify-center gap-1.5 self-start rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white transition hover:bg-indigo-700 sm:self-center"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    Login untuk Ajukan Perubahan
                  </Link>
                </div>
              </div>
            </section>
          </>
        )}
          </>
        )}
      </main>
    </div>
  );
}
