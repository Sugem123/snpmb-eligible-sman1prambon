"use client";

import { useMemo } from "react";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Percent,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DashboardStudentDto, SchoolConfigDto } from "@/lib/db-service";
import type {
  EligibilitySummary,
  MajorQuotaBreakdown,
  QuotaMode,
  SchoolQuotaResult,
} from "@/lib/eligibility";

interface KpiAndChartSectionProps {
  school: SchoolConfigDto;
  quota: SchoolQuotaResult;
  cutoffScore: number | null;
  summary: EligibilitySummary;
  majorBreakdown: MajorQuotaBreakdown[];
  quotaMode: QuotaMode;
  students: DashboardStudentDto[];
}

interface ChartDataPoint {
  id: string;
  label: string;
  name: string;
  nisn: string;
  major: string;
  rank: number;
  averageScore: number;
  achievementPoints: number;
  trendSlope: number;
  status: "ELIGIBLE" | "NOT_ELIGIBLE";
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{
    payload?: ChartDataPoint;
  }>;
}

function DistributionTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  const isEligible = item.status === "ELIGIBLE";

  return (
    <div className="min-w-[230px] rounded-xl border border-slate-700/80 bg-slate-900/95 p-3.5 text-white shadow-premium backdrop-blur-sm">
      <div className="flex items-start justify-between gap-3 border-b border-slate-700/70 pb-2">
        <div>
          <p className="text-xs font-bold text-white">{item.name}</p>
          <p className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-400">
            NISN {item.nisn} • {item.major}
          </p>
        </div>
        <span
          className={`shrink-0 rounded-md px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
            isEligible
              ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/30"
              : "bg-slate-700 text-slate-300"
          }`}
        >
          #{item.rank}
        </span>
      </div>

      <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-slate-400">
            Total Rerata
          </p>
          <p className="font-mono text-sm font-bold tabular-nums text-white">
            {item.averageScore.toFixed(2)}
          </p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wider text-slate-400">
            Poin Prestasi
          </p>
          <p className="font-mono text-sm font-bold tabular-nums text-amber-300">
            {item.achievementPoints.toFixed(0)} pt
          </p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wider text-slate-400">
            Tren S5 − S1
          </p>
          <p
            className={`font-mono text-xs font-semibold tabular-nums ${
              item.trendSlope > 0
                ? "text-emerald-300"
                : item.trendSlope < 0
                ? "text-rose-300"
                : "text-slate-300"
            }`}
          >
            {item.trendSlope >= 0 ? "+" : ""}
            {item.trendSlope.toFixed(2)}
          </p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wider text-slate-400">
            Status
          </p>
          <p
            className={`text-xs font-bold ${
              isEligible ? "text-emerald-400" : "text-slate-300"
            }`}
          >
            {isEligible ? "ELIGIBLE" : "CADANGAN"}
          </p>
        </div>
      </div>
    </div>
  );
}

export default function KpiAndChartSection({
  school,
  quota,
  cutoffScore,
  summary,
  majorBreakdown,
  quotaMode,
  students,
}: KpiAndChartSectionProps) {
  const fillPercent =
    quota.quotaSeats > 0
      ? Math.min(100, Math.round((summary.eligibleCount / quota.quotaSeats) * 100))
      : 0;

  const chartData = useMemo<ChartDataPoint[]>(() => {
    return students
      .filter(
        (s): s is DashboardStudentDto & { rank: number } =>
          s.rank !== null &&
          (s.status === "ELIGIBLE" || s.status === "NOT_ELIGIBLE")
      )
      .sort((a, b) => a.rank - b.rank)
      .map((s) => ({
        id: s.id,
        label: `#${s.rank}`,
        name: s.name,
        nisn: s.nisn,
        major: s.major,
        rank: s.rank,
        averageScore: s.averageScore,
        achievementPoints: s.achievementPoints,
        trendSlope: s.trendSlope,
        status: s.status === "ELIGIBLE" ? "ELIGIBLE" : "NOT_ELIGIBLE",
      }));
  }, [students]);

  const yDomain = useMemo<[number, number]>(() => {
    if (chartData.length === 0) return [60, 100];
    const scores = chartData.map((d) => d.averageScore);
    const minScore = Math.min(...scores);
    const lower = Math.max(0, Math.floor((minScore - 4) / 5) * 5);
    return [lower, 100];
  }, [chartData]);

  return (
    <section className="space-y-5">
      {/* 4 Premium KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* KPI 1: Persentase Kuota Aktif */}
        <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft transition hover:shadow-premium">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-indigo-500 to-violet-500" />
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Persentase Kuota Aktif
              </p>
              <p className="mt-2 font-mono text-3xl font-extrabold tracking-tight tabular-nums text-slate-900">
                {quota.totalPercent}%
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
              <Percent className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-xs font-medium text-slate-500">
            Akreditasi{" "}
            <span className="font-bold text-slate-700">
              {school.accreditation}
            </span>{" "}
            ({quota.basePercent}%)
            {quota.bonusPercent > 0 ? (
              <span className="text-indigo-600 font-semibold">
                {" "}
                + e-Rapor {quota.bonusPercent}%
              </span>
            ) : (
              <span> • Tanpa bonus e-Rapor</span>
            )}
          </p>
        </div>

        {/* KPI 2: Kuota Kursi SNBP */}
        <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft transition hover:shadow-premium">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-sky-500 to-blue-600" />
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Kuota Kursi SNBP
              </p>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="font-mono text-3xl font-extrabold tracking-tight tabular-nums text-slate-900">
                  {quota.quotaSeats}
                </span>
                <span className="text-sm font-semibold text-slate-500">
                  Kursi
                </span>
              </div>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600 ring-1 ring-sky-100">
              <Users className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-xs font-medium text-slate-500">
            Dari{" "}
            <span className="font-mono font-bold tabular-nums text-slate-700">
              {school.totalGrade12}
            </span>{" "}
            siswa Kelas XII (pembulatan ke atas)
          </p>
        </div>

        {/* KPI 3: Terisi Eligible */}
        <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft transition hover:shadow-premium">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-500 to-teal-500" />
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Terisi Eligible
              </p>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="font-mono text-3xl font-extrabold tracking-tight tabular-nums text-emerald-700">
                  {summary.eligibleCount}
                </span>
                <span className="font-mono text-sm font-semibold tabular-nums text-slate-400">
                  / {quota.quotaSeats}
                </span>
              </div>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                style={{ width: `${fillPercent}%` }}
              />
            </div>
            <span className="shrink-0 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums text-emerald-700">
              Cutoff: {cutoffScore !== null ? cutoffScore.toFixed(2) : "—"}
            </span>
          </div>
        </div>

        {/* KPI 4: Perlu Verifikasi */}
        <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft transition hover:shadow-premium">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-amber-400 to-orange-500" />
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Perlu Verifikasi
              </p>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span
                  className={`font-mono text-3xl font-extrabold tracking-tight tabular-nums ${
                    summary.incompleteCount > 0
                      ? "text-amber-600"
                      : "text-slate-900"
                  }`}
                >
                  {summary.incompleteCount}
                </span>
                <span className="text-sm font-semibold text-slate-500">
                  Siswa
                </span>
              </div>
            </div>
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-xl ring-1 ${
                summary.incompleteCount > 0
                  ? "bg-amber-50 text-amber-600 ring-amber-200"
                  : "bg-slate-50 text-slate-400 ring-slate-200"
              }`}
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-xs font-medium text-slate-500">
            {summary.incompleteCount > 0
              ? "NISN / TKA / Rapor S1–S5 belum lengkap"
              : "Seluruh data kandidat telah terverifikasi"}
            {summary.declinedCount > 0 && (
              <span className="mt-0.5 block font-semibold text-rose-600">
                • {summary.declinedCount} siswa mengundurkan diri
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Rekap Kuota per Kelompok Peminatan */}
      {majorBreakdown.length > 0 && (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft">
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold tracking-tight text-slate-900">
                Rekap Kuota per Kelompok Peminatan
              </h3>
              <p className="text-xs text-slate-500">
                {quotaMode === "PER_MAJOR"
                  ? `Mode Per Peminatan Aktif: tiap kelompok dihitung ${quota.totalPercent}% lalu digabung menjadi Eligible Sekolah (${school.activeSemesters} Semester aktif).`
                  : `Mode Gabungan Sekolah Aktif: kuota dihitung secara menyeluruh (${school.activeSemesters} Semester aktif).`}
              </p>
            </div>
            <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
              {majorBreakdown.length} Kelompok
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {majorBreakdown.map((grp) => {
              const pct =
                grp.quotaSeats > 0
                  ? Math.min(
                      100,
                      Math.round((grp.eligibleCount / grp.quotaSeats) * 100)
                    )
                  : 0;
              return (
                <div
                  key={grp.major}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 transition hover:border-indigo-200 hover:bg-white"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-extrabold text-slate-900">
                      {grp.major}
                    </span>
                    <span className="shrink-0 rounded-md bg-white px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums text-slate-600 ring-1 ring-slate-200">
                      {grp.totalStudents} siswa
                    </span>
                  </div>

                  <div className="mt-2.5 flex items-baseline justify-between">
                    <div className="flex items-baseline gap-1">
                      <span className="font-mono text-xl font-extrabold tabular-nums text-emerald-700">
                        {grp.eligibleCount}
                      </span>
                      <span className="font-mono text-xs font-semibold tabular-nums text-slate-400">
                        / {grp.quotaSeats} kursi
                      </span>
                    </div>
                    <span className="rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums text-emerald-700">
                      Cutoff:{" "}
                      {grp.cutoffScore !== null
                        ? grp.cutoffScore.toFixed(2)
                        : "—"}
                    </span>
                  </div>

                  <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/70">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="mt-2 flex items-center justify-between text-[10px] font-medium text-slate-500">
                    <span>Valid: {grp.validCount}</span>
                    <div className="flex items-center gap-2">
                      {grp.declinedCount > 0 && (
                        <span className="font-semibold text-rose-600">
                          Tolak: {grp.declinedCount}
                        </span>
                      )}
                      {grp.incompleteCount > 0 && (
                        <span className="font-semibold text-amber-600">
                          Verif: {grp.incompleteCount}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Distribution BarChart */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft sm:p-6">
        <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
              <BarChart3 className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold tracking-tight text-slate-900 sm:text-base">
                Distribusi Rata-rata Nilai Rapor & Garis Cutoff Kuota
              </h3>
              <p className="text-xs text-slate-500">
                Pemeringkatan {chartData.length} kandidat valid berdasarkan
                rerata Semester 1–5
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
              Eligible ({summary.eligibleCount})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-slate-400" />
              Cadangan ({summary.notEligibleCount})
            </span>
            {cutoffScore !== null && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 font-mono text-[11px] font-bold tabular-nums text-rose-700">
                <span className="h-0.5 w-3 border-t-2 border-dashed border-rose-600" />
                Cutoff {cutoffScore.toFixed(2)}
              </span>
            )}
          </div>
        </div>

        {chartData.length === 0 ? (
          <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 text-center">
            <BarChart3 className="h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-slate-600">
              Belum ada kandidat valid untuk ditampilkan
            </p>
            <p className="mt-1 max-w-sm text-xs text-slate-400">
              Pastikan siswa memiliki NISN valid, nilai TKA, dan nilai rapor
              lengkap Semester 1–5.
            </p>
          </div>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 18, right: 20, left: 0, bottom: 8 }}
                barCategoryGap="22%"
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
                  width={42}
                />
                <Tooltip
                  content={<DistributionTooltip />}
                  cursor={{ fill: "rgba(99, 102, 241, 0.06)" }}
                />
                <Bar
                  dataKey="averageScore"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={42}
                >
                  {chartData.map((entry) => (
                    <Cell
                      key={entry.id}
                      fill={
                        entry.status === "ELIGIBLE" ? "#10b981" : "#94a3b8"
                      }
                    />
                  ))}
                </Bar>
                {cutoffScore !== null && (
                  <ReferenceLine
                    y={cutoffScore}
                    stroke="#e11d48"
                    strokeWidth={2}
                    strokeDasharray="6 4"
                    label={{
                      value: `Cutoff: ${cutoffScore.toFixed(2)}`,
                      position: "insideTopRight",
                      fill: "#be123c",
                      fontSize: 11,
                      fontWeight: 700,
                    }}
                  />
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </section>
  );
}
