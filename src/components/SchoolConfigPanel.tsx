"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Award,
  Building2,
  ChevronDown,
  ChevronUp,
  Loader2,
  RotateCcw,
  Save,
  Sparkles,
} from "lucide-react";
import type { SchoolConfigDto, UpdateSchoolInput } from "@/lib/db-service";
import {
  calculateSchoolQuota,
  type Accreditation,
  type QuotaMode,
} from "@/lib/eligibility";

interface SchoolConfigPanelProps {
  school: SchoolConfigDto;
  isSaving: boolean;
  onSave: (input: UpdateSchoolInput) => Promise<void>;
}

export default function SchoolConfigPanel({
  school,
  isSaving,
  onSave,
}: SchoolConfigPanelProps) {
  const [expanded, setExpanded] = useState(true);
  const [name, setName] = useState(school.name);
  const [npsn, setNpsn] = useState(school.npsn);
  const [academicYear, setAcademicYear] = useState(school.academicYear);
  const [totalGrade12, setTotalGrade12] = useState(String(school.totalGrade12));
  const [accreditation, setAccreditation] = useState<Accreditation>(
    school.accreditation
  );
  const [usesERapor, setUsesERapor] = useState(school.usesERapor);
  const [useAchievementTieBreaker, setUseAchievementTieBreaker] = useState(
    school.useAchievementTieBreaker
  );
  const [quotaMode, setQuotaMode] = useState<QuotaMode>(school.quotaMode);
  const [activeSemesters, setActiveSemesters] = useState<4 | 5>(
    school.activeSemesters
  );

  useEffect(() => {
    setName(school.name);
    setNpsn(school.npsn);
    setAcademicYear(school.academicYear);
    setTotalGrade12(String(school.totalGrade12));
    setAccreditation(school.accreditation);
    setUsesERapor(school.usesERapor);
    setUseAchievementTieBreaker(school.useAchievementTieBreaker);
    setQuotaMode(school.quotaMode);
    setActiveSemesters(school.activeSemesters);
  }, [school]);

  const parsedTotal = useMemo(() => {
    const n = parseInt(totalGrade12, 10);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }, [totalGrade12]);

  const previewQuota = useMemo(
    () =>
      calculateSchoolQuota({
        accreditation,
        usesERapor,
        totalStudents: parsedTotal,
      }),
    [accreditation, usesERapor, parsedTotal]
  );

  const isDirty =
    name.trim() !== school.name ||
    npsn.trim() !== school.npsn ||
    academicYear.trim() !== school.academicYear ||
    parsedTotal !== school.totalGrade12 ||
    accreditation !== school.accreditation ||
    usesERapor !== school.usesERapor ||
    useAchievementTieBreaker !== school.useAchievementTieBreaker ||
    quotaMode !== school.quotaMode ||
    activeSemesters !== school.activeSemesters;

  const isValid =
    name.trim().length >= 3 &&
    npsn.trim().length >= 6 &&
    academicYear.trim().length >= 4 &&
    parsedTotal >= 1;

  const handleReset = () => {
    setName(school.name);
    setNpsn(school.npsn);
    setAcademicYear(school.academicYear);
    setTotalGrade12(String(school.totalGrade12));
    setAccreditation(school.accreditation);
    setUsesERapor(school.usesERapor);
    setUseAchievementTieBreaker(school.useAchievementTieBreaker);
    setQuotaMode(school.quotaMode);
    setActiveSemesters(school.activeSemesters);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid || isSaving) return;
    await onSave({
      name: name.trim(),
      npsn: npsn.trim(),
      academicYear: academicYear.trim(),
      totalGrade12: parsedTotal,
      accreditation,
      usesERapor,
      useAchievementTieBreaker,
      quotaMode,
      activeSemesters,
    });
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-soft transition-all">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
            <Building2 className="h-4 w-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold tracking-tight text-slate-900 sm:text-base">
                Konfigurasi Sekolah & Aturan Kuota SNBP
              </h2>
              {isDirty && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                  Perubahan belum disimpan
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Atur akreditasi, e-Rapor PDSS, dan jumlah siswa kelas XII untuk
              menghitung kuota kursi eligible secara otomatis.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {!expanded && (
            <div className="hidden items-center gap-2 rounded-lg bg-slate-50 px-3 py-1.5 text-xs text-slate-600 ring-1 ring-slate-200/70 md:flex">
              <span className="font-semibold text-slate-800">
                Akreditasi {accreditation}
              </span>
              <span className="text-slate-300">•</span>
              <span className="font-mono tabular-nums font-semibold text-indigo-600">
                {previewQuota.totalPercent}% ({previewQuota.quotaSeats} kursi)
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
          >
            {expanded ? (
              <>
                Sembunyikan
                <ChevronUp className="h-3.5 w-3.5" />
              </>
            ) : (
              <>
                Ubah Pengaturan
                <ChevronDown className="h-3.5 w-3.5" />
              </>
            )}
          </button>
        </div>
      </div>

      {expanded && (
        <form onSubmit={handleSubmit} className="p-5 sm:p-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-12">
            {/* Nama Sekolah */}
            <div className="lg:col-span-4">
              <label
                htmlFor="school-name"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Nama Sekolah
              </label>
              <input
                id="school-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: SMA Negeri 1 Nusantara"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-medium text-slate-900 transition placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                required
              />
            </div>

            {/* NPSN */}
            <div className="lg:col-span-2">
              <label
                htmlFor="school-npsn"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                NPSN
              </label>
              <input
                id="school-npsn"
                type="text"
                value={npsn}
                onChange={(e) => setNpsn(e.target.value)}
                placeholder="20100101"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 font-mono text-sm font-medium tabular-nums text-slate-900 transition placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                required
              />
            </div>

            {/* Tahun Ajaran */}
            <div className="lg:col-span-2">
              <label
                htmlFor="school-year"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Tahun Ajaran
              </label>
              <input
                id="school-year"
                type="text"
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                placeholder="2025/2026"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 font-mono text-sm font-medium tabular-nums text-slate-900 transition placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                required
              />
            </div>

            {/* Total Siswa Kelas XII */}
            <div className="lg:col-span-2">
              <label
                htmlFor="school-total"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Siswa Kelas XII
              </label>
              <input
                id="school-total"
                type="number"
                min={1}
                max={10000}
                value={totalGrade12}
                onChange={(e) => setTotalGrade12(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 font-mono text-sm font-semibold tabular-nums text-slate-900 transition focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                required
              />
            </div>

            {/* Akreditasi */}
            <div className="lg:col-span-2">
              <label
                htmlFor="school-accreditation"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Akreditasi
              </label>
              <select
                id="school-accreditation"
                value={accreditation}
                onChange={(e) =>
                  setAccreditation(e.target.value as Accreditation)
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2.5 text-sm font-semibold text-slate-900 transition focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="A">A — 40%</option>
                <option value="B">B — 25%</option>
                <option value="C">C / Lainnya — 5%</option>
              </select>
            </div>
          </div>

          {/* Mode Kuota & Semester Aktif */}
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label
                htmlFor="school-quota-mode"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Mode Kuota Eligible
              </label>
              <select
                id="school-quota-mode"
                value={quotaMode}
                onChange={(e) => setQuotaMode(e.target.value as QuotaMode)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 transition focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="PER_MAJOR">
                  Per Kelompok Peminatan (40% tiap Peminatan → Gabung Sekolah)
                </option>
                <option value="SCHOOL_WIDE">Gabungan Seluruh Sekolah</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="school-active-semesters"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Semester Aktif Pemeringkatan
              </label>
              <select
                id="school-active-semesters"
                value={activeSemesters}
                onChange={(e) =>
                  setActiveSemesters(Number(e.target.value) === 4 ? 4 : 5)
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 transition focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value={5}>5 Semester (S1–S5 Resmi SNPMB)</option>
                <option value={4}>4 Semester (Simulasi S1–S4)</option>
              </select>
            </div>
          </div>

          {/* Toggle switches & action bar */}
          <div className="mt-5 flex flex-col justify-between gap-4 border-t border-slate-100 pt-4 lg:flex-row lg:items-center">
            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              {/* Toggle e-Rapor */}
              <button
                type="button"
                role="switch"
                aria-checked={usesERapor}
                onClick={() => setUsesERapor((v) => !v)}
                className={`group flex items-center gap-3 rounded-xl border px-3.5 py-2 text-left transition ${
                  usesERapor
                    ? "border-indigo-200 bg-indigo-50/60"
                    : "border-slate-200 bg-slate-50/50 hover:bg-slate-50"
                }`}
              >
                <span
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                    usesERapor ? "bg-indigo-600" : "bg-slate-300"
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                      usesERapor ? "translate-x-[18px]" : "translate-x-1"
                    }`}
                  />
                </span>
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                    e-Rapor PDSS (+5%)
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Bonus kuota pengisian PDSS via e-Rapor
                  </div>
                </div>
              </button>

              {/* Toggle Tie-Breaker Prestasi */}
              <button
                type="button"
                role="switch"
                aria-checked={useAchievementTieBreaker}
                onClick={() => setUseAchievementTieBreaker((v) => !v)}
                className={`group flex items-center gap-3 rounded-xl border px-3.5 py-2 text-left transition ${
                  useAchievementTieBreaker
                    ? "border-amber-200 bg-amber-50/60"
                    : "border-slate-200 bg-slate-50/50 hover:bg-slate-50"
                }`}
              >
                <span
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                    useAchievementTieBreaker ? "bg-amber-500" : "bg-slate-300"
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                      useAchievementTieBreaker
                        ? "translate-x-[18px]"
                        : "translate-x-1"
                    }`}
                  />
                </span>
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <Award className="h-3.5 w-3.5 text-amber-600" />
                    Tie-Breaker Prestasi (Top 3)
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Poin 3 prestasi terbaik saat nilai rapor sama
                  </div>
                </div>
              </button>
            </div>

            {/* Preview + Submit */}
            <div className="flex flex-wrap items-center justify-end gap-2.5">
              {isDirty && (
                <div className="mr-1 hidden items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 xl:flex">
                  Estimasi Kuota:
                  <span className="font-mono font-bold tabular-nums">
                    {previewQuota.totalPercent}% ({previewQuota.quotaSeats}{" "}
                    kursi)
                  </span>
                </div>
              )}

              {isDirty && (
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Batal
                </button>
              )}

              <button
                type="submit"
                disabled={!isDirty || !isValid || isSaving}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
              >
                {isSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Simpan & Hitung Ulang
              </button>
            </div>
          </div>
        </form>
      )}
    </section>
  );
}
