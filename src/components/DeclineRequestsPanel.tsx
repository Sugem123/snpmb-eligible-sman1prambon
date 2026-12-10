"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  UserMinus,
  XCircle,
} from "lucide-react";
import type {
  DashboardPayload,
  EligibilityDeclineRequestDto,
} from "@/lib/db-service";

type DeclineFilter = "ALL" | "PENDING" | "APPROVED" | "REJECTED";

interface DeclineRequestsPanelProps {
  onDashboardUpdated: (dashboard: DashboardPayload) => void;
  onNotify: (
    type: "success" | "error" | "info",
    title: string,
    description?: string
  ) => void;
}

interface DeclineListResponse {
  requests: EligibilityDeclineRequestDto[];
}

interface ReviewDeclineResponse {
  request: EligibilityDeclineRequestDto;
  dashboard: DashboardPayload;
}

function formatDateTime(iso: string): string {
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

export default function DeclineRequestsPanel({
  onDashboardUpdated,
  onNotify,
}: DeclineRequestsPanelProps) {
  const [requests, setRequests] = useState<EligibilityDeclineRequestDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<DeclineFilter>("ALL");
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [processingId, setProcessingId] = useState<string | null>(null);

  const loadRequests = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/decline-requests", { cache: "no-store" });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(
          body.error ?? "Gagal memuat daftar pengajuan penolakan eligible."
        );
      }
      const data = (await res.json()) as DeclineListResponse;
      setRequests(data.requests);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menghubungi server."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const r of requests) {
      if (r.status === "PENDING") pending++;
      else if (r.status === "APPROVED") approved++;
      else rejected++;
    }
    return {
      ALL: requests.length,
      PENDING: pending,
      APPROVED: approved,
      REJECTED: rejected,
    };
  }, [requests]);

  const filtered = useMemo(() => {
    if (activeFilter === "ALL") return requests;
    return requests.filter((r) => r.status === activeFilter);
  }, [requests, activeFilter]);

  const handleReview = async (
    item: EligibilityDeclineRequestDto,
    status: "APPROVED" | "REJECTED"
  ) => {
    if (processingId) return;
    setProcessingId(item.id);
    try {
      const res = await fetch(`/api/decline-requests/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          reviewNote: notesById[item.id]?.trim() || undefined,
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(
          body.error ?? "Gagal memproses verifikasi pengajuan penolakan."
        );
      }
      const result = (await res.json()) as ReviewDeclineResponse;
      setRequests((prev) =>
        prev.map((r) => (r.id === item.id ? result.request : r))
      );
      onDashboardUpdated(result.dashboard);
      if (status === "APPROVED") {
        onNotify(
          "success",
          "Penolakan Eligible Disetujui",
          `${item.studentName} dikeluarkan dari daftar Eligible dan kuota otomatis dialihkan ke kandidat cadangan berikutnya.`
        );
      } else {
        onNotify(
          "info",
          "Pengajuan Penolakan Ditolak",
          `${item.studentName} tetap berstatus Eligible SNBP.`
        );
      }
    } catch (err) {
      onNotify(
        "error",
        "Gagal Memproses Verifikasi",
        err instanceof Error ? err.message : "Terjadi kesalahan."
      );
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-soft">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 ring-1 ring-rose-200/70">
            <UserMinus className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Verifikasi Pengajuan Tolak Eligible dari Siswa
            </h2>
            <p className="text-xs text-slate-500">
              Siswa yang mengajukan tolak eligible tetap berstatus{" "}
              <strong>Eligible</strong> sampai Panitia/Admin menyetujui di sini.
              Jika disetujui, kuota otomatis dialihkan ke cadangan berikutnya.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadRequests()}
          disabled={isLoading}
          className="inline-flex items-center gap-1.5 self-start rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 sm:self-center"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
          Muat Ulang
        </button>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50/60 px-5 py-3 sm:px-6">
        {(
          [
            { key: "ALL", label: "Semua" },
            { key: "PENDING", label: "Menunggu Verifikasi" },
            { key: "APPROVED", label: "Disetujui (Keluar Eligible)" },
            { key: "REJECTED", label: "Ditolak (Tetap Eligible)" },
          ] as const
        ).map((tab) => {
          const active = activeFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveFilter(tab.key)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? "bg-slate-900 text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                  active
                    ? "bg-white/20 text-white"
                    : tab.key === "PENDING" && counts.PENDING > 0
                    ? "bg-rose-100 text-rose-700"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {counts[tab.key]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Body */}
      <div className="p-5 sm:p-6">
        {isLoading ? (
          <div className="flex items-center justify-center py-12 text-xs text-slate-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-600" />
            Memuat daftar pengajuan penolakan eligible...
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-rose-200 bg-rose-50/50 py-10 text-center">
            <AlertTriangle className="h-6 w-6 text-rose-500" />
            <p className="mt-2 text-xs font-semibold text-rose-700">{error}</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 py-12 text-center">
            <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-500" />
            <p className="mt-2 text-sm font-bold text-slate-700">
              Tidak ada pengajuan penolakan eligible
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {activeFilter === "PENDING"
                ? "Semua pengajuan penolakan dari siswa telah diverifikasi."
                : "Belum ada siswa yang mengajukan penolakan hak eligible."}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((item) => {
              const isPending = item.status === "PENDING";
              const isBusy = processingId === item.id;
              return (
                <div
                  key={item.id}
                  className={`rounded-2xl border p-4 transition sm:p-5 ${
                    isPending
                      ? "border-rose-200/80 bg-rose-50/30"
                      : item.status === "APPROVED"
                      ? "border-slate-200 bg-slate-50/50"
                      : "border-emerald-200/70 bg-emerald-50/20"
                  }`}
                >
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-extrabold text-slate-900">
                          {item.studentName}
                        </h3>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-600">
                          NISN {item.studentNisn}
                        </span>
                        {item.studentClassName && (
                          <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-bold text-indigo-700">
                            {item.studentClassName}
                          </span>
                        )}
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                          {item.studentMajor}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500">
                        Diajukan pada {formatDateTime(item.createdAt)}
                      </p>
                    </div>

                    <span
                      className={`inline-flex shrink-0 items-center gap-1.5 self-start rounded-full px-3 py-1 text-[11px] font-bold ${
                        isPending
                          ? "bg-amber-100 text-amber-800 ring-1 ring-amber-300/70"
                          : item.status === "APPROVED"
                          ? "bg-rose-100 text-rose-800 ring-1 ring-rose-300/70"
                          : "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300/70"
                      }`}
                    >
                      {isPending ? (
                        <>
                          <Clock className="h-3.5 w-3.5" />
                          Menunggu Verifikasi (Masih Eligible)
                        </>
                      ) : item.status === "APPROVED" ? (
                        <>
                          <XCircle className="h-3.5 w-3.5" />
                          Disetujui — Keluar dari Eligible
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Pengajuan Ditolak — Tetap Eligible
                        </>
                      )}
                    </span>
                  </div>

                  {/* Reason box */}
                  <div className="mt-3 rounded-xl border border-slate-200/80 bg-white px-4 py-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Alasan Pengajuan Siswa
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-700">
                      {item.reason}
                    </p>
                  </div>

                  {/* Action or Review Summary */}
                  {isPending ? (
                    <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
                      <div className="flex-1">
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                          Catatan Panitia (Opsional)
                        </label>
                        <input
                          type="text"
                          value={notesById[item.id] ?? ""}
                          onChange={(e) =>
                            setNotesById((prev) => ({
                              ...prev,
                              [item.id]: e.target.value,
                            }))
                          }
                          placeholder="Contoh: Surat pernyataan bermeterai telah diterima / Ditolak karena belum ada konfirmasi orang tua."
                          className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                          disabled={isBusy}
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleReview(item, "REJECTED")}
                          disabled={isBusy}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                          Tolak Pengajuan (Tetap Eligible)
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleReview(item, "APPROVED")}
                          disabled={isBusy}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <XCircle className="h-3.5 w-3.5" />
                          )}
                          Setujui Tolak (Keluarkan dari Eligible)
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span>
                        Diverifikasi oleh{" "}
                        <strong className="text-slate-700">
                          {item.reviewedBy ?? "Panitia"}
                        </strong>
                        {item.reviewedAt
                          ? ` • ${formatDateTime(item.reviewedAt)}`
                          : ""}
                      </span>
                      {item.reviewNote && (
                        <span className="rounded-lg bg-white px-2.5 py-1 text-slate-600 ring-1 ring-slate-200">
                          Catatan: {item.reviewNote}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
