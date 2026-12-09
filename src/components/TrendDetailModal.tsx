"use client";

import { useMemo } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Award,
  BookOpen,
  TrendingDown,
  TrendingUp,
  X,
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
import type { DashboardStudentDto } from "@/lib/db-service";
import { aggregateSubjectGrades } from "@/lib/eligibility";

interface TrendDetailModalProps {
  student: DashboardStudentDto;
  onClose: () => void;
  onOpenGradeEditor: (student: DashboardStudentDto) => void;
}

interface SemesterPoint {
  semesterLabel: string;
  semesterNum: number;
  average: number;
  subjectCount: number;
}

interface TrendTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{
    payload?: SemesterPoint;
  }>;
}

function TrendTooltip({ active, payload }: TrendTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div className="rounded-xl border border-slate-700 bg-slate-900/95 px-3.5 py-2.5 text-white shadow-premium">
      <p className="text-xs font-bold text-slate-200">
        Semester {item.semesterNum}
      </p>
      <p className="mt-1 font-mono text-base font-extrabold tabular-nums text-indigo-300">
        {item.average > 0 ? item.average.toFixed(2) : "Belum ada nilai"}
      </p>
      <p className="mt-0.5 text-[11px] text-slate-400">
        {item.subjectCount} mata pelajaran tercatat
      </p>
    </div>
  );
}

export default function TrendDetailModal({
  student,
  onClose,
  onOpenGradeEditor,
}: TrendDetailModalProps) {
  const agg = useMemo(
    () => aggregateSubjectGrades(student.subjectGrades),
    [student.subjectGrades]
  );

  const chartData = useMemo<SemesterPoint[]>(() => {
    return [1, 2, 3, 4, 5].map((sem, idx) => ({
      semesterLabel: `Sem ${sem}`,
      semesterNum: sem,
      average: student.semesters[idx],
      subjectCount: agg.subjectCountBySemester[idx],
    }));
  }, [student.semesters, agg.subjectCountBySemester]);

  const { highestGrade, lowestGrade } = useMemo(() => {
    const valid = student.subjectGrades.filter(
      (g) => Number.isFinite(g.score) && g.score > 0
    );
    if (valid.length === 0) {
      return { highestGrade: null, lowestGrade: null };
    }
    let highest = valid[0];
    let lowest = valid[0];
    for (const g of valid) {
      if (g.score > highest.score) highest = g;
      if (g.score < lowest.score) lowest = g;
    }
    return { highestGrade: highest, lowestGrade: lowest };
  }, [student.subjectGrades]);

  const yDomain = useMemo<[number, number]>(() => {
    const nonZero = student.semesters.filter((v) => v > 0);
    if (nonZero.length === 0) return [60, 100];
    const min = Math.min(...nonZero);
    const lower = Math.max(0, Math.floor((min - 5) / 5) * 5);
    return [lower, 100];
  }, [student.semesters]);

  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="animate-modal-in flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-premium"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 bg-slate-50/70 px-6 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold text-slate-900">
                Analisis Tren Nilai Rapor
              </h3>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  student.status === "ELIGIBLE"
                    ? "bg-emerald-100 text-emerald-700"
                    : student.status === "NOT_ELIGIBLE"
                    ? "bg-slate-200 text-slate-700"
                    : "bg-amber-100 text-amber-700"
                }`}
              >
                {student.rank !== null ? `Peringkat #${student.rank} • ` : ""}
                {student.status === "ELIGIBLE"
                  ? "ELIGIBLE"
                  : student.status === "NOT_ELIGIBLE"
                  ? "CADANGAN"
                  : "PERLU VERIFIKASI"}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              <span className="font-semibold text-slate-700">
                {student.name}
              </span>{" "}
              • NISN{" "}
              <span className="font-mono tabular-nums">{student.nisn}</span> •{" "}
              {student.major}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* 4 Summary Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3">
              <p className="text-[11px] font-semibold text-slate-500">
                Total Rerata
              </p>
              <p className="mt-1 font-mono text-xl font-extrabold tabular-nums text-slate-900">
                {student.averageScore > 0
                  ? student.averageScore.toFixed(2)
                  : "—"}
              </p>
              <p className="mt-0.5 text-[10px] text-slate-400">
                Semester 1 s.d. 5
              </p>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3">
              <p className="text-[11px] font-semibold text-slate-500">
                Tren (S5 − S1)
              </p>
              <div className="mt-1 flex items-center gap-1">
                {student.trendSlope >= 0 ? (
                  <TrendingUp className="h-4 w-4 text-emerald-600" />
                ) : (
                  <TrendingDown className="h-4 w-4 text-rose-600" />
                )}
                <span
                  className={`font-mono text-xl font-extrabold tabular-nums ${
                    student.trendSlope > 0
                      ? "text-emerald-600"
                      : student.trendSlope < 0
                      ? "text-rose-600"
                      : "text-slate-700"
                  }`}
                >
                  {student.trendSlope >= 0 ? "+" : ""}
                  {student.trendSlope.toFixed(2)}
                </span>
              </div>
              <p className="mt-0.5 text-[10px] text-slate-400">
                {student.trendSlope > 0
                  ? "Tren meningkat"
                  : student.trendSlope < 0
                  ? "Tren menurun"
                  : "Stabil"}
              </p>
            </div>

            <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/40 p-3">
              <p className="flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                <ArrowUpRight className="h-3.5 w-3.5" />
                Mapel Tertinggi
              </p>
              <p className="mt-1 font-mono text-xl font-extrabold tabular-nums text-emerald-700">
                {highestGrade ? highestGrade.score.toFixed(1) : "—"}
              </p>
              <p className="mt-0.5 truncate text-[10px] font-medium text-emerald-700/80">
                {highestGrade
                  ? `${highestGrade.subjectName} (S${highestGrade.semester})`
                  : "Belum ada data"}
              </p>
            </div>

            <div className="rounded-xl border border-rose-200/70 bg-rose-50/40 p-3">
              <p className="flex items-center gap-1 text-[11px] font-semibold text-rose-700">
                <ArrowDownRight className="h-3.5 w-3.5" />
                Mapel Terendah
              </p>
              <p className="mt-1 font-mono text-xl font-extrabold tabular-nums text-rose-700">
                {lowestGrade ? lowestGrade.score.toFixed(1) : "—"}
              </p>
              <p className="mt-0.5 truncate text-[10px] font-medium text-rose-700/80">
                {lowestGrade
                  ? `${lowestGrade.subjectName} (S${lowestGrade.semester})`
                  : "Belum ada data"}
              </p>
            </div>
          </div>

          {/* Recharts LineChart */}
          <div className="rounded-xl border border-slate-200/80 bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Lintasan Rerata Semester 1–5
              </h4>
              {student.averageScore > 0 && (
                <span className="font-mono text-[11px] font-semibold tabular-nums text-indigo-600">
                  Garis Rerata: {student.averageScore.toFixed(2)}
                </span>
              )}
            </div>
            <div className="h-56 w-full">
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
                    dataKey="semesterLabel"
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
                  <Tooltip content={<TrendTooltip />} />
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
                    activeDot={{
                      r: 7,
                      fill: "#4f46e5",
                      stroke: "#ffffff",
                      strokeWidth: 2,
                    }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Per-semester count pills */}
          <div className="grid grid-cols-5 gap-2">
            {chartData.map((item) => (
              <div
                key={item.semesterNum}
                className={`rounded-xl border p-2.5 text-center ${
                  item.subjectCount > 0
                    ? "border-slate-200 bg-slate-50/70"
                    : "border-amber-200 bg-amber-50/70"
                }`}
              >
                <p className="text-[10px] font-bold uppercase text-slate-400">
                  {item.semesterLabel}
                </p>
                <p className="mt-0.5 font-mono text-sm font-extrabold tabular-nums text-slate-800">
                  {item.average > 0 ? item.average.toFixed(2) : "—"}
                </p>
                <p className="text-[10px] text-slate-500">
                  {item.subjectCount} mapel
                </p>
              </div>
            ))}
          </div>

          {/* Achievements */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
                <Award className="h-3.5 w-3.5 text-amber-500" />
                Daftar Prestasi ({student.achievements.length})
              </h4>
              <span className="font-mono text-xs font-bold tabular-nums text-amber-700">
                Poin Top 3: {student.achievementPoints.toFixed(0)} pt
              </span>
            </div>
            {student.achievements.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-3 text-xs text-slate-500">
                Belum ada prestasi yang dicatat untuk siswa ini.
              </div>
            ) : (
              <div className="space-y-1.5">
                {student.achievements.map((ach, idx) => (
                  <div
                    key={ach.id ?? `${ach.title}-${idx}`}
                    className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5"
                  >
                    <div>
                      <p className="text-xs font-semibold text-slate-800">
                        {ach.title}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Tingkat {ach.level}
                      </p>
                    </div>
                    <span className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 font-mono text-xs font-bold tabular-nums text-amber-700">
                      +{ach.points} pt
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/60 px-6 py-3.5">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenGradeEditor(student);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
          >
            <BookOpen className="h-3.5 w-3.5" />
            Edit Nilai Rapor Mapel
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
