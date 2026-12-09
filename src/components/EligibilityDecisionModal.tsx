"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  UserCheck,
  X,
  XCircle,
} from "lucide-react";
import type { DashboardStudentDto } from "@/lib/db-service";
import type { EligibilityDecision } from "@/lib/eligibility";

interface EligibilityDecisionModalProps {
  student: DashboardStudentDto;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (
    studentId: string,
    decision: EligibilityDecision,
    reason: string
  ) => Promise<void>;
}

export default function EligibilityDecisionModal({
  student,
  isSubmitting,
  onClose,
  onSubmit,
}: EligibilityDecisionModalProps) {
  const [decision, setDecision] = useState<EligibilityDecision>(
    student.eligibilityDecision
  );
  const [reason, setReason] = useState(student.decisionReason ?? "");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    await onSubmit(student.id, decision, reason.trim());
  };

  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
      onClick={() => !isSubmitting && onClose()}
    >
      <div
        className="animate-modal-in w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-premium"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 bg-slate-900 px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/30">
              <UserCheck className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold tracking-tight">
                Konfirmasi Terima / Tolak Eligible
              </h3>
              <p className="text-xs text-slate-300">
                <span className="font-semibold text-white">{student.name}</span>{" "}
                • NISN{" "}
                <span className="font-mono tabular-nums text-indigo-200">
                  {student.nisn}
                </span>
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

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div className="space-y-2.5">
            <p className="text-xs font-bold text-slate-700">
              Pilih Status Konfirmasi Resmi Siswa:
            </p>

            {/* ACCEPTED */}
            <button
              type="button"
              onClick={() => setDecision("ACCEPTED")}
              className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                decision === "ACCEPTED"
                  ? "border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-500/20"
                  : "border-slate-200 bg-white hover:bg-slate-50"
              }`}
            >
              <CheckCircle2
                className={`mt-0.5 h-5 w-5 shrink-0 ${
                  decision === "ACCEPTED" ? "text-emerald-600" : "text-slate-400"
                }`}
              />
              <div>
                <p className="text-xs font-bold text-slate-900">
                  Terima Eligible (ACCEPTED)
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Siswa bersedia mengikuti seleksi SNBP dan menempati kursi
                  kuota sekolah.
                </p>
              </div>
            </button>

            {/* DECLINED */}
            <button
              type="button"
              onClick={() => setDecision("DECLINED")}
              className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                decision === "DECLINED"
                  ? "border-rose-500 bg-rose-50/70 ring-2 ring-rose-500/20"
                  : "border-slate-200 bg-white hover:bg-slate-50"
              }`}
            >
              <XCircle
                className={`mt-0.5 h-5 w-5 shrink-0 ${
                  decision === "DECLINED" ? "text-rose-600" : "text-slate-400"
                }`}
              />
              <div>
                <p className="text-xs font-bold text-slate-900">
                  Tolak / Mengundurkan Diri (DECLINED)
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Siswa tidak mengambil hak eligible berdasarkan surat
                  pernyataan resmi.
                </p>
              </div>
            </button>

            {/* PENDING */}
            <button
              type="button"
              onClick={() => setDecision("PENDING")}
              className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                decision === "PENDING"
                  ? "border-indigo-500 bg-indigo-50/70 ring-2 ring-indigo-500/20"
                  : "border-slate-200 bg-white hover:bg-slate-50"
              }`}
            >
              <Clock
                className={`mt-0.5 h-5 w-5 shrink-0 ${
                  decision === "PENDING" ? "text-indigo-600" : "text-slate-400"
                }`}
              />
              <div>
                <p className="text-xs font-bold text-slate-900">
                  Reset Menunggu Konfirmasi (PENDING)
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Kembalikan ke daftar aktif pemeringkatan sementara menunggu
                  surat konfirmasi.
                </p>
              </div>
            </button>
          </div>

          {decision === "DECLINED" && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>
                Menandai siswa sebagai <strong>Menolak</strong> akan otomatis
                membebaskan <strong>1 kursi kuota</strong> dan menaikkan siswa
                cadangan peringkat berikutnya menjadi <strong>Eligible</strong>.
              </span>
            </div>
          )}

          {/* Optional Reason */}
          <div>
            <label
              htmlFor="decision-reason"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Alasan / Catatan Resmi (Opsional)
            </label>
            <textarea
              id="decision-reason"
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Contoh: Memilih jalur SNBT / Sekolah Kedinasan / Kuliah Luar Negeri"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          {student.decisionUpdatedBy && (
            <p className="text-[11px] text-slate-400">
              Terakhir diperbarui oleh{" "}
              <span className="font-semibold text-slate-600">
                {student.decisionUpdatedBy}
              </span>
            </p>
          )}

          {/* Footer */}
          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition disabled:opacity-60 ${
                decision === "DECLINED"
                  ? "bg-rose-600 hover:bg-rose-700"
                  : decision === "ACCEPTED"
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : "bg-indigo-600 hover:bg-indigo-700"
              }`}
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              Simpan Konfirmasi
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
