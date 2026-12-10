"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Loader2,
  UserPlus,
  X,
  XCircle,
} from "lucide-react";
import type { CreateStudentInput } from "@/lib/db-service";
import { isValidNisnFormat } from "@/lib/eligibility";

interface AddStudentModalProps {
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (
    input: CreateStudentInput,
    openEditorAfter: boolean
  ) => Promise<void>;
}

const MAJOR_OPTIONS = [
  "Peminatan 1",
  "Peminatan 2",
  "Peminatan 3",
  "Peminatan 4",
  "MIPA",
  "IPS",
  "Bahasa",
];

export default function AddStudentModal({
  isSubmitting,
  onClose,
  onSubmit,
}: AddStudentModalProps) {
  const [nisn, setNisn] = useState("");
  const [nis, setNis] = useState("");
  const [name, setName] = useState("");
  const [className, setClassName] = useState("");
  const [parentName, setParentName] = useState("");
  const [major, setMajor] = useState("Peminatan 1");
  const [hasValidNisn, setHasValidNisn] = useState(true);
  const [hasTkaScore, setHasTkaScore] = useState(true);
  const [openEditorAfter, setOpenEditorAfter] = useState(true);

  const nisnFormatOk = isValidNisnFormat(nisn);
  const canSubmit = nisn.trim().length >= 4 && name.trim().length >= 2 && !isSubmitting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    await onSubmit(
      {
        nisn: nisn.trim(),
        nis: nis.trim() || null,
        name: name.trim(),
        className: className.trim() || null,
        parentName: parentName.trim() || null,
        major: major.trim() || "Peminatan 1",
        hasValidNisn,
        hasTkaScore,
      },
      openEditorAfter
    );
  };

  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="animate-modal-in w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-premium"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 bg-slate-900 px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-300 ring-1 ring-indigo-400/30">
              <UserPlus className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold tracking-tight">
                Tambah Siswa Kelas XII
              </h3>
              <p className="text-xs text-slate-300">
                Daftarkan kandidat baru ke dalam sistem pemeringkatan SNBP.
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
          {/* NISN */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="add-nisn"
                className="text-xs font-semibold text-slate-700"
              >
                NISN
              </label>
              {nisn.length > 0 && (
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                    nisnFormatOk ? "text-emerald-600" : "text-amber-600"
                  }`}
                >
                  {nisnFormatOk ? (
                    <>
                      <CheckCircle2 className="h-3 w-3" />
                      Format valid (8–10 digit)
                    </>
                  ) : (
                    <>
                      <XCircle className="h-3 w-3" />
                      Standar SNPMB: 8–10 digit angka
                    </>
                  )}
                </span>
              )}
            </div>
            <input
              id="add-nisn"
              type="text"
              value={nisn}
              onChange={(e) => setNisn(e.target.value)}
              placeholder="Contoh: 0081234599"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 font-mono text-sm font-medium tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              required
            />
          </div>

          {/* Nama */}
          <div>
            <label
              htmlFor="add-name"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Nama Lengkap Siswa
            </label>
            <input
              id="add-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Aulia Rahma Putri"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              required
            />
          </div>

          {/* Peminatan & Kelas */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="add-major"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Kelompok Peminatan
              </label>
              <select
                id="add-major"
                value={major}
                onChange={(e) => setMajor(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                {MAJOR_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="add-class"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Kelas (Opsional)
              </label>
              <input
                id="add-class"
                type="text"
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                placeholder="Contoh: XII 1"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 font-mono text-sm font-medium text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          {/* NIS & Orang Tua */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="add-nis"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                NIS (Opsional)
              </label>
              <input
                id="add-nis"
                type="text"
                value={nis}
                onChange={(e) => setNis(e.target.value)}
                placeholder="Contoh: 12345"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 font-mono text-sm font-medium tabular-nums text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="add-parent"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Nama Orang Tua (Opsional)
              </label>
              <input
                id="add-parent"
                type="text"
                value={parentName}
                onChange={(e) => setParentName(e.target.value)}
                placeholder="Contoh: Budi Santoso"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          {/* Admin flags */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-3 transition hover:bg-slate-50">
              <input
                type="checkbox"
                checked={hasValidNisn}
                onChange={(e) => setHasValidNisn(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <div>
                <p className="text-xs font-bold text-slate-800">NISN Valid</p>
                <p className="text-[11px] text-slate-500">
                  Terverifikasi Dapodik
                </p>
              </div>
            </label>

            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-3 transition hover:bg-slate-50">
              <input
                type="checkbox"
                checked={hasTkaScore}
                onChange={(e) => setHasTkaScore(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <div>
                <p className="text-xs font-bold text-slate-800">Nilai TKA</p>
                <p className="text-[11px] text-slate-500">
                  Tersedia di sistem
                </p>
              </div>
            </label>
          </div>

          {/* Option to immediately open Grade Editor */}
          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-indigo-100 bg-indigo-50/50 px-3.5 py-2.5 text-xs font-medium text-indigo-800">
            <input
              type="checkbox"
              checked={openEditorAfter}
              onChange={(e) => setOpenEditorAfter(e.target.checked)}
              className="h-4 w-4 rounded border-indigo-300 text-indigo-600 focus:ring-indigo-500"
            />
            Langsung buka Editor Nilai Rapor Mapel setelah siswa ditambahkan
          </label>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UserPlus className="h-4 w-4" />
              )}
              Tambahkan Siswa
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
