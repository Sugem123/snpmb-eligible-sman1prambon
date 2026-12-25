"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Award,
  BookOpen,
  Building2,
  ChevronDown,
  ChevronUp,
  Layers,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { SchoolConfigDto, UpdateSchoolInput } from "@/lib/db-service";
import {
  calculateSchoolQuota,
  type Accreditation,
  type QuotaMode,
} from "@/lib/eligibility";
import { DEFAULT_CLASS_TO_PEMINATAN, MAPEL_CODE_MAP } from "@/lib/excel";

export type ConfigTab = "school" | "mapel" | "peminatan";

interface SchoolConfigPanelProps {
  school: SchoolConfigDto;
  isSaving: boolean;
  onSave: (input: UpdateSchoolInput) => Promise<void>;
  activeSection?: ConfigTab;
  onSectionChange?: (tab: ConfigTab) => void;
  standalone?: boolean;
}

function stableStringifyMap(map: Record<string, string>): string {
  const sortedKeys = Object.keys(map).sort((a, b) => a.localeCompare(b));
  return JSON.stringify(
    sortedKeys.map((k) => [k.trim(), (map[k] ?? "").trim()])
  );
}

export default function SchoolConfigPanel({
  school,
  isSaving,
  onSave,
  activeSection,
  onSectionChange,
  standalone = false,
}: SchoolConfigPanelProps) {
  const [expanded, setExpanded] = useState(true);
  const [internalTab, setInternalTab] = useState<ConfigTab>(
    activeSection ?? "school"
  );
  const activeTab: ConfigTab = activeSection ?? internalTab;
  const setActiveTab = (tab: ConfigTab) => {
    setInternalTab(tab);
    onSectionChange?.(tab);
  };

  // Tab 1: School & Quota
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
  const [showEligibilityToStudents, setShowEligibilityToStudents] = useState(
    Boolean(school.showEligibilityToStudents)
  );

  // Tab 2: Pemetaan Mapel
  const [subjectMapping, setSubjectMapping] = useState<Record<string, string>>(
    () => ({ ...(school.subjectMapping ?? MAPEL_CODE_MAP) })
  );
  const [mapelSearch, setMapelSearch] = useState("");
  const [newMapelCode, setNewMapelCode] = useState("");
  const [newMapelName, setNewMapelName] = useState("");

  // Tab 3: Pemetaan Kelas Peminatan
  const [classMapping, setClassMapping] = useState<Record<string, string>>(
    () => ({ ...(school.classPeminatanMapping ?? DEFAULT_CLASS_TO_PEMINATAN) })
  );
  const [newClassName, setNewClassName] = useState("");
  const [newClassPeminatan, setNewClassPeminatan] = useState("Peminatan 1");
  const [applyClassToExisting, setApplyClassToExisting] = useState(true);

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
    setShowEligibilityToStudents(Boolean(school.showEligibilityToStudents));
    setSubjectMapping({ ...(school.subjectMapping ?? MAPEL_CODE_MAP) });
    setClassMapping({
      ...(school.classPeminatanMapping ?? DEFAULT_CLASS_TO_PEMINATAN),
    });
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

  const isSchoolDirty =
    name.trim() !== school.name ||
    npsn.trim() !== school.npsn ||
    academicYear.trim() !== school.academicYear ||
    parsedTotal !== school.totalGrade12 ||
    accreditation !== school.accreditation ||
    usesERapor !== school.usesERapor ||
    useAchievementTieBreaker !== school.useAchievementTieBreaker ||
    quotaMode !== school.quotaMode ||
    activeSemesters !== school.activeSemesters ||
    showEligibilityToStudents !== Boolean(school.showEligibilityToStudents);

  const isMapelDirty =
    stableStringifyMap(subjectMapping) !==
    stableStringifyMap(school.subjectMapping ?? MAPEL_CODE_MAP);

  const isClassDirty =
    stableStringifyMap(classMapping) !==
    stableStringifyMap(
      school.classPeminatanMapping ?? DEFAULT_CLASS_TO_PEMINATAN
    );

  const isAnyDirty = isSchoolDirty || isMapelDirty || isClassDirty;

  const isSchoolValid =
    name.trim().length >= 3 &&
    npsn.trim().length >= 6 &&
    academicYear.trim().length >= 4 &&
    parsedTotal >= 1;

  const filteredMapelEntries = useMemo(() => {
    const q = mapelSearch.trim().toLowerCase();
    const entries = Object.entries(subjectMapping).sort(([a], [b]) =>
      a.localeCompare(b)
    );
    if (!q) return entries;
    return entries.filter(
      ([code, label]) =>
        code.toLowerCase().includes(q) || label.toLowerCase().includes(q)
    );
  }, [subjectMapping, mapelSearch]);

  const sortedClassEntries = useMemo(() => {
    return Object.entries(classMapping).sort(([a], [b]) =>
      a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" })
    );
  }, [classMapping]);

  const peminatanSuggestions = useMemo(() => {
    const base = new Set([
      "Peminatan 1",
      "Peminatan 2",
      "Peminatan 3",
      "Peminatan 4",
      "MIPA",
      "IPS",
    ]);
    for (const v of Object.values(classMapping)) {
      if (v.trim()) base.add(v.trim());
    }
    return Array.from(base);
  }, [classMapping]);

  const handleResetSchool = () => {
    setName(school.name);
    setNpsn(school.npsn);
    setAcademicYear(school.academicYear);
    setTotalGrade12(String(school.totalGrade12));
    setAccreditation(school.accreditation);
    setUsesERapor(school.usesERapor);
    setUseAchievementTieBreaker(school.useAchievementTieBreaker);
    setQuotaMode(school.quotaMode);
    setActiveSemesters(school.activeSemesters);
    setShowEligibilityToStudents(Boolean(school.showEligibilityToStudents));
  };

  const handleSubmitSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSchoolValid || isSaving) return;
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
      showEligibilityToStudents,
    });
  };

  const handleAddMapel = () => {
    const code = newMapelCode.trim().toUpperCase().replace(/\s+/g, " ");
    const fullName = newMapelName.trim();
    if (!code || !fullName) return;
    setSubjectMapping((prev) => ({ ...prev, [code]: fullName }));
    setNewMapelCode("");
    setNewMapelName("");
  };

  const handleDeleteMapel = (code: string) => {
    setSubjectMapping((prev) => {
      const next = { ...prev };
      delete next[code];
      return next;
    });
  };

  const handleSaveMapel = async () => {
    if (isSaving || Object.keys(subjectMapping).length === 0) return;
    await onSave({ subjectMapping });
  };

  const handleAddClass = () => {
    const cls = newClassName.trim().toUpperCase().replace(/\s+/g, " ");
    const pem = newClassPeminatan.trim();
    if (!cls || !pem) return;
    setClassMapping((prev) => ({ ...prev, [cls]: pem }));
    setNewClassName("");
  };

  const handleDeleteClass = (cls: string) => {
    setClassMapping((prev) => {
      const next = { ...prev };
      delete next[cls];
      return next;
    });
  };

  const handleSaveClassMapping = async () => {
    if (isSaving || Object.keys(classMapping).length === 0) return;
    await onSave({
      classPeminatanMapping: classMapping,
      applyClassMappingToExisting: applyClassToExisting,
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
                Konfigurasi Sekolah, Pemetaan Mapel & Kelas Peminatan
              </h2>
              {isAnyDirty && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                  Perubahan belum disimpan
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Atur akreditasi, kuota SNBP, pemetaan kode mapel Excel (BIN =
              Bahasa Indonesia), dan pemetaan kelas peminatan.
            </p>
          </div>
        </div>

        {!standalone && (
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
        )}
      </div>

      {(standalone || expanded) && (
        <div>
          {/* Sub-navigation Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 bg-slate-50/70 px-5 py-2.5 sm:px-6">
            <button
              type="button"
              onClick={() => setActiveTab("school")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === "school"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-white hover:text-slate-900"
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              Sekolah & Kuota
              {isSchoolDirty && (
                <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("mapel")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === "mapel"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-white hover:text-slate-900"
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              Pemetaan Mapel
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  activeTab === "mapel"
                    ? "bg-white/20 text-white"
                    : "bg-slate-200 text-slate-700"
                }`}
              >
                {Object.keys(subjectMapping).length}
              </span>
              {isMapelDirty && (
                <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("peminatan")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === "peminatan"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-white hover:text-slate-900"
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              Pemetaan Kelas Peminatan
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  activeTab === "peminatan"
                    ? "bg-white/20 text-white"
                    : "bg-slate-200 text-slate-700"
                }`}
              >
                {Object.keys(classMapping).length}
              </span>
              {isClassDirty && (
                <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
              )}
            </button>
          </div>

          {/* TAB 1: SEKOLAH & KUOTA */}
          {activeTab === "school" && (
            <form onSubmit={handleSubmitSchool} className="p-5 sm:p-6">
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
                      Per Kelompok Peminatan (40% tiap Peminatan → Gabung
                      Sekolah)
                    </option>
                    <option value="SCHOOL_WIDE">
                      Gabungan Seluruh Sekolah
                    </option>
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
                  {/* Toggle Publikasi Status Eligible ke Siswa */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={showEligibilityToStudents}
                    onClick={() => setShowEligibilityToStudents((v) => !v)}
                    className={`group flex items-center gap-3 rounded-xl border px-3.5 py-2 text-left transition ${
                      showEligibilityToStudents
                        ? "border-emerald-200 bg-emerald-50/70"
                        : "border-slate-200 bg-slate-50/50 hover:bg-slate-50"
                    }`}
                  >
                    <span
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                        showEligibilityToStudents
                          ? "bg-emerald-600"
                          : "bg-slate-300"
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                          showEligibilityToStudents
                            ? "translate-x-[18px]"
                            : "translate-x-1"
                        }`}
                      />
                    </span>
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                        Publikasikan Status Eligible ke Siswa
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {showEligibilityToStudents
                          ? "Aktif — Siswa dapat melihat status Eligible, Peringkat & Pilihan Jurusan"
                          : "Nonaktif — Tahap Verifikasi Nilai (Eligible & Pilihan Jurusan disembunyikan)"}
                      </div>
                    </div>
                  </button>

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
                        useAchievementTieBreaker
                          ? "bg-amber-500"
                          : "bg-slate-300"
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
                  {isSchoolDirty && (
                    <div className="mr-1 hidden items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 xl:flex">
                      Estimasi Kuota:
                      <span className="font-mono font-bold tabular-nums">
                        {previewQuota.totalPercent}% ({previewQuota.quotaSeats}{" "}
                        kursi)
                      </span>
                    </div>
                  )}

                  {isSchoolDirty && (
                    <button
                      type="button"
                      onClick={handleResetSchool}
                      disabled={isSaving}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Batal
                    </button>
                  )}

                  <button
                    type="submit"
                    disabled={!isSchoolDirty || !isSchoolValid || isSaving}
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

          {/* TAB 2: PEMETAAN MAPEL */}
          {activeTab === "mapel" && (
            <div className="p-5 sm:p-6">
              <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Pengaturan Pemetaan Kode Mata Pelajaran
                  </h3>
                  <p className="text-xs text-slate-500">
                    Digunakan saat Import Excel Leger e-Rapor untuk mengubah
                    kode singkatan (misal{" "}
                    <span className="font-mono font-semibold text-slate-700">
                      BIN
                    </span>
                    ) menjadi nama lengkap (
                    <span className="font-semibold text-slate-700">
                      Bahasa Indonesia
                    </span>
                    ).
                  </p>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={mapelSearch}
                    onChange={(e) => setMapelSearch(e.target.value)}
                    placeholder="Cari kode / nama mapel..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-8 pr-3 text-xs font-medium text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              {/* Add new mapel row */}
              <div className="mb-4 grid grid-cols-1 gap-2 rounded-xl border border-indigo-100 bg-indigo-50/40 p-3 sm:grid-cols-12">
                <div className="sm:col-span-3">
                  <input
                    type="text"
                    value={newMapelCode}
                    onChange={(e) =>
                      setNewMapelCode(e.target.value.toUpperCase())
                    }
                    placeholder="Kode (misal: BIN)"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs font-semibold uppercase text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div className="sm:col-span-7">
                  <input
                    type="text"
                    value={newMapelName}
                    onChange={(e) => setNewMapelName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddMapel();
                      }
                    }}
                    placeholder="Nama Lengkap Mapel (misal: Bahasa Indonesia)"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="button"
                    onClick={handleAddMapel}
                    disabled={!newMapelCode.trim() || !newMapelName.trim()}
                    className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Tambah
                  </button>
                </div>
              </div>

              {/* Editable mapel table */}
              <div className="max-h-80 overflow-y-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="w-36 px-3.5 py-2.5">Kode</th>
                      <th className="px-3.5 py-2.5">Nama Lengkap Mapel</th>
                      <th className="w-16 px-3 py-2.5 text-center">Hapus</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {filteredMapelEntries.length === 0 ? (
                      <tr>
                        <td
                          colSpan={3}
                          className="px-4 py-6 text-center text-xs text-slate-400"
                        >
                          Tidak ada mapel yang cocok dengan pencarian.
                        </td>
                      </tr>
                    ) : (
                      filteredMapelEntries.map(([code, fullName]) => (
                        <tr key={code} className="hover:bg-slate-50/70">
                          <td className="px-3.5 py-2 font-mono font-bold text-indigo-700">
                            {code}
                          </td>
                          <td className="px-3.5 py-1.5">
                            <input
                              type="text"
                              value={fullName}
                              onChange={(e) =>
                                setSubjectMapping((prev) => ({
                                  ...prev,
                                  [code]: e.target.value,
                                }))
                              }
                              className="w-full rounded-lg border border-transparent bg-transparent px-2 py-1 text-xs font-medium text-slate-800 transition hover:border-slate-200 focus:border-indigo-400 focus:bg-white focus:outline-none"
                            />
                          </td>
                          <td className="px-3 py-1.5 text-center">
                            <button
                              type="button"
                              onClick={() => handleDeleteMapel(code)}
                              title={`Hapus pemetaan ${code}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Footer actions */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setSubjectMapping({ ...MAPEL_CODE_MAP })}
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset ke Default ({Object.keys(MAPEL_CODE_MAP).length} Mapel)
                </button>

                <div className="flex items-center gap-2">
                  {isMapelDirty && (
                    <button
                      type="button"
                      onClick={() =>
                        setSubjectMapping({
                          ...(school.subjectMapping ?? MAPEL_CODE_MAP),
                        })
                      }
                      disabled={isSaving}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                    >
                      Batal
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleSaveMapel()}
                    disabled={!isMapelDirty || isSaving}
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
                  >
                    {isSaving ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4" />
                    )}
                    Simpan Pemetaan Mapel
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: PEMETAAN KELAS PEMINATAN */}
          {activeTab === "peminatan" && (
            <div className="p-5 sm:p-6">
              <div className="mb-4">
                <h3 className="text-sm font-bold text-slate-900">
                  Pengaturan Pemetaan Kelas ke Kelompok Peminatan
                </h3>
                <p className="text-xs text-slate-500">
                  Menentukan kelompok peminatan otomatis berdasarkan nama kelas
                  saat Import Excel Data Siswa maupun Leger e-Rapor (misal{" "}
                  <span className="font-mono font-semibold text-slate-700">
                    XII 1
                  </span>{" "}
                  →{" "}
                  <span className="font-semibold text-slate-700">
                    Peminatan 1
                  </span>
                  ).
                </p>
              </div>

              <datalist id="peminatan-group-options">
                {peminatanSuggestions.map((opt) => (
                  <option key={opt} value={opt} />
                ))}
              </datalist>

              {/* Add new class mapping row */}
              <div className="mb-4 grid grid-cols-1 gap-2 rounded-xl border border-indigo-100 bg-indigo-50/40 p-3 sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <input
                    type="text"
                    value={newClassName}
                    onChange={(e) =>
                      setNewClassName(e.target.value.toUpperCase())
                    }
                    placeholder="Nama Kelas (misal: XII 11)"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs font-semibold uppercase text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div className="sm:col-span-6">
                  <input
                    type="text"
                    list="peminatan-group-options"
                    value={newClassPeminatan}
                    onChange={(e) => setNewClassPeminatan(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddClass();
                      }
                    }}
                    placeholder="Kelompok Peminatan (misal: Peminatan 1)"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="button"
                    onClick={handleAddClass}
                    disabled={!newClassName.trim() || !newClassPeminatan.trim()}
                    className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Tambah
                  </button>
                </div>
              </div>

              {/* Editable class mapping table */}
              <div className="max-h-80 overflow-y-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="w-40 px-3.5 py-2.5">Nama Kelas</th>
                      <th className="px-3.5 py-2.5">Kelompok Peminatan</th>
                      <th className="w-16 px-3 py-2.5 text-center">Hapus</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {sortedClassEntries.length === 0 ? (
                      <tr>
                        <td
                          colSpan={3}
                          className="px-4 py-6 text-center text-xs text-slate-400"
                        >
                          Belum ada pemetaan kelas peminatan.
                        </td>
                      </tr>
                    ) : (
                      sortedClassEntries.map(([cls, peminatan]) => (
                        <tr key={cls} className="hover:bg-slate-50/70">
                          <td className="px-3.5 py-2 font-mono font-bold text-slate-800">
                            {cls}
                          </td>
                          <td className="px-3.5 py-1.5">
                            <input
                              type="text"
                              list="peminatan-group-options"
                              value={peminatan}
                              onChange={(e) =>
                                setClassMapping((prev) => ({
                                  ...prev,
                                  [cls]: e.target.value,
                                }))
                              }
                              className="w-full rounded-lg border border-transparent bg-transparent px-2 py-1 text-xs font-semibold text-indigo-700 transition hover:border-slate-200 focus:border-indigo-400 focus:bg-white focus:outline-none"
                            />
                          </td>
                          <td className="px-3 py-1.5 text-center">
                            <button
                              type="button"
                              onClick={() => handleDeleteClass(cls)}
                              title={`Hapus pemetaan kelas ${cls}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Apply to existing students checkbox */}
              <label className="mt-3.5 flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={applyClassToExisting}
                  onChange={(e) => setApplyClassToExisting(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>
                  <strong className="font-semibold text-slate-900">
                    Terapkan ke siswa yang sudah terdaftar
                  </strong>{" "}
                  — perbarui kelompok peminatan siswa berdasarkan kelasnya dan
                  hitung ulang kuota eligible secara otomatis.
                </span>
              </label>

              {/* Footer actions */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() =>
                    setClassMapping({ ...DEFAULT_CLASS_TO_PEMINATAN })
                  }
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset ke Default (XII 1 – XII 10)
                </button>

                <div className="flex items-center gap-2">
                  {isClassDirty && (
                    <button
                      type="button"
                      onClick={() =>
                        setClassMapping({
                          ...(school.classPeminatanMapping ??
                            DEFAULT_CLASS_TO_PEMINATAN),
                        })
                      }
                      disabled={isSaving}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                    >
                      Batal
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleSaveClassMapping()}
                    disabled={!isClassDirty || isSaving}
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
                  >
                    {isSaving ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4" />
                    )}
                    Simpan Pemetaan Kelas
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
