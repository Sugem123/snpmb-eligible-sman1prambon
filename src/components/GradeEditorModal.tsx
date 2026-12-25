"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Award,
  BookOpen,
  CheckCircle2,
  Loader2,
  Plus,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type {
  DashboardStudentDto,
  SchoolConfigDto,
  UpdateGradesInput,
} from "@/lib/db-service";
import {
  aggregateSubjectGrades,
  calculateTopAchievementPoints,
  evaluateEligibility,
  isValidNisnFormat,
  type AchievementInput,
  type StudentRecord,
  type SubjectGradeInput,
} from "@/lib/eligibility";
import { sortSubjectGradesByErapor } from "@/lib/subject-order";

type EditorTab = 1 | 2 | 3 | 4 | 5 | "admin";

interface EditableGrade extends SubjectGradeInput {
  _key: string;
}

interface EditableAchievement extends AchievementInput {
  _key: string;
}

interface GradeEditorModalProps {
  student: DashboardStudentDto;
  allStudents: DashboardStudentDto[];
  school: SchoolConfigDto;
  isSaving: boolean;
  onClose: () => void;
  onSave: (studentId: string, payload: UpdateGradesInput) => Promise<void>;
}

const COMMON_SUBJECTS = [
  "Matematika",
  "Matematika Tingkat Lanjut",
  "Bahasa Indonesia",
  "Bahasa Inggris",
  "Fisika",
  "Kimia",
  "Biologi",
  "Ekonomi",
  "Geografi",
  "Sosiologi",
  "Sejarah",
  "Informatika",
  "Prakarya dan Kewirausahaan",
  "Pendidikan Pancasila",
  "Pendidikan Agama",
];

const ACHIEVEMENT_LEVELS = [
  { value: "Kabupaten", defaultPoints: 10 },
  { value: "Provinsi", defaultPoints: 20 },
  { value: "Nasional", defaultPoints: 35 },
  { value: "Internasional", defaultPoints: 50 },
] as const;

export default function GradeEditorModal({
  student,
  allStudents,
  school,
  isSaving,
  onClose,
  onSave,
}: GradeEditorModalProps) {
  const [activeTab, setActiveTab] = useState<EditorTab>(1);

  const [grades, setGrades] = useState<EditableGrade[]>(() =>
    sortSubjectGradesByErapor(student.subjectGrades).map((g, idx) => ({
      ...g,
      _key: g.id ?? `g_${idx}_${g.semester}_${g.subjectName}`,
    }))
  );

  const [achievements, setAchievements] = useState<EditableAchievement[]>(() =>
    student.achievements.map((a, idx) => ({
      ...a,
      _key: a.id ?? `a_${idx}_${a.title}`,
    }))
  );

  const [hasValidNisn, setHasValidNisn] = useState(student.hasValidNisn);
  const [hasTkaScore, setHasTkaScore] = useState(student.hasTkaScore);

  // Inline add subject state
  const [newSubjectName, setNewSubjectName] = useState("");
  const [newSubjectScore, setNewSubjectScore] = useState("");
  const [subjectError, setSubjectError] = useState<string | null>(null);

  // Inline add achievement state
  const [newAchTitle, setNewAchTitle] = useState("");
  const [newAchLevel, setNewAchLevel] = useState<string>("Provinsi");
  const [newAchPoints, setNewAchPoints] = useState("20");

  // Live aggregation & client-side ranking preview
  const liveAgg = useMemo(() => aggregateSubjectGrades(grades), [grades]);
  const liveAchPts = useMemo(
    () => calculateTopAchievementPoints(achievements),
    [achievements]
  );

  const liveEvaluation = useMemo(() => {
    const records: StudentRecord[] = allStudents.map((s) => {
      if (s.id === student.id) {
        return {
          id: s.id,
          nisn: s.nisn,
          name: s.name,
          major: s.major,
          hasValidNisn,
          hasTkaScore,
          semesters: liveAgg.semesters,
          achievementPoints: liveAchPts,
          eligibilityDecision: s.eligibilityDecision,
        };
      }
      return {
        id: s.id,
        nisn: s.nisn,
        name: s.name,
        major: s.major,
        hasValidNisn: s.hasValidNisn,
        hasTkaScore: s.hasTkaScore,
        semesters: s.semesters,
        achievementPoints: s.achievementPoints,
        eligibilityDecision: s.eligibilityDecision,
      };
    });

    const result = evaluateEligibility(
      records,
      {
        accreditation: school.accreditation,
        usesERapor: school.usesERapor,
        totalStudents: school.totalGrade12,
        quotaMode: school.quotaMode,
        activeSemesters: school.activeSemesters,
      },
      school.useAchievementTieBreaker
    );

    return result.ranked.find((r) => r.id === student.id) ?? null;
  }, [
    allStudents,
    student.id,
    hasValidNisn,
    hasTkaScore,
    liveAgg.semesters,
    liveAchPts,
    school,
  ]);

  const currentSemesterGrades = useMemo(() => {
    if (activeTab === "admin") return [];
    return grades.filter((g) => g.semester === activeTab);
  }, [grades, activeTab]);

  // Identify top 3 achievement keys that count toward points
  const top3AchievementKeys = useMemo(() => {
    const sorted = [...achievements]
      .filter((a) => Number.isFinite(a.points) && a.points > 0)
      .sort((a, b) => b.points - a.points)
      .slice(0, 3);
    return new Set(sorted.map((a) => a._key));
  }, [achievements]);

  const nisnFormatOk = isValidNisnFormat(student.nisn);

  const handleScoreChange = (key: string, raw: string) => {
    const num = raw === "" ? 0 : Number(raw);
    if (!Number.isFinite(num)) return;
    const clamped = Math.max(0, Math.min(100, num));
    setGrades((prev) =>
      prev.map((g) => (g._key === key ? { ...g, score: clamped } : g))
    );
  };

  const handleRemoveGrade = (key: string) => {
    setGrades((prev) => prev.filter((g) => g._key !== key));
  };

  const handleAddSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeTab === "admin") return;

    const cleanName = newSubjectName.trim();
    const parsedScore = Number(newSubjectScore);

    if (!cleanName) {
      setSubjectError("Nama mata pelajaran wajib diisi.");
      return;
    }
    if (!Number.isFinite(parsedScore) || parsedScore < 0 || parsedScore > 100) {
      setSubjectError("Nilai harus berada di rentang 0 sampai 100.");
      return;
    }

    const duplicate = grades.some(
      (g) =>
        g.semester === activeTab &&
        g.subjectName.toLowerCase() === cleanName.toLowerCase()
    );
    if (duplicate) {
      setSubjectError(
        `Mata pelajaran "${cleanName}" sudah ada di Semester ${activeTab}.`
      );
      return;
    }

    setGrades((prev) => [
      ...prev,
      {
        _key: `new_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        semester: activeTab,
        subjectName: cleanName,
        score: parsedScore,
      },
    ]);
    setNewSubjectName("");
    setNewSubjectScore("");
    setSubjectError(null);
  };

  const handleAddAchievement = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = newAchTitle.trim();
    const parsedPts = Number(newAchPoints);
    if (!cleanTitle || !Number.isFinite(parsedPts) || parsedPts < 0) return;

    setAchievements((prev) => [
      ...prev,
      {
        _key: `ach_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: cleanTitle,
        level: newAchLevel,
        points: parsedPts,
      },
    ]);
    setNewAchTitle("");
  };

  const handleRemoveAchievement = (key: string) => {
    setAchievements((prev) => prev.filter((a) => a._key !== key));
  };

  const handleSubmit = async () => {
    if (isSaving) return;
    await onSave(student.id, {
      subjectGrades: grades.map(({ semester, subjectName, score }) => ({
        semester,
        subjectName: subjectName.trim(),
        score,
      })),
      achievements: achievements.map(({ title, level, points }) => ({
        title: title.trim(),
        level: level.trim(),
        points,
      })),
      hasValidNisn,
      hasTkaScore,
    });
  };

  const activeSemAvg =
    activeTab !== "admin" ? liveAgg.semesters[activeTab - 1] : null;

  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-sm sm:p-5"
      onClick={onClose}
    >
      <div
        className="animate-modal-in flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-premium"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 bg-slate-900 px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-300 ring-1 ring-indigo-400/30">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold tracking-tight">
                Editor Nilai Rapor per Mata Pelajaran
              </h3>
              <p className="mt-0.5 text-xs text-slate-300">
                <span className="font-semibold text-white">{student.name}</span>{" "}
                • NISN{" "}
                <span className="font-mono tabular-nums text-indigo-200">
                  {student.nisn}
                </span>{" "}
                • {student.major}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Real-time Live Preview Bar */}
        <div className="grid grid-cols-2 gap-3 border-b border-slate-200/80 bg-gradient-to-r from-indigo-50/70 via-white to-emerald-50/50 px-6 py-3.5 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200/80 bg-white px-3.5 py-2 shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {activeTab !== "admin"
                ? `Rerata Semester ${activeTab}`
                : "Kelengkapan Rapor"}
            </p>
            <p className="mt-0.5 font-mono text-lg font-extrabold tabular-nums text-indigo-700">
              {activeTab !== "admin"
                ? activeSemAvg && activeSemAvg > 0
                  ? activeSemAvg.toFixed(2)
                  : "—"
                : `${
                    liveAgg.subjectCountBySemester.filter((c) => c > 0).length
                  }/5 Sem`}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-white px-3.5 py-2 shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Live Total Rerata
            </p>
            <p className="mt-0.5 font-mono text-lg font-extrabold tabular-nums text-slate-900">
              {liveAgg.overallAvg > 0 ? liveAgg.overallAvg.toFixed(2) : "—"}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-white px-3.5 py-2 shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Poin Prestasi (Top 3)
            </p>
            <p className="mt-0.5 font-mono text-lg font-extrabold tabular-nums text-amber-600">
              {liveAchPts.toFixed(0)} pt
            </p>
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-white px-3.5 py-2 shadow-sm">
            <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <Sparkles className="h-3 w-3 text-indigo-500" />
              Estimasi Status
            </p>
            <div className="mt-1">
              {liveEvaluation ? (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    liveEvaluation.status === "ELIGIBLE"
                      ? "bg-emerald-100 text-emerald-800"
                      : liveEvaluation.status === "NOT_ELIGIBLE"
                      ? "bg-slate-200 text-slate-700"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {liveEvaluation.rank !== null
                    ? `#${liveEvaluation.rank} • `
                    : ""}
                  {liveEvaluation.status === "ELIGIBLE"
                    ? "ELIGIBLE"
                    : liveEvaluation.status === "NOT_ELIGIBLE"
                    ? "CADANGAN"
                    : "VERIFIKASI"}
                </span>
              ) : (
                <span className="text-xs text-slate-400">—</span>
              )}
            </div>
          </div>
        </div>

        {/* Tabs Navigation */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-200 bg-slate-50/70 px-6 py-2.5">
          {([1, 2, 3, 4, 5] as const).map((sem) => {
            const count = liveAgg.subjectCountBySemester[sem - 1];
            const isActive = activeTab === sem;
            return (
              <button
                key={sem}
                type="button"
                onClick={() => {
                  setActiveTab(sem);
                  setSubjectError(null);
                }}
                className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  isActive
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                }`}
              >
                <span>Semester {sem}</span>
                <span
                  className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                    isActive
                      ? "bg-white/20 text-white"
                      : count > 0
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-amber-50 text-amber-700"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              setActiveTab("admin");
              setSubjectError(null);
            }}
            className={`ml-auto inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              activeTab === "admin"
                ? "bg-slate-900 text-white shadow-sm"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Prestasi & Syarat Admin</span>
            <span
              className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                activeTab === "admin"
                  ? "bg-white/20 text-white"
                  : "bg-amber-50 text-amber-700"
              }`}
            >
              {achievements.length}
            </span>
          </button>
        </div>

        {/* Main Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {activeTab !== "admin" ? (
            <div className="space-y-4">
              {/* Inline Add Subject Form */}
              <form
                onSubmit={handleAddSubject}
                className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-4"
              >
                <p className="mb-2.5 text-xs font-bold text-indigo-900">
                  Tambah Mata Pelajaran — Semester {activeTab}
                </p>
                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <div className="flex-1">
                    <input
                      type="text"
                      list="snpmb-common-subjects"
                      value={newSubjectName}
                      onChange={(e) => {
                        setNewSubjectName(e.target.value);
                        setSubjectError(null);
                      }}
                      placeholder="Nama mata pelajaran (mis. Matematika, Fisika, Bahasa Inggris)"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                    <datalist id="snpmb-common-subjects">
                      {COMMON_SUBJECTS.map((subj) => (
                        <option key={subj} value={subj} />
                      ))}
                    </datalist>
                  </div>
                  <div className="w-full sm:w-32">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.01"
                      value={newSubjectScore}
                      onChange={(e) => {
                        setNewSubjectScore(e.target.value);
                        setSubjectError(null);
                      }}
                      placeholder="Nilai (0-100)"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 font-mono text-sm font-semibold tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
                  >
                    <Plus className="h-4 w-4" />
                    Tambah
                  </button>
                </div>
                {subjectError && (
                  <p className="mt-2 text-xs font-medium text-rose-600">
                    {subjectError}
                  </p>
                )}
              </form>

              {/* Subject List */}
              {currentSemesterGrades.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-amber-300 bg-amber-50/40 py-10 text-center">
                  <AlertTriangle className="h-7 w-7 text-amber-500" />
                  <p className="mt-2 text-sm font-bold text-amber-900">
                    Belum ada nilai mata pelajaran di Semester {activeTab}
                  </p>
                  <p className="mt-1 text-xs text-amber-700">
                    Tambahkan minimal 1 mata pelajaran agar semester ini
                    terhitung dalam pemeringkatan SNBP.
                  </p>
                </div>
              ) : (
                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="px-4 py-2.5">Mata Pelajaran</th>
                        <th className="w-40 px-4 py-2.5 text-right">
                          Nilai (0–100)
                        </th>
                        <th className="w-16 px-4 py-2.5 text-center">Hapus</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {currentSemesterGrades.map((grade) => (
                        <tr
                          key={grade._key}
                          className="transition hover:bg-slate-50/70"
                        >
                          <td className="px-4 py-2.5 font-medium text-slate-800">
                            {grade.subjectName}
                          </td>
                          <td className="px-4 py-2 text-right">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              step="0.01"
                              value={grade.score}
                              onChange={(e) =>
                                handleScoreChange(grade._key, e.target.value)
                              }
                              className="w-28 rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-1.5 text-right font-mono text-sm font-bold tabular-nums text-slate-900 transition focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                            />
                          </td>
                          <td className="px-4 py-2 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveGrade(grade._key)}
                              title="Hapus mata pelajaran"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {/* Syarat Administrasi */}
              <div>
                <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-600">
                  Verifikasi Syarat Administrasi SNPMB
                </h4>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={hasValidNisn}
                    onClick={() => setHasValidNisn((v) => !v)}
                    className={`flex items-center justify-between rounded-xl border p-4 text-left transition ${
                      hasValidNisn && nisnFormatOk
                        ? "border-emerald-200 bg-emerald-50/50"
                        : "border-rose-200 bg-rose-50/40"
                    }`}
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        NISN Terverifikasi Dapodik/PDSS
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        Format NISN{" "}
                        <span className="font-mono font-semibold">
                          {student.nisn}
                        </span>{" "}
                        ({nisnFormatOk ? "8–10 digit valid" : "format invalid"})
                      </p>
                    </div>
                    <span
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                        hasValidNisn ? "bg-emerald-600" : "bg-slate-300"
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                          hasValidNisn ? "translate-x-6" : "translate-x-1"
                        }`}
                      />
                    </span>
                  </button>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={hasTkaScore}
                    onClick={() => setHasTkaScore((v) => !v)}
                    className={`flex items-center justify-between rounded-xl border p-4 text-left transition ${
                      hasTkaScore
                        ? "border-emerald-200 bg-emerald-50/50"
                        : "border-rose-200 bg-rose-50/40"
                    }`}
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        Nilai TKA Kemendikdasmen
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        Syarat wajib pemeringkatan SNBP terbaru
                      </p>
                    </div>
                    <span
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                        hasTkaScore ? "bg-emerald-600" : "bg-slate-300"
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                          hasTkaScore ? "translate-x-6" : "translate-x-1"
                        }`}
                      />
                    </span>
                  </button>
                </div>
              </div>

              {/* Achievement Manager */}
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
                    <Award className="h-4 w-4 text-amber-500" />
                    Prestasi Akademik / Non-Akademik (Diambil Top 3)
                  </h4>
                  <span className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 font-mono text-xs font-bold tabular-nums text-amber-700">
                    Total Top 3: {liveAchPts.toFixed(0)} pt
                  </span>
                </div>

                {/* Add Achievement Form */}
                <form
                  onSubmit={handleAddAchievement}
                  className="mb-4 rounded-xl border border-amber-200/70 bg-amber-50/40 p-4"
                >
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                    <div className="sm:col-span-6">
                      <input
                        type="text"
                        value={newAchTitle}
                        onChange={(e) => setNewAchTitle(e.target.value)}
                        placeholder="Judul prestasi (mis. Juara 1 OSN Matematika)"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <select
                        value={newAchLevel}
                        onChange={(e) => {
                          const lvl = e.target.value;
                          setNewAchLevel(lvl);
                          const preset = ACHIEVEMENT_LEVELS.find(
                            (l) => l.value === lvl
                          );
                          if (preset) {
                            setNewAchPoints(String(preset.defaultPoints));
                          }
                        }}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                      >
                        {ACHIEVEMENT_LEVELS.map((l) => (
                          <option key={l.value} value={l.value}>
                            {l.value}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <input
                        type="number"
                        min={0}
                        max={1000}
                        value={newAchPoints}
                        onChange={(e) => setNewAchPoints(e.target.value)}
                        placeholder="Poin"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm font-bold tabular-nums text-slate-900 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                      />
                    </div>
                    <div className="sm:col-span-1">
                      <button
                        type="submit"
                        className="inline-flex h-full w-full items-center justify-center rounded-xl bg-amber-600 px-3 py-2 text-white transition hover:bg-amber-700"
                        title="Tambah Prestasi"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </form>

                {/* Achievement List */}
                {achievements.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 py-8 text-center text-xs text-slate-500">
                    Belum ada prestasi ditambahkan. Tambahkan prestasi sebagai
                    tie-breaker saat nilai rapor sama.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {[...achievements]
                      .sort((a, b) => b.points - a.points)
                      .map((ach) => {
                        const isCounted = top3AchievementKeys.has(ach._key);
                        return (
                          <div
                            key={ach._key}
                            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
                              isCounted
                                ? "border-amber-200 bg-white"
                                : "border-slate-200 bg-slate-50/70 opacity-75"
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="truncate text-sm font-semibold text-slate-800">
                                  {ach.title}
                                </p>
                                {isCounted ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                                    <CheckCircle2 className="h-3 w-3" />
                                    Masuk Top 3
                                  </span>
                                ) : (
                                  <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                                    Di luar Top 3
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-xs text-slate-500">
                                Tingkat {ach.level}
                              </p>
                            </div>

                            <div className="flex shrink-0 items-center gap-2.5">
                              <span className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 font-mono text-xs font-bold tabular-nums text-amber-700">
                                +{ach.points} pt
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemoveAchievement(ach._key)}
                                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/80 px-6 py-4">
          <div className="text-xs text-slate-500">
            {liveEvaluation && liveEvaluation.adminIssues.length > 0 ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-amber-700">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" />
                {liveEvaluation.adminIssues[0]}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                Data rapor & administrasi siap untuk pemeringkatan SNBP
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isSaving}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 disabled:opacity-60"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Simpan Perubahan
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
