"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ChevronDown,
  Compass,
  Edit3,
  GraduationCap,
  Info,
  Loader2,
  MapPin,
  Save,
  Search,
  Sparkles,
  Trash2,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import type {
  DashboardStudentDto,
  SchoolConfigDto,
  StudentPortalPayload,
} from "@/lib/db-service";
import {
  estimateSnbpChance,
  type KeketatanJalur,
  type KeketatanMeta,
  type KeketatanProgramItem,
  type KeketatanSearchResponse,
  type KeketatanSortBy,
  type KeketatanTier,
  type KeketatanUniversitySummary,
  type SnbpChanceEstimate,
} from "@/lib/keketatan-helpers";
import type { UniversityItem } from "@/lib/universities";

interface UniversityChoicesSectionProps {
  student: DashboardStudentDto;
  school: SchoolConfigDto;
  onPortalUpdated: (portal: StudentPortalPayload) => void;
  onNotify: (type: "success" | "error", text: string) => void;
}

interface ChoiceDraft {
  mode: "list" | "manual";
  universityId: string | null;
  universityName: string;
  program: string;
}

interface UniversitiesApiResponse {
  universities: UniversityItem[];
  regions: string[];
  total: number;
}

interface SaveChoicesResponse {
  portal?: StudentPortalPayload;
  error?: string;
}

function tierBadgeStyle(tier: KeketatanTier): {
  label: string;
  className: string;
} {
  switch (tier) {
    case "SANGAT_KETAT":
      return {
        label: "Sangat Ketat",
        className: "border-rose-200 bg-rose-50 text-rose-700",
      };
    case "KETAT":
      return {
        label: "Ketat",
        className: "border-amber-200 bg-amber-50 text-amber-700",
      };
    case "SEDANG":
      return {
        label: "Sedang",
        className: "border-indigo-200 bg-indigo-50 text-indigo-700",
      };
    case "LONGGAR":
      return {
        label: "Longgar",
        className: "border-emerald-200 bg-emerald-50 text-emerald-700",
      };
  }
}

function chanceToneStyle(tone: SnbpChanceEstimate["tone"]): string {
  switch (tone) {
    case "emerald":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "teal":
      return "border-teal-200 bg-teal-50 text-teal-700";
    case "indigo":
      return "border-indigo-200 bg-indigo-50 text-indigo-700";
    case "amber":
      return "border-amber-200 bg-amber-50 text-amber-700";
    case "rose":
      return "border-rose-200 bg-rose-50 text-rose-700";
  }
}

interface SearchablePtnPickerProps {
  universities: UniversityItem[];
  selectedId: string | null;
  selectedName: string;
  onSelect: (u: UniversityItem) => void;
  onSwitchToManual: () => void;
}

function SearchablePtnPicker({
  universities,
  selectedId,
  selectedName,
  onSelect,
  onSwitchToManual,
}: SearchablePtnPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return universities.slice(0, 40);
    return universities
      .filter(
        (u) =>
          u.name.toLowerCase().includes(q) ||
          u.code.toLowerCase().includes(q) ||
          u.city.toLowerCase().includes(q)
      )
      .slice(0, 40);
  }, [universities, query]);

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-left text-sm transition hover:bg-white focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
      >
        <span
          className={`truncate ${
            selectedName ? "font-semibold text-slate-900" : "text-slate-400"
          }`}
        >
          {selectedName || "Pilih dari daftar 143 PTN..."}
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
      </button>

      {open && (
        <div className="animate-modal-in absolute left-0 right-0 z-30 mt-1.5 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-premium">
          <div className="border-b border-slate-100 p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari nama PTN, singkatan (UI, ITB, UGM), atau kota..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="max-h-56 overflow-y-auto p-1">
            {filtered.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-slate-500">
                PTN &ldquo;{query}&rdquo; tidak ditemukan dalam daftar.
              </div>
            ) : (
              filtered.map((u) => {
                const isSelected = selectedId === u.id;
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                      onSelect(u);
                      setOpen(false);
                      setQuery("");
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs transition ${
                      isSelected
                        ? "bg-indigo-50 font-bold text-indigo-800"
                        : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{u.name}</p>
                      <p className="truncate text-[10px] text-slate-400">
                        {u.city} • {u.region}
                      </p>
                    </div>
                    <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                      {u.code}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          <div className="border-t border-slate-100 bg-slate-50/80 p-2">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onSwitchToManual();
              }}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-semibold text-indigo-600 transition hover:bg-indigo-50"
            >
              <Edit3 className="h-3 w-3" />
              PTN tidak ditemukan? Klik untuk tulis manual
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

interface SearchableProdiPickerProps {
  programs: KeketatanProgramItem[];
  selectedProgram: string;
  disabled?: boolean;
  onSelect: (programName: string) => void;
  onChangeManual: (programName: string) => void;
}

function SearchableProdiPicker({
  programs,
  selectedProgram,
  disabled,
  onSelect,
  onChangeManual,
}: SearchableProdiPickerProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return programs;
    return programs.filter((p) =>
      `${p.prodiName} ${p.jenjang}`.toLowerCase().includes(q)
    );
  }, [programs, search]);

  if (programs.length === 0) {
    return (
      <input
        type="text"
        value={selectedProgram}
        disabled={disabled}
        onChange={(e) => onChangeManual(e.target.value)}
        placeholder={
          disabled
            ? "Pilih Perguruan Tinggi terlebih dahulu..."
            : "Ketik nama Program Studi / Jurusan tujuan..."
        }
        className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm font-semibold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
      />
    );
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-left text-sm transition hover:border-indigo-300 hover:bg-white focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:bg-slate-100"
      >
        <span
          className={`truncate ${
            selectedProgram
              ? "font-semibold text-slate-900"
              : "text-slate-400"
          }`}
        >
          {selectedProgram ||
            `Pilih dari ${programs.length} Program Studi resmi 2026...`}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-400 transition ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-30 mt-1.5 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-premium">
          <div className="border-b border-slate-100 p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari program studi atau jenjang (S1/D4/D3)..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="max-h-60 overflow-y-auto p-1">
            {filtered.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-slate-500">
                Program studi tidak ditemukan.
              </div>
            ) : (
              filtered.map((p) => {
                const isSelected =
                  selectedProgram.toLowerCase() === p.prodiName.toLowerCase();
                const tierInfo = tierBadgeStyle(p.tier);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onSelect(p.prodiName);
                      setOpen(false);
                      setSearch("");
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition ${
                      isSelected
                        ? "bg-indigo-50 text-indigo-900"
                        : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900">
                        {p.prodiName}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        {p.jenjang} • Daya Tampung {p.dayaTampung} • Peminat{" "}
                        {p.peminat.toLocaleString("id-ID")}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums ${tierInfo.className}`}
                    >
                      {p.keketatan.toFixed(1)}%
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function UniversityChoicesSection({
  student,
  school,
  onPortalUpdated,
  onNotify,
}: UniversityChoicesSectionProps) {
  const choicesTopRef = useRef<HTMLDivElement | null>(null);

  // 143 PTN list
  const [allUniversities, setAllUniversities] = useState<UniversityItem[]>([]);

  // Part A: 2 Pilihan drafts
  const [choice1, setChoice1] = useState<ChoiceDraft>(() => ({
    mode:
      student.universityChoice1Name && !student.universityChoice1Id
        ? "manual"
        : "list",
    universityId: student.universityChoice1Id,
    universityName: student.universityChoice1Name ?? "",
    program: student.universityChoice1Program ?? "",
  }));

  const [choice2, setChoice2] = useState<ChoiceDraft>(() => ({
    mode:
      student.universityChoice2Name && !student.universityChoice2Id
        ? "manual"
        : "list",
    universityId: student.universityChoice2Id,
    universityName: student.universityChoice2Name ?? "",
    program: student.universityChoice2Program ?? "",
  }));

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [prodiSuggestions1, setProdiSuggestions1] = useState<
    KeketatanProgramItem[]
  >([]);
  const [prodiSuggestions2, setProdiSuggestions2] = useState<
    KeketatanProgramItem[]
  >([]);

  // Sync drafts if student prop changes
  useEffect(() => {
    setChoice1({
      mode:
        student.universityChoice1Name && !student.universityChoice1Id
          ? "manual"
          : "list",
      universityId: student.universityChoice1Id,
      universityName: student.universityChoice1Name ?? "",
      program: student.universityChoice1Program ?? "",
    });
    setChoice2({
      mode:
        student.universityChoice2Name && !student.universityChoice2Id
          ? "manual"
          : "list",
      universityId: student.universityChoice2Id,
      universityName: student.universityChoice2Name ?? "",
      program: student.universityChoice2Program ?? "",
    });
  }, [
    student.universityChoice1Id,
    student.universityChoice1Name,
    student.universityChoice1Program,
    student.universityChoice2Id,
    student.universityChoice2Name,
    student.universityChoice2Program,
  ]);

  // Fetch 143 PTN once
  useEffect(() => {
    let active = true;
    const loadUnis = async () => {
      try {
        const res = await fetch("/api/universities");
        if (!res.ok) return;
        const data = (await res.json()) as UniversitiesApiResponse;
        if (active) setAllUniversities(data.universities);
      } catch {
        // ignore silently
      }
    };
    void loadUnis();
    return () => {
      active = false;
    };
  }, []);

  // Part B: Portal Acuan Keketatan SNPMB state
  const [kMeta, setKMeta] = useState<KeketatanMeta | null>(null);
  const [kUniversities, setKUniversities] = useState<
    KeketatanUniversitySummary[]
  >([]);
  const [kWilayahList, setKWilayahList] = useState<string[]>([]);
  const [kJenjangList, setKJenjangList] = useState<string[]>([]);
  const [kItems, setKItems] = useState<KeketatanProgramItem[]>([]);
  const [kTotal, setKTotal] = useState(0);
  const [kLoading, setKLoading] = useState(true);
  const [kLoadingMore, setKLoadingMore] = useState(false);

  // Filters
  const [showDataGuide, setShowDataGuide] = useState(true);
  const [kJalur, setKJalur] = useState<KeketatanJalur>("snbp");
  const [kQuery, setKQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [kUniFilter, setKUniFilter] = useState("all");
  const [kJenjangFilter, setKJenjangFilter] = useState("all");
  const [kWilayahFilter, setKWilayahFilter] = useState("all");
  const [kTierFilter, setKTierFilter] = useState("all");
  const [kSortBy, setKSortBy] = useState<KeketatanSortBy>("keketatan_asc");
  const PAGE_SIZE = 12;

  // Debounce search query
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(kQuery.trim());
    }, 280);
    return () => window.clearTimeout(timer);
  }, [kQuery]);

  // Fetch Keketatan items from server API
  const fetchKeketatan = useCallback(
    async (offset: number, append: boolean) => {
      if (append) setKLoadingMore(true);
      else setKLoading(true);

      try {
        const params = new URLSearchParams();
        params.set("jalur", kJalur);
        if (debouncedQuery) params.set("q", debouncedQuery);
        if (kUniFilter !== "all") params.set("university", kUniFilter);
        if (kJenjangFilter !== "all") params.set("jenjang", kJenjangFilter);
        if (kWilayahFilter !== "all") params.set("wilayah", kWilayahFilter);
        if (kTierFilter !== "all") params.set("tier", kTierFilter);
        params.set("sortBy", kSortBy);
        params.set("limit", String(PAGE_SIZE));
        params.set("offset", String(offset));

        const res = await fetch(`/api/keketatan?${params.toString()}`);
        if (!res.ok) return;
        const data = (await res.json()) as KeketatanSearchResponse;
        setKMeta(data.meta);
        setKUniversities(data.universities);
        setKWilayahList(data.wilayahList);
        setKJenjangList(data.jenjangList);
        setKTotal(data.total);
        setKItems((prev) => (append ? [...prev, ...data.items] : data.items));
      } finally {
        setKLoading(false);
        setKLoadingMore(false);
      }
    },
    [
      kJalur,
      debouncedQuery,
      kUniFilter,
      kJenjangFilter,
      kWilayahFilter,
      kTierFilter,
      kSortBy,
    ]
  );

  useEffect(() => {
    void fetchKeketatan(0, false);
  }, [fetchKeketatan]);

  // Fetch full 2026 SNBP prodi list whenever a PTN matching keketatan dataset is selected
  const loadProdiSuggestions = useCallback(
    async (
      datasetUniId: string | null,
      uniName: string,
      setter: (list: KeketatanProgramItem[]) => void
    ) => {
      if (!datasetUniId && !uniName.trim()) {
        setter([]);
        return;
      }
      const matched = kUniversities.find(
        (u) =>
          (datasetUniId && u.datasetUniversityId === datasetUniId) ||
          u.nama.toLowerCase() === uniName.trim().toLowerCase()
      );
      if (!matched) {
        setter([]);
        return;
      }
      try {
        const res = await fetch(
          `/api/keketatan?jalur=snbp&university=${encodeURIComponent(
            matched.id
          )}&limit=250&sortBy=nama_asc`
        );
        if (!res.ok) return;
        const data = (await res.json()) as KeketatanSearchResponse;
        setter(data.items);
      } catch {
        setter([]);
      }
    },
    [kUniversities]
  );

  useEffect(() => {
    void loadProdiSuggestions(
      choice1.universityId,
      choice1.universityName,
      setProdiSuggestions1
    );
  }, [choice1.universityId, choice1.universityName, loadProdiSuggestions]);

  useEffect(() => {
    void loadProdiSuggestions(
      choice2.universityId,
      choice2.universityName,
      setProdiSuggestions2
    );
  }, [choice2.universityId, choice2.universityName, loadProdiSuggestions]);

  const isDirty =
    (choice1.universityId ?? null) !== (student.universityChoice1Id ?? null) ||
    choice1.universityName.trim() !== (student.universityChoice1Name ?? "") ||
    choice1.program.trim() !== (student.universityChoice1Program ?? "") ||
    (choice2.universityId ?? null) !== (student.universityChoice2Id ?? null) ||
    choice2.universityName.trim() !== (student.universityChoice2Name ?? "") ||
    choice2.program.trim() !== (student.universityChoice2Program ?? "");

  const handleApplyFromKeketatan = (
    slot: 1 | 2,
    item: KeketatanProgramItem
  ) => {
    const nextDraft: ChoiceDraft = {
      mode: item.datasetUniversityId ? "list" : "manual",
      universityId: item.datasetUniversityId,
      universityName: item.universityName,
      program: item.prodiName,
    };

    if (slot === 1) {
      setChoice1(nextDraft);
    } else {
      setChoice2(nextDraft);
    }
    setSaveError(null);
    onNotify(
      "success",
      `Terisi di Pilihan ${slot}: ${item.prodiName} (${item.universityCode}) — klik "Simpan Pilihan Jurusan".`
    );
    choicesTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleSaveChoices = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    const c1Name = choice1.universityName.trim();
    const c1Prog = choice1.program.trim();
    const c2Name = choice2.universityName.trim();
    const c2Prog = choice2.program.trim();

    if ((c1Name && !c1Prog) || (!c1Name && c1Prog)) {
      setSaveError(
        "Pilihan 1 harus melengkapi Program Studi dan Nama PTN sekaligus (atau kosongkan keduanya)."
      );
      return;
    }
    if ((c2Name && !c2Prog) || (!c2Name && c2Prog)) {
      setSaveError(
        "Pilihan 2 harus melengkapi Program Studi dan Nama PTN sekaligus (atau kosongkan keduanya)."
      );
      return;
    }
    if (
      c1Name &&
      c2Name &&
      c1Name.toLowerCase() === c2Name.toLowerCase() &&
      c1Prog.toLowerCase() === c2Prog.toLowerCase()
    ) {
      setSaveError(
        "Pilihan 1 dan Pilihan 2 tidak boleh memiliki Program Studi dan PTN yang persis sama."
      );
      return;
    }

    setIsSaving(true);
    setSaveError(null);
    try {
      const res = await fetch("/api/student/choices", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          choice1Id: c1Name ? choice1.universityId : null,
          choice1Name: c1Name || null,
          choice1Program: c1Prog || null,
          choice2Id: c2Name ? choice2.universityId : null,
          choice2Name: c2Name || null,
          choice2Program: c2Prog || null,
        }),
      });

      const data = (await res.json()) as SaveChoicesResponse;
      if (!res.ok) {
        setSaveError(data.error ?? "Gagal menyimpan pilihan jurusan.");
        return;
      }
      if (data.portal) {
        onPortalUpdated(data.portal);
      }
      onNotify("success", "Pilihan Jurusan & PTN tujuan Anda berhasil disimpan.");
    } catch {
      setSaveError("Tidak dapat terhubung ke server.");
    } finally {
      setIsSaving(false);
    }
  };

  const renderChoiceCard = (
    slot: 1 | 2,
    draft: ChoiceDraft,
    setDraft: React.Dispatch<React.SetStateAction<ChoiceDraft>>,
    suggestions: KeketatanProgramItem[]
  ) => {
    const isPrimary = slot === 1;

    return (
      <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft">
        <div>
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
            <div className="flex items-center gap-2.5">
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-lg font-mono text-xs font-extrabold ${
                  isPrimary
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-800 text-white"
                }`}
              >
                {slot}
              </span>
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  {isPrimary
                    ? "Pilihan 1 (Prioritas Utama)"
                    : "Pilihan 2 (Alternatif)"}
                </h4>
                <p className="text-[11px] text-slate-500">
                  {isPrimary
                    ? "Pilih PTN lalu tentukan Program Studi target utama"
                    : "Pilih PTN lalu tentukan Program Studi cadangan"}
                </p>
              </div>
            </div>

            {(draft.universityName || draft.program) && (
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    mode: "list",
                    universityId: null,
                    universityName: "",
                    program: "",
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-3 w-3" />
                Kosongkan
              </button>
            )}
          </div>

          <div className="mt-4 space-y-4">
            {/* 1. Perguruan Tinggi (PTN) — Dipilih PERTAMA */}
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-800">
                  1. Perguruan Tinggi Negeri (PTN)
                </label>
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100/80 p-0.5 text-[10px] font-bold">
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({ ...prev, mode: "list" }))
                    }
                    className={`rounded-md px-2 py-0.5 transition ${
                      draft.mode === "list"
                        ? "bg-white text-indigo-700 shadow-sm"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    Daftar {allUniversities.length || 149} PTN
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        mode: "manual",
                        universityId: null,
                      }))
                    }
                    className={`rounded-md px-2 py-0.5 transition ${
                      draft.mode === "manual"
                        ? "bg-white text-indigo-700 shadow-sm"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    Tulis Manual
                  </button>
                </div>
              </div>

              {draft.mode === "list" ? (
                <SearchablePtnPicker
                  universities={allUniversities}
                  selectedId={draft.universityId}
                  selectedName={draft.universityName}
                  onSelect={(u) => {
                    setDraft((prev) => ({
                      ...prev,
                      universityId: u.id,
                      universityName: u.name,
                      program:
                        prev.universityId && prev.universityId !== u.id
                          ? ""
                          : prev.program,
                    }));
                    setSaveError(null);
                  }}
                  onSwitchToManual={() =>
                    setDraft((prev) => ({
                      ...prev,
                      mode: "manual",
                      universityId: null,
                    }))
                  }
                />
              ) : (
                <input
                  type="text"
                  value={draft.universityName}
                  onChange={(e) => {
                    setDraft((prev) => ({
                      ...prev,
                      universityId: null,
                      universityName: e.target.value,
                    }));
                    setSaveError(null);
                  }}
                  placeholder="Ketik nama PTN / Politeknik / PTKIN tujuan..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              )}
            </div>

            {/* 2. Program Studi / Jurusan — Dipilih KEDUA setelah PTN */}
            <div>
              <label className="mb-1.5 flex items-center justify-between text-xs font-bold text-slate-800">
                <span>2. Program Studi / Jurusan Tujuan</span>
                {suggestions.length > 0 && (
                  <span className="text-[10px] font-semibold text-emerald-600">
                    {suggestions.length} prodi resmi 2026
                  </span>
                )}
              </label>

              <SearchableProdiPicker
                programs={suggestions}
                selectedProgram={draft.program}
                disabled={!draft.universityName.trim()}
                onSelect={(progName) => {
                  setDraft((prev) => ({ ...prev, program: progName }));
                  setSaveError(null);
                }}
                onChangeManual={(progName) => {
                  setDraft((prev) => ({ ...prev, program: progName }));
                  setSaveError(null);
                }}
              />
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* PART A: 2 Pilihan Jurusan & PTN */}
      <section
        ref={choicesTopRef}
        className="rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white via-white to-indigo-50/30 p-5 shadow-soft sm:p-6"
      >
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-extrabold tracking-tight text-slate-900">
                  Pilihan Jurusan / Program Studi Tujuan SNBP
                </h2>
                {isDirty && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                    Belum disimpan
                  </span>
                )}
              </div>
              <p className="mt-1 max-w-3xl text-xs leading-relaxed text-slate-600">
                Pemilihan SNBP berfokus pada{" "}
                <strong>Program Studi / Jurusan tujuan</strong>. Anda dapat
                memilih maksimal <strong>2 Program Studi</strong> (boleh di PTN
                yang sama selama jurusannya berbeda). Gunakan Portal Acuan
                Keketatan di bawah untuk memilih prodi secara langsung!
              </p>
            </div>
          </div>
        </div>

        {saveError && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{saveError}</span>
          </div>
        )}

        <form onSubmit={handleSaveChoices} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {renderChoiceCard(1, choice1, setChoice1, prodiSuggestions1)}
            {renderChoiceCard(2, choice2, setChoice2, prodiSuggestions2)}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <p className="flex items-center gap-1.5 text-xs text-slate-500">
              <Info className="h-3.5 w-3.5 text-indigo-500" />
              Pilihan Anda akan terlihat oleh Panitia SNBP / Guru BK untuk
              pendampingan rasionalisasi.
            </p>
            <button
              type="submit"
              disabled={isSaving || !isDirty}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Simpan Pilihan Jurusan
            </button>
          </div>
        </form>
      </section>

      {/* PART B: Portal Acuan Keketatan SNPMB */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-soft">
        {/* Header */}
        <div className="border-b border-slate-100 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 px-5 py-5 text-white sm:px-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-emerald-300 ring-1 ring-white/20">
                <Compass className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-extrabold tracking-tight">
                    Portal Acuan Keketatan SNPMB 2026
                  </h3>
                  {kMeta && (
                    <span className="rounded-full border border-emerald-400/30 bg-emerald-500/20 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-200">
                      {kMeta.total_universitas} PTN •{" "}
                      {kMeta.total_prodi.toLocaleString("id-ID")} Prodi
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-slate-300">
                  Bandingkan daya tampung 2026, peminat, histori keketatan
                  2023–2026, dan estimasi peluang berdasarkan nilai rapor Anda (
                  <span className="font-mono font-bold text-white">
                    {student.overallAvg.toFixed(2)}
                  </span>
                  , Akreditasi{" "}
                  <span className="font-bold text-white">
                    {school.accreditation}
                  </span>
                  ).
                </p>
              </div>
            </div>

            {/* Controls: Guide Toggle + Jalur Switcher */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowDataGuide((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-bold text-slate-100 backdrop-blur-sm transition hover:bg-white/20"
              >
                <Info className="h-3.5 w-3.5 text-emerald-300" />
                {showDataGuide ? "Sembunyikan Panduan" : "Panduan Baca Data"}
              </button>

              {/* Jalur Switcher: SNBP vs SNBT 2026 */}
              <div className="inline-flex shrink-0 rounded-xl border border-white/15 bg-white/10 p-1 backdrop-blur-sm">
                <button
                  type="button"
                  onClick={() => {
                    setKJalur("snbp");
                    setKUniFilter("all");
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    kJalur === "snbp"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-200 hover:text-white"
                  }`}
                >
                  SNBP (Rapor)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setKJalur("snbt");
                    setKUniFilter("all");
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    kJalur === "snbt"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-200 hover:text-white"
                  }`}
                >
                  SNBT 2026 (UTBK)
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Panduan Membaca Data Keketatan & Peluang */}
        {showDataGuide && (
          <div className="border-b border-indigo-100 bg-indigo-50/50 px-5 py-4 sm:px-6">
            <div className="flex items-center gap-2 text-xs font-extrabold text-indigo-950">
              <Info className="h-4 w-4 text-indigo-600" />
              Panduan Membaca Persentase Data Keketatan &amp; Estimasi Peluang
            </div>
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 text-xs text-slate-600 shadow-sm">
                <p className="font-bold text-slate-900">
                  1. Persentase Keketatan &amp; Histori (2023–2026)
                </p>
                <p className="mt-1 leading-relaxed">
                  Dihitung dari{" "}
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-800">
                    (Daya Tampung ÷ Peminat) × 100%
                  </span>
                  . <strong>Semakin kecil angkanya, semakin ketat persaingannya</strong>{" "}
                  (contoh: <strong>4,2%</strong> berarti dari 100 pendaftar,
                  rata-rata hanya ~4 orang yang diterima).
                </p>
                <div className="mt-2.5 flex flex-wrap gap-1.5 text-[10px] font-bold">
                  <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-rose-700">
                    &lt; 5% Sangat Ketat
                  </span>
                  <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-amber-700">
                    5–15% Ketat
                  </span>
                  <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-indigo-700">
                    15–30% Sedang
                  </span>
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-emerald-700">
                    &gt; 30% Longgar
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 text-xs text-slate-600 shadow-sm">
                <p className="font-bold text-slate-900">
                  2. Persentase Estimasi Peluang (Indeks Kecocokan Profil)
                </p>
                <p className="mt-1 leading-relaxed">
                  Membandingkan{" "}
                  <strong>
                    Rata-rata Rapor S1–S5 + Akreditasi Sekolah (A:+4, B:+2, C:0)
                    + Bonus Prestasi (maks +5)
                  </strong>{" "}
                  terhadap ambang persaingan prodi tujuan.
                </p>
                <p className="mt-2 rounded-lg border border-amber-200/70 bg-amber-50/70 px-2.5 py-1.5 text-[11px] leading-relaxed text-amber-900">
                  <strong>Catatan Rasionalisasi:</strong> Angka ini bersifat{" "}
                  <strong>indikatif</strong> sebagai acuan pemilihan jurusan,
                  bukan jaminan mutlak kelulusan—karena seleksi SNBP resmi juga
                  mempertimbangkan indeks sekolah, rekam jejak alumni, dan nilai
                  mapel pendukung.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Filter Bar */}
        <div className="space-y-3 border-b border-slate-100 bg-slate-50/70 p-5 sm:px-6">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={kQuery}
              onChange={(e) => setKQuery(e.target.value)}
              placeholder="Cari jurusan / program studi atau nama PTN... (mis. Kedokteran, Informatika, ITB, UI)"
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            {kQuery && (
              <button
                type="button"
                onClick={() => setKQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
            {/* PTN Filter */}
            <select
              value={kUniFilter}
              onChange={(e) => setKUniFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              <option value="all">Semua PTN ({kUniversities.length})</option>
              {kUniversities.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.singkatan} — {u.nama}
                </option>
              ))}
            </select>

            {/* Jenjang Filter */}
            <select
              value={kJenjangFilter}
              onChange={(e) => setKJenjangFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              <option value="all">Semua Jenjang</option>
              {kJenjangList.map((j) => (
                <option key={j} value={j}>
                  {j}
                </option>
              ))}
            </select>

            {/* Wilayah Filter */}
            <select
              value={kWilayahFilter}
              onChange={(e) => setKWilayahFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              <option value="all">Semua Wilayah</option>
              {kWilayahList.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>

            {/* Tier Filter */}
            <select
              value={kTierFilter}
              onChange={(e) => setKTierFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              <option value="all">Semua Keketatan</option>
              <option value="SANGAT_KETAT">Sangat Ketat (&lt; 5%)</option>
              <option value="KETAT">Ketat (5% – 15%)</option>
              <option value="SEDANG">Sedang (15% – 30%)</option>
              <option value="LONGGAR">Longgar (&gt; 30%)</option>
            </select>

            {/* Sort By */}
            <select
              value={kSortBy}
              onChange={(e) => setKSortBy(e.target.value as KeketatanSortBy)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              <option value="keketatan_asc">Urut: Terketat</option>
              <option value="keketatan_desc">Urut: Terlonggar</option>
              <option value="peminat_desc">Urut: Peminat Terbanyak</option>
              <option value="daya_tampung_desc">
                Urut: Daya Tampung Terbanyak
              </option>
              <option value="nama_asc">Urut: Nama Prodi A–Z</option>
            </select>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>
              Menampilkan{" "}
              <strong className="font-mono tabular-nums text-slate-800">
                {kItems.length}
              </strong>{" "}
              dari{" "}
              <strong className="font-mono tabular-nums text-slate-800">
                {kTotal.toLocaleString("id-ID")}
              </strong>{" "}
              program studi
            </span>
            {(kQuery ||
              kUniFilter !== "all" ||
              kJenjangFilter !== "all" ||
              kWilayahFilter !== "all" ||
              kTierFilter !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setKQuery("");
                  setKUniFilter("all");
                  setKJenjangFilter("all");
                  setKWilayahFilter("all");
                  setKTierFilter("all");
                }}
                className="font-semibold text-indigo-600 hover:underline"
              >
                Reset Filter
              </button>
            )}
          </div>
        </div>

        {/* Results Grid */}
        <div className="p-5 sm:p-6">
          {kLoading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div
                  key={i}
                  className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-slate-50"
                />
              ))}
            </div>
          ) : kItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 py-14 text-center">
              <Compass className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-bold text-slate-700">
                Program studi tidak ditemukan
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Coba ubah kata kunci pencarian atau filter PTN/jenjang.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {kItems.map((item) => {
                  const tierInfo = tierBadgeStyle(item.tier);
                  const chance = estimateSnbpChance({
                    overallAvg: student.overallAvg,
                    accreditation: school.accreditation,
                    achievementPts: student.achievementPoints,
                    keketatan: item.keketatan,
                  });
                  const years = ["2023", "2024", "2025", "2026"].filter(
                    (y) => Boolean(item.history[y])
                  );

                  return (
                    <article
                      key={item.id}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 shadow-soft transition hover:border-indigo-300 hover:shadow-premium"
                    >
                      <div>
                        {/* Top row: Jenjang + Portofolio + Keketatan badge */}
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                              {item.jenjang}
                            </span>
                            {item.portofolio &&
                              item.portofolio !== "Tidak Ada" && (
                                <span className="inline-flex rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                                  Portofolio: {item.portofolio}
                                </span>
                              )}
                          </div>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-extrabold tabular-nums ${tierInfo.className}`}
                          >
                            {item.keketatan.toFixed(2)}% • {tierInfo.label}
                          </span>
                        </div>

                        {/* Prodi Name & PTN */}
                        <h4 className="mt-2.5 text-sm font-extrabold leading-snug text-slate-900">
                          {item.prodiName}
                        </h4>
                        <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
                          <Building2 className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
                          <span className="truncate font-semibold">
                            {item.universityName}
                          </span>
                          <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                            {item.universityCode}
                          </span>
                        </div>
                        <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-400">
                          <MapPin className="h-3 w-3" />
                          {item.wilayah}
                        </p>

                        {/* Metrics */}
                        <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-slate-50/80 p-2.5 ring-1 ring-slate-200/60">
                          <div>
                            <p className="text-[10px] font-semibold text-slate-400">
                              Daya Tampung
                            </p>
                            <p className="font-mono text-sm font-extrabold tabular-nums text-slate-900">
                              {item.dayaTampung.toLocaleString("id-ID")}
                            </p>
                          </div>
                          <div>
                            <p className="flex items-center gap-1 text-[10px] font-semibold text-slate-400">
                              <Users className="h-3 w-3" />
                              Peminat
                            </p>
                            <p className="font-mono text-sm font-extrabold tabular-nums text-slate-900">
                              {item.peminat.toLocaleString("id-ID")}
                            </p>
                          </div>
                        </div>

                        {/* Histori 3 Tahun */}
                        <div className="mt-2.5 flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/40 px-2.5 py-1.5 text-[10px]">
                          <span className="flex items-center gap-1 font-semibold text-slate-500">
                            <TrendingUp className="h-3 w-3 text-slate-400" />
                            Histori:
                          </span>
                          <div className="flex items-center gap-2 font-mono tabular-nums">
                            {years.map((yr) => {
                              const stat = item.history[yr];
                              return (
                                <span key={yr} className="text-slate-600">
                                  <span className="text-slate-400">{yr}:</span>{" "}
                                  <strong>
                                    {stat
                                      ? `${stat.keketatan.toFixed(1)}%`
                                      : "—"}
                                  </strong>
                                </span>
                              );
                            })}
                          </div>
                        </div>

                        {/* Estimasi Peluang SNBP */}
                        <div
                          title={chance.note}
                          className={`mt-2.5 flex items-center justify-between rounded-xl border px-3 py-1.5 text-[11px] font-bold ${chanceToneStyle(
                            chance.tone
                          )}`}
                        >
                          <span className="flex items-center gap-1">
                            <Sparkles className="h-3.5 w-3.5" />
                            Peluang: {chance.label}
                          </span>
                          <span className="font-mono tabular-nums">
                            ~{chance.score}%
                          </span>
                        </div>
                      </div>

                      {/* Quick Action Buttons */}
                      <div className="mt-3.5 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
                        <button
                          type="button"
                          onClick={() => handleApplyFromKeketatan(1, item)}
                          className="inline-flex items-center justify-center gap-1 rounded-xl bg-indigo-600 px-2.5 py-2 text-[11px] font-bold text-white transition hover:bg-indigo-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Pilihan 1
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApplyFromKeketatan(2, item)}
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-[11px] font-bold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Pilihan 2
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Load More Pagination */}
              {kItems.length < kTotal && (
                <div className="mt-6 flex justify-center">
                  <button
                    type="button"
                    disabled={kLoadingMore}
                    onClick={() => void fetchKeketatan(kItems.length, true)}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-bold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-50"
                  >
                    {kLoadingMore ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                    Muat Lebih Banyak ({kItems.length} /{" "}
                    {kTotal.toLocaleString("id-ID")})
                  </button>
                </div>
              )}

              {kMeta?.disclaimer && (
                <p className="mt-5 text-center text-[11px] text-slate-400">
                  {kMeta.disclaimer}
                </p>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
}
