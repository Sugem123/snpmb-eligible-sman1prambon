"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Loader2,
  RotateCcw,
  Search,
  Sparkles,
  UserCheck,
  UserPlus,
  X,
} from "lucide-react";
import type { DashboardPayload } from "@/lib/db-service";

type FillTab = "auto" | "manual" | "overrides";

interface FillQuotaModalProps {
  dashboard: DashboardPayload;
  onClose: () => void;
  onUpdated: (dashboard: DashboardPayload) => void;
  onNotify: (
    type: "success" | "error" | "info",
    title: string,
    description?: string
  ) => void;
}

export default function FillQuotaModal({
  dashboard,
  onClose,
  onUpdated,
  onNotify,
}: FillQuotaModalProps) {
  const [tab, setTab] = useState<FillTab>("auto");
  const [selectedMajor, setSelectedMajor] = useState<string>(
    dashboard.majorBreakdown[0]?.major ?? "ALL"
  );
  const [autoCount, setAutoCount] = useState<number>(1);
  const [reason, setReason] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [manualMajorFilter, setManualMajorFilter] = useState<string>("ALL");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isSubmitting, setIsSubmitting] = useState(false);

  const reserveStudents = useMemo(() => {
    return dashboard.students
      .filter((s) => s.status === "NOT_ELIGIBLE")
      .sort((a, b) => {
        const majorCmp = a.major.localeCompare(b.major, "id", { numeric: true });
        if (majorCmp !== 0) return majorCmp;
        return (a.groupRank ?? 9999) - (b.groupRank ?? 9999);
      });
  }, [dashboard.students]);

  const overrideStudents = useMemo(() => {
    return dashboard.students.filter((s) => Boolean(s.manualEligibleOverride));
  }, [dashboard.students]);

  const autoPreview = useMemo(() => {
    const pool = reserveStudents
      .filter((s) => selectedMajor === "ALL" || s.major === selectedMajor)
      .sort((a, b) =>
        selectedMajor !== "ALL"
          ? (a.groupRank ?? 9999) - (b.groupRank ?? 9999)
          : (a.rank ?? 9999) - (b.rank ?? 9999)
      );
    return pool.slice(0, Math.max(1, Math.min(50, autoCount)));
  }, [reserveStudents, selectedMajor, autoCount]);

  const filteredManualReserve = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reserveStudents.filter((s) => {
      if (manualMajorFilter !== "ALL" && s.major !== manualMajorFilter) {
        return false;
      }
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.nisn.toLowerCase().includes(q) ||
        (s.className ?? "").toLowerCase().includes(q) ||
        s.major.toLowerCase().includes(q)
      );
    });
  }, [reserveStudents, manualMajorFilter, searchQuery]);

  const toggleId = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleAutoSubmit = async () => {
    if (isSubmitting || autoPreview.length === 0) return;
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/students/fill-quota", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "AUTO",
          major: selectedMajor,
          count: autoCount,
          reason: reason.trim() || undefined,
        }),
      });
      const body = (await res.json()) as {
        affectedCount?: number;
        promotedNames?: string[];
        dashboard?: DashboardPayload;
        error?: string;
      };
      if (!res.ok || !body.dashboard) {
        throw new Error(body.error ?? "Gagal melengkapi kuota secara otomatis.");
      }
      onUpdated(body.dashboard);
      onNotify(
        "success",
        `${body.affectedCount} Siswa Ditambahkan ke Eligible`,
        `Otomatis dari cadangan teratas: ${(body.promotedNames ?? []).slice(0, 3).join(", ")}${
          (body.promotedNames?.length ?? 0) > 3 ? ", ..." : ""
        }`
      );
      onClose();
    } catch (err) {
      onNotify(
        "error",
        "Gagal Melengkapi Kuota",
        err instanceof Error ? err.message : "Terjadi kesalahan."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleManualSubmit = async () => {
    if (isSubmitting || selectedIds.size === 0) return;
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/students/fill-quota", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "MANUAL",
          studentIds: Array.from(selectedIds),
          reason: reason.trim() || undefined,
        }),
      });
      const body = (await res.json()) as {
        affectedCount?: number;
        promotedNames?: string[];
        dashboard?: DashboardPayload;
        error?: string;
      };
      if (!res.ok || !body.dashboard) {
        throw new Error(body.error ?? "Gagal menambahkan siswa manual.");
      }
      onUpdated(body.dashboard);
      onNotify(
        "success",
        `${body.affectedCount} Siswa Dipromosikan ke Eligible`,
        `Ditambahkan manual: ${(body.promotedNames ?? []).slice(0, 3).join(", ")}${
          (body.promotedNames?.length ?? 0) > 3 ? ", ..." : ""
        }`
      );
      onClose();
    } catch (err) {
      onNotify(
        "error",
        "Gagal Menambahkan Siswa",
        err instanceof Error ? err.message : "Terjadi kesalahan."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRevoke = async (studentId: string, name: string) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/students/fill-quota", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "REVOKE",
          studentIds: [studentId],
        }),
      });
      const body = (await res.json()) as {
        dashboard?: DashboardPayload;
        error?: string;
      };
      if (!res.ok || !body.dashboard) {
        throw new Error(body.error ?? "Gagal mengembalikan siswa ke cadangan.");
      }
      onUpdated(body.dashboard);
      onNotify(
        "info",
        "Dikembalikan ke Cadangan",
        `${name} dikembalikan ke status peringkat normal.`
      );
    } catch (err) {
      onNotify(
        "error",
        "Gagal Mengembalikan Status",
        err instanceof Error ? err.message : "Terjadi kesalahan."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="animate-modal-in flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-premium">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-100 bg-gradient-to-r from-indigo-50/80 to-emerald-50/70 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <UserCheck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Lengkapi Kuota Siswa Eligible dari Cadangan
              </h3>
              <p className="text-xs text-slate-500">
                Tambahkan siswa cadangan ke daftar Eligible secara{" "}
                <strong>Otomatis</strong> (peringkat teratas) atau{" "}
                <strong>Manual</strong> (pilih siswa tertentu).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Peminatan Quota Summary Strip */}
        <div className="grid grid-cols-2 gap-2 border-b border-slate-100 bg-slate-50/80 px-6 py-3 sm:grid-cols-4">
          {dashboard.majorBreakdown.map((m) => (
            <div
              key={m.major}
              className="rounded-xl border border-slate-200/80 bg-white px-3 py-2"
            >
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {m.major}
              </p>
              <p className="mt-0.5 font-mono text-xs font-extrabold text-slate-900">
                <span className="text-emerald-700">{m.eligibleCount}</span> /{" "}
                {m.quotaSeats} kuota
              </p>
              <p className="text-[10px] text-slate-500">
                Cadangan: {Math.max(0, m.validCount - m.eligibleCount)} siswa
              </p>
            </div>
          ))}
        </div>

        {/* Mode Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-6 py-3">
          <button
            type="button"
            onClick={() => setTab("auto")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              tab === "auto"
                ? "bg-indigo-600 text-white shadow-sm"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Otomatis dari Cadangan
          </button>
          <button
            type="button"
            onClick={() => setTab("manual")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              tab === "manual"
                ? "bg-indigo-600 text-white shadow-sm"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" />
            Pilih Manual ({reserveStudents.length} Cadangan)
          </button>
          <button
            type="button"
            onClick={() => setTab("overrides")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              tab === "overrides"
                ? "bg-slate-900 text-white shadow-sm"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Tambahan Aktif
            <span
              className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                tab === "overrides"
                  ? "bg-white/20 text-white"
                  : "bg-slate-100 text-slate-700"
              }`}
            >
              {overrideStudents.length}
            </span>
          </button>
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {tab === "auto" ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Target Kelompok Peminatan
                  </label>
                  <select
                    value={selectedMajor}
                    onChange={(e) => setSelectedMajor(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none"
                  >
                    <option value="ALL">Semua Peminatan (Urutan Sekolah)</option>
                    {dashboard.majorBreakdown.map((m) => (
                      <option key={m.major} value={m.major}>
                        {m.major} (Cadangan:{" "}
                        {Math.max(0, m.validCount - m.eligibleCount)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Jumlah Siswa Cadangan yang Ditambahkan
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={autoCount}
                    onChange={(e) =>
                      setAutoCount(Math.max(1, Math.min(50, Number(e.target.value) || 1)))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 font-mono text-xs font-bold text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Catatan / Alasan Penambahan (Opsional)
                </label>
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Contoh: Melengkapi kuota eligible dari cadangan teratas hasil rapat panitia"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
              </div>

              {/* Live Preview */}
              <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-4">
                <p className="text-xs font-bold text-indigo-900">
                  Pratinjau Siswa Cadangan yang Akan Masuk Eligible (
                  {autoPreview.length} siswa):
                </p>
                {autoPreview.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500">
                    Tidak ada siswa cadangan tersisa pada filter ini.
                  </p>
                ) : (
                  <div className="mt-2.5 max-h-48 space-y-1.5 overflow-y-auto">
                    {autoPreview.map((s, idx) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-white bg-white px-3 py-2 text-xs shadow-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-bold text-slate-900">
                            {idx + 1}. {s.name}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            NISN {s.nisn} • {s.className ?? "—"} • {s.major} •
                            Rank #{s.groupRank ?? s.rank}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-md bg-emerald-50 px-2 py-0.5 font-mono text-xs font-extrabold text-emerald-700">
                          {s.averageScore.toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : tab === "manual" ? (
            <div className="space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama siswa, NISN, atau kelas cadangan..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
                  />
                </div>
                <select
                  value={manualMajorFilter}
                  onChange={(e) => setManualMajorFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-semibold text-slate-700 focus:border-indigo-500 focus:bg-white focus:outline-none"
                >
                  <option value="ALL">Semua Peminatan</option>
                  {dashboard.majorBreakdown.map((m) => (
                    <option key={m.major} value={m.major}>
                      {m.major}
                    </option>
                  ))}
                </select>
              </div>

              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Catatan / alasan penambahan manual (opsional)..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
              />

              <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
                {filteredManualReserve.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-500">
                    Tidak ada siswa cadangan yang cocok dengan pencarian.
                  </p>
                ) : (
                  filteredManualReserve.map((s) => {
                    const checked = selectedIds.has(s.id);
                    return (
                      <label
                        key={s.id}
                        className={`flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-xs transition ${
                          checked ? "bg-indigo-50/70" : "hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleId(s.id)}
                            className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-bold text-slate-900">
                              {s.name}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              NISN {s.nisn} • {s.className ?? "—"} • {s.major} •
                              Rank #{s.groupRank ?? s.rank}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 font-mono text-xs font-bold text-slate-700">
                          {s.averageScore.toFixed(2)}
                        </span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {overrideStudents.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 py-10 text-center">
                  <CheckCircle2 className="mx-auto h-6 w-6 text-slate-400" />
                  <p className="mt-2 text-xs font-bold text-slate-600">
                    Belum ada siswa tambahan dari cadangan
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Siswa yang dipromosikan lewat tab Otomatis atau Manual akan
                    muncul di sini agar mudah dikelola atau dibatalkan.
                  </p>
                </div>
              ) : (
                overrideStudents.map((s) => (
                  <div
                    key={s.id}
                    className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        {s.name}{" "}
                        <span className="font-mono text-[11px] font-normal text-slate-500">
                          ({s.className ?? "—"} • {s.major})
                        </span>
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {s.manualOverrideReason ?? "Tambahan dari cadangan"}
                        {s.manualOverrideBy ? ` • oleh ${s.manualOverrideBy}` : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleRevoke(s.id, s.name)}
                      disabled={isSubmitting}
                      className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-[11px] font-bold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50 sm:self-center"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Kembalikan ke Cadangan
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Tutup
          </button>

          {tab === "auto" && (
            <button
              type="button"
              onClick={() => void handleAutoSubmit()}
              disabled={isSubmitting || autoPreview.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              Lengkapi Otomatis ({autoPreview.length} Siswa)
            </button>
          )}

          {tab === "manual" && (
            <button
              type="button"
              onClick={() => void handleManualSubmit()}
              disabled={isSubmitting || selectedIds.size === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UserPlus className="h-4 w-4" />
              )}
              Tambahkan ke Eligible ({selectedIds.size} Siswa)
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
