"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  FileSpreadsheet,
  GraduationCap,
  Loader2,
  Printer,
  RefreshCw,
} from "lucide-react";
import type { DashboardPayload, DashboardStudentDto } from "@/lib/db-service";

function formatChoice(
  program: string | null | undefined,
  university: string | null | undefined
): string {
  if (!program && !university) return "—";
  if (program && university) return `${program} (${university})`;
  return program || university || "—";
}

function formatDecision(
  decision: DashboardStudentDto["eligibilityDecision"]
): string {
  if (decision === "ACCEPTED") return "Diterima";
  if (decision === "DECLINED") return "Menolak";
  return "Menunggu";
}

export default function LaporanEligiblePage() {
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedMajor, setSelectedMajor] = useState<string>("ALL");

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/eligibility", { cache: "no-store" });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(
          body.error ??
            "Silakan login sebagai Admin atau Panitia SNBP terlebih dahulu."
        );
      }
      const data = (await res.json()) as DashboardPayload;
      setDashboard(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat laporan eligible."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const eligibleStudents = useMemo(() => {
    if (!dashboard) return [];
    return dashboard.students
      .filter(
        (s) =>
          s.status === "ELIGIBLE" &&
          (selectedMajor === "ALL" || s.major === selectedMajor)
      )
      .sort((a, b) => {
        if (dashboard.school.quotaMode === "PER_MAJOR") {
          const majorCmp = a.major.localeCompare(b.major, "id", {
            numeric: true,
          });
          if (majorCmp !== 0) return majorCmp;
          return (a.groupRank ?? 9999) - (b.groupRank ?? 9999);
        }
        return (a.rank ?? 9999) - (b.rank ?? 9999);
      });
  }, [dashboard, selectedMajor]);

  const groupedByMajor = useMemo(() => {
    if (!dashboard) return [];
    const majors =
      selectedMajor === "ALL"
        ? dashboard.majorBreakdown
        : dashboard.majorBreakdown.filter((m) => m.major === selectedMajor);

    return majors.map((m) => ({
      meta: m,
      students: eligibleStudents.filter((s) => s.major === m.major),
    }));
  }, [dashboard, eligibleStudents, selectedMajor]);

  const showSem5 = dashboard?.school.activeSemesters === 5;
  const printDate = useMemo(
    () =>
      new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(new Date()),
    []
  );

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 print:bg-white">
      <style jsx global>{`
        @page {
          size: A4 landscape;
          margin: 12mm 10mm;
        }
        @media print {
          body {
            background: #ffffff !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          thead {
            display: table-header-group;
          }
          tr,
          .avoid-break {
            break-inside: avoid;
            page-break-inside: avoid;
          }
        }
      `}</style>

      {/* Floating Screen-Only Toolbar */}
      <div className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 px-4 py-3 shadow-sm backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <a
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Kembali ke Dashboard
            </a>
            <div className="hidden items-center gap-2 sm:flex">
              <GraduationCap className="h-4 w-4 text-indigo-600" />
              <span className="text-xs font-bold text-slate-800">
                Pratinjau Cetak Laporan PDF Siswa Eligible
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {dashboard && dashboard.majorBreakdown.length > 0 && (
              <select
                value={selectedMajor}
                onChange={(e) => setSelectedMajor(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 focus:border-indigo-500 focus:outline-none"
              >
                <option value="ALL">
                  Semua Peminatan ({dashboard.summary.eligibleCount} Eligible)
                </option>
                {dashboard.majorBreakdown.map((m) => (
                  <option key={m.major} value={m.major}>
                    {m.major} ({m.eligibleCount} Eligible)
                  </option>
                ))}
              </select>
            )}

            <a
              href="/api/export/pdss"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-700 transition hover:bg-emerald-100"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Unduh Excel PDSS (.xlsx)
            </a>

            <button
              type="button"
              onClick={() => window.print()}
              disabled={isLoading || !dashboard || eligibleStudents.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-50"
            >
              <Printer className="h-4 w-4" />
              Cetak / Simpan PDF
            </button>
          </div>
        </div>
      </div>

      {/* Main A4 Printable Sheet */}
      <div className="mx-auto my-6 max-w-[1160px] rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 print:my-0 print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-24 text-slate-500">
            <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
            <p className="mt-3 text-xs font-semibold">
              Menyiapkan dokumen laporan siswa eligible...
            </p>
          </div>
        ) : error || !dashboard ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <AlertTriangle className="h-8 w-8 text-rose-500" />
            <h2 className="mt-3 text-sm font-bold text-slate-900">
              Laporan Tidak Dapat Dimuat
            </h2>
            <p className="mt-1 max-w-md text-xs text-slate-500">
              {error ?? "Data tidak tersedia."}
            </p>
            <button
              type="button"
              onClick={() => void loadData()}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Coba Lagi
            </button>
          </div>
        ) : (
          <>
            {/* Official Header / Kop Laporan */}
            <header className="border-b-2 border-slate-900 pb-4">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-indigo-700">
                    Laporan Resmi Panitia SNPMB • Jalur SNBP / PDSS
                  </p>
                  <h1 className="mt-1 text-xl font-extrabold uppercase tracking-tight text-slate-900 sm:text-2xl">
                    Daftar Siswa Eligible SNPMB Tahun Ajaran{" "}
                    {dashboard.school.academicYear}
                  </h1>
                  <p className="mt-1 text-sm font-bold text-slate-700">
                    {dashboard.school.name} • NPSN {dashboard.school.npsn}
                  </p>
                </div>
                <div className="text-left text-[11px] text-slate-600 sm:text-right">
                  <p>
                    Akreditasi:{" "}
                    <strong className="text-slate-900">
                      {dashboard.school.accreditation} ({dashboard.quota.totalPercent}%
                      {dashboard.school.usesERapor ? " + e-Rapor" : ""})
                    </strong>
                  </p>
                  <p>
                    Mode Kuota:{" "}
                    <strong className="text-slate-900">
                      {dashboard.school.quotaMode === "PER_MAJOR"
                        ? "Per Kelompok Peminatan"
                        : "Keseluruhan Sekolah"}
                    </strong>{" "}
                    • Semester Aktif:{" "}
                    <strong className="text-slate-900">
                      S1–S{dashboard.school.activeSemesters}
                    </strong>
                  </p>
                  <p>Tanggal Cetak: {printDate}</p>
                </div>
              </div>
            </header>

            {/* Executive Summary Strip */}
            <section className="avoid-break mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Total Kelas XII
                </p>
                <p className="mt-0.5 font-mono text-lg font-extrabold text-slate-900">
                  {dashboard.summary.totalStudents}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                  Siswa Eligible
                </p>
                <p className="mt-0.5 font-mono text-lg font-extrabold text-emerald-800">
                  {dashboard.summary.eligibleCount}
                  <span className="ml-1 text-xs font-semibold text-emerald-600">
                    / {dashboard.quota.quotaSeats} kursi
                  </span>
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Cadangan
                </p>
                <p className="mt-0.5 font-mono text-lg font-extrabold text-slate-700">
                  {dashboard.summary.notEligibleCount}
                </p>
              </div>
              <div className="rounded-xl border border-rose-200 bg-rose-50/60 px-3.5 py-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-rose-700">
                  Mengundurkan Diri
                </p>
                <p className="mt-0.5 font-mono text-lg font-extrabold text-rose-700">
                  {dashboard.summary.declinedCount}
                </p>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50/60 px-3.5 py-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700">
                  Perlu Verifikasi
                </p>
                <p className="mt-0.5 font-mono text-lg font-extrabold text-amber-800">
                  {dashboard.summary.incompleteCount}
                </p>
              </div>
            </section>

            {/* Quota Summary Table per Peminatan */}
            {selectedMajor === "ALL" && dashboard.majorBreakdown.length > 0 && (
              <section className="avoid-break mt-4">
                <h2 className="mb-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-700">
                  Rekapitulasi Kuota Per Kelompok Peminatan
                </h2>
                <table className="w-full border-collapse text-[11px]">
                  <thead>
                    <tr className="bg-slate-900 text-white">
                      <th className="border border-slate-700 px-2.5 py-1.5 text-left">
                        Kelompok Peminatan
                      </th>
                      <th className="border border-slate-700 px-2.5 py-1.5 text-right">
                        Total Siswa
                      </th>
                      <th className="border border-slate-700 px-2.5 py-1.5 text-right">
                        Kuota ({dashboard.quota.totalPercent}%)
                      </th>
                      <th className="border border-slate-700 px-2.5 py-1.5 text-right">
                        Eligible Terisi
                      </th>
                      <th className="border border-slate-700 px-2.5 py-1.5 text-right">
                        Cadangan
                      </th>
                      <th className="border border-slate-700 px-2.5 py-1.5 text-right">
                        Perlu Verifikasi
                      </th>
                      <th className="border border-slate-700 px-2.5 py-1.5 text-right">
                        Nilai Cutoff
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {dashboard.majorBreakdown.map((m, idx) => (
                      <tr
                        key={m.major}
                        className={idx % 2 === 1 ? "bg-slate-50" : "bg-white"}
                      >
                        <td className="border border-slate-300 px-2.5 py-1 font-bold text-slate-900">
                          {m.major}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-1 text-right font-mono">
                          {m.totalStudents}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-1 text-right font-mono">
                          {m.quotaSeats}
                        </td>
                        <td className="border border-slate-300 bg-emerald-50/60 px-2.5 py-1 text-right font-mono font-bold text-emerald-800">
                          {m.eligibleCount}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-1 text-right font-mono">
                          {Math.max(0, m.validCount - m.eligibleCount)}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-1 text-right font-mono">
                          {m.incompleteCount}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-1 text-right font-mono font-semibold">
                          {m.cutoffScore !== null
                            ? m.cutoffScore.toFixed(2)
                            : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}

            {/* Eligible Tables Grouped by Peminatan */}
            <div className="mt-5 space-y-6">
              {groupedByMajor.map((group) => (
                <section key={group.meta.major}>
                  <div className="mb-1.5 flex items-center justify-between border-b border-indigo-200 pb-1">
                    <h2 className="text-xs font-extrabold uppercase tracking-wider text-indigo-900">
                      {group.meta.major} — Daftar Siswa Eligible (
                      {group.students.length} Siswa)
                    </h2>
                    <span className="font-mono text-[10px] font-semibold text-slate-500">
                      Cutoff:{" "}
                      {group.meta.cutoffScore !== null
                        ? group.meta.cutoffScore.toFixed(2)
                        : "—"}
                    </span>
                  </div>

                  <table className="w-full border-collapse text-[10.5px]">
                    <thead>
                      <tr className="bg-slate-800 text-white">
                        <th className="border border-slate-700 px-1.5 py-1.5 text-center">
                          No
                        </th>
                        <th className="border border-slate-700 px-1.5 py-1.5 text-center">
                          NISN
                        </th>
                        <th className="border border-slate-700 px-1.5 py-1.5 text-center">
                          NIS
                        </th>
                        <th className="border border-slate-700 px-2 py-1.5 text-left">
                          Nama Lengkap Siswa
                        </th>
                        <th className="border border-slate-700 px-1.5 py-1.5 text-center">
                          Kelas
                        </th>
                        <th className="border border-slate-700 px-2 py-1.5 text-left">
                          Nama Orang Tua
                        </th>
                        <th className="border border-slate-700 px-1.5 py-1.5 text-right">
                          S1
                        </th>
                        <th className="border border-slate-700 px-1.5 py-1.5 text-right">
                          S2
                        </th>
                        <th className="border border-slate-700 px-1.5 py-1.5 text-right">
                          S3
                        </th>
                        <th className="border border-slate-700 px-1.5 py-1.5 text-right">
                          S4
                        </th>
                        {showSem5 && (
                          <th className="border border-slate-700 px-1.5 py-1.5 text-right">
                            S5
                          </th>
                        )}
                        <th className="border border-slate-700 px-1.5 py-1.5 text-right">
                          Rata2
                        </th>
                        <th className="border border-slate-700 px-1.5 py-1.5 text-center">
                          Konfirmasi
                        </th>
                        <th className="border border-slate-700 px-2 py-1.5 text-left">
                          Pilihan 1 (Prodi — PTN)
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.students.map((s, idx) => (
                        <tr
                          key={s.id}
                          className={
                            idx % 2 === 1 ? "bg-slate-50/80" : "bg-white"
                          }
                        >
                          <td className="border border-slate-300 px-1.5 py-1 text-center font-mono">
                            {idx + 1}
                          </td>
                          <td className="border border-slate-300 px-1.5 py-1 text-center font-mono">
                            {s.nisn}
                          </td>
                          <td className="border border-slate-300 px-1.5 py-1 text-center font-mono">
                            {s.nis ?? "—"}
                          </td>
                          <td className="border border-slate-300 px-2 py-1 font-semibold text-slate-900">
                            {s.name}
                          </td>
                          <td className="border border-slate-300 px-1.5 py-1 text-center font-mono">
                            {s.className ?? "—"}
                          </td>
                          <td className="border border-slate-300 px-2 py-1 text-slate-700">
                            {s.parentName ?? "—"}
                          </td>
                          <td className="border border-slate-300 px-1.5 py-1 text-right font-mono">
                            {s.semesters[0] > 0
                              ? s.semesters[0].toFixed(2)
                              : "—"}
                          </td>
                          <td className="border border-slate-300 px-1.5 py-1 text-right font-mono">
                            {s.semesters[1] > 0
                              ? s.semesters[1].toFixed(2)
                              : "—"}
                          </td>
                          <td className="border border-slate-300 px-1.5 py-1 text-right font-mono">
                            {s.semesters[2] > 0
                              ? s.semesters[2].toFixed(2)
                              : "—"}
                          </td>
                          <td className="border border-slate-300 px-1.5 py-1 text-right font-mono">
                            {s.semesters[3] > 0
                              ? s.semesters[3].toFixed(2)
                              : "—"}
                          </td>
                          {showSem5 && (
                            <td className="border border-slate-300 px-1.5 py-1 text-right font-mono">
                              {s.semesters[4] > 0
                                ? s.semesters[4].toFixed(2)
                                : "—"}
                            </td>
                          )}
                          <td className="border border-slate-300 bg-emerald-50/40 px-1.5 py-1 text-right font-mono font-bold text-emerald-900">
                            {s.averageScore.toFixed(2)}
                          </td>
                          <td className="border border-slate-300 px-1.5 py-1 text-center text-[10px] font-semibold">
                            {formatDecision(s.eligibilityDecision)}
                          </td>
                          <td className="border border-slate-300 px-2 py-1 text-slate-700">
                            {formatChoice(
                              s.universityChoice1Program,
                              s.universityChoice1Name
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              ))}
            </div>

            {/* Official Signature Block */}
            <footer className="avoid-break mt-8 grid grid-cols-2 gap-8 pt-4 text-xs text-slate-800">
              <div className="pl-6">
                <p>Mengetahui,</p>
                <p className="font-bold">Kepala {dashboard.school.name}</p>
                <div className="h-16" />
                <p className="font-bold underline">
                  _______________________________
                </p>
                <p className="text-[11px] text-slate-500">
                  NIP. .......................................
                </p>
              </div>
              <div className="pl-12">
                <p>Prambon, {printDate}</p>
                <p className="font-bold">Ketua Panitia SNPMB / PDSS</p>
                <div className="h-16" />
                <p className="font-bold underline">
                  _______________________________
                </p>
                <p className="text-[11px] text-slate-500">
                  NIP. .......................................
                </p>
              </div>
            </footer>
          </>
        )}
      </div>
    </div>
  );
}
