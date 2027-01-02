"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Mail,
  Save,
  ShieldCheck,
  User,
} from "lucide-react";
import type {
  SnpmbAccountStatusValue,
  StudentSnpmbAccountDto,
} from "@/lib/db-service";

interface StudentSnpmbAccountSectionProps {
  onNotify: (type: "success" | "error", text: string) => void;
  onSaved?: () => Promise<void> | void;
}

function formatDateTime(iso: string | null): string {
  if (!iso) return "Belum pernah disimpan";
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

export default function StudentSnpmbAccountSection({
  onNotify,
  onSaved,
}: StudentSnpmbAccountSectionProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [accountStatus, setAccountStatus] =
    useState<SnpmbAccountStatusValue>("SUDAH_REGISTRASI");
  const [note, setNote] = useState("");
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  const loadAccount = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/student/snpmb-account", {
        cache: "no-store",
      });
      const body = (await res.json().catch(() => ({}))) as {
        account?: StudentSnpmbAccountDto;
        error?: string;
      };
      if (!res.ok || !body.account) {
        throw new Error(body.error ?? "Gagal memuat data akun SNPMB.");
      }
      setEmail(body.account.email);
      setUsername(body.account.username);
      setPassword(body.account.password);
      setAccountStatus(body.account.accountStatus);
      setNote(body.account.note);
      setUpdatedAt(body.account.updatedAt);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "Gagal memuat data akun SNPMB."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAccount();
  }, [loadAccount]);

  const handleCopy = async (label: string, value: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      onNotify("success", `${label} berhasil disalin ke clipboard.`);
    } catch {
      onNotify("error", `Gagal menyalin ${label}.`);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    try {
      const res = await fetch("/api/student/snpmb-account", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          username: username.trim(),
          password,
          accountStatus,
          note: note.trim(),
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        account?: StudentSnpmbAccountDto;
        error?: string;
      };
      if (!res.ok || !body.account) {
        onNotify("error", body.error ?? "Gagal menyimpan data akun SNPMB.");
        return;
      }
      setUpdatedAt(body.account.updatedAt);
      onNotify(
        "success",
        "Data akun SNPMB berhasil disimpan & dienkripsi dengan aman."
      );
      await onSaved?.();
    } catch {
      onNotify("error", "Gagal menghubungi server.");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-16 text-xs font-semibold text-slate-500 shadow-soft">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-600" />
        Memuat Brankas Akun SNPMB Anda...
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-white px-6 py-14 text-center shadow-soft">
        <AlertTriangle className="h-7 w-7 text-rose-500" />
        <p className="mt-2 text-sm font-bold text-slate-900">
          Tidak Dapat Membuka Brankas Akun SNPMB
        </p>
        <p className="mt-1 text-xs text-slate-500">{loadError}</p>
      </div>
    );
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-soft">
      {/* Header */}
      <div className="border-b border-slate-100 bg-gradient-to-r from-[#0C1B33] to-[#15305B] px-6 py-5 text-white">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-[#E6C88B] ring-1 ring-white/20">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold tracking-tight text-white">
                Brankas Akun Portal SNPMB (SNBP)
              </h2>
              <p className="mt-0.5 text-xs text-slate-300">
                Simpan catatan email & kata sandi akun{" "}
                <span className="font-mono text-[#E6C88B]">
                  portal-snpmb.bppp.kemdikbud.go.id
                </span>{" "}
                agar tidak lupa saat pendaftaran.
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/20 px-3 py-1 text-[11px] font-bold text-emerald-200">
            <ShieldCheck className="h-3.5 w-3.5" />
            Terenkripsi AES-256-GCM
          </span>
        </div>
      </div>

      {/* Security Notice */}
      <div className="border-b border-slate-100 bg-indigo-50/60 px-6 py-3 text-xs text-slate-700">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
          <p className="leading-relaxed">
            Kata sandi akun SNPMB Anda <strong>dienkripsi otomatis</strong> di
            server dan hanya dapat diakses oleh <strong>Anda sendiri</strong>{" "}
            serta <strong>Admin/Panitia SNBP sekolah</strong> untuk membantu
            pemulihan apabila Anda lupa saat proses pendaftaran.
          </p>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-5 p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="snpmb-email"
              className="mb-1.5 block text-xs font-bold text-slate-700"
            >
              Email Akun SNPMB <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="snpmb-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama.siswa@gmail.com"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-10 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              {email && (
                <button
                  type="button"
                  onClick={() => void handleCopy("Email SNPMB", email)}
                  title="Salin email"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="snpmb-username"
              className="mb-1.5 block text-xs font-bold text-slate-700"
            >
              Username / No. Pendaftaran{" "}
              <span className="font-normal text-slate-400">(Opsional)</span>
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="snpmb-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Opsional (mis. No. Registrasi / NISN)"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-10 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              {username && (
                <button
                  type="button"
                  onClick={() => void handleCopy("Username SNPMB", username)}
                  title="Salin username"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="snpmb-password"
              className="mb-1.5 block text-xs font-bold text-slate-700"
            >
              Password Akun SNPMB
            </label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="snpmb-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password akun portal SNPMB Anda"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-20 font-mono text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  title={showPassword ? "Sembunyikan" : "Tampilkan"}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  {showPassword ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                </button>
                {password && (
                  <button
                    type="button"
                    onClick={() => void handleCopy("Password SNPMB", password)}
                    title="Salin password"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="snpmb-status"
              className="mb-1.5 block text-xs font-bold text-slate-700"
            >
              Status Akun SNPMB
            </label>
            <select
              id="snpmb-status"
              value={accountStatus}
              onChange={(e) =>
                setAccountStatus(e.target.value as SnpmbAccountStatusValue)
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="BELUM_DAFTAR">Belum Registrasi Akun SNPMB</option>
              <option value="SUDAH_REGISTRASI">
                Sudah Registrasi Akun (Belum Simpan Permanen)
              </option>
              <option value="SIMPAN_PERMANEN">
                Sudah Simpan Permanen Akun SNPMB
              </option>
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="snpmb-note"
            className="mb-1.5 block text-xs font-bold text-slate-700"
          >
            Catatan Tambahan{" "}
            <span className="font-normal text-slate-400">(Opsional)</span>
          </label>
          <input
            id="snpmb-note"
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Contoh: Email pemulihan di HP orang tua / Sudah cetak bukti permanen"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div className="flex flex-col justify-between gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span>Terakhir diperbarui: {formatDateTime(updatedAt)}</span>
          </div>

          <button
            type="submit"
            disabled={isSaving || !email.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {isSaving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Menyimpan & Mengenkripsi...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                Simpan Data Akun SNPMB
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
