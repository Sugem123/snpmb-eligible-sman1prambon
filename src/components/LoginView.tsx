"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  GraduationCap,
  KeyRound,
  Loader2,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
} from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import type { StorageMode } from "@/lib/db-service";

interface LoginViewProps {
  storageMode: StorageMode | null;
  onLoginSuccess: (user: SessionUser) => void;
}

interface LoginResponseBody {
  user?: SessionUser;
  error?: string;
}

interface DemoAccount {
  label: string;
  sublabel: string;
  username: string;
  password: string;
  badge: string;
  badgeStyle: string;
}

interface DemoStudentSample {
  nisn: string;
  name: string;
  className: string | null;
  major: string;
}

const DEFAULT_STAFF_DEMO_ACCOUNTS: DemoAccount[] = [
  {
    label: "Admin Sekolah",
    sublabel: "Kelola penuh, kuota & akun",
    username: "admin",
    password: "admin123",
    badge: "ADMIN",
    badgeStyle: "bg-indigo-100 text-indigo-700 border-indigo-200",
  },
  {
    label: "Panitia SNBP",
    sublabel: "Pemeringkatan, konfirmasi & koreksi",
    username: "panitia",
    password: "panitia123",
    badge: "PANITIA",
    badgeStyle: "bg-sky-100 text-sky-700 border-sky-200",
  },
];

export default function LoginView({
  storageMode,
  onLoginSuccess,
}: LoginViewProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [eligibleSample, setEligibleSample] =
    useState<DemoStudentSample | null>(null);
  const [reserveSample, setReserveSample] =
    useState<DemoStudentSample | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/demo-accounts", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            eligible?: DemoStudentSample | null;
            reserve?: DemoStudentSample | null;
          } | null
        ) => {
          if (!active || !data) return;
          if (data.eligible) setEligibleSample(data.eligible);
          if (data.reserve) setReserveSample(data.reserve);
        }
      )
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const demoAccounts = useMemo<DemoAccount[]>(() => {
    const eligNisn = eligibleSample?.nisn ?? "0086820475";
    const eligSub = eligibleSample
      ? `NISN ${eligibleSample.nisn}${eligibleSample.className ? ` • ${eligibleSample.className}` : ""}`
      : `NISN ${eligNisn}`;

    const resNisn = reserveSample?.nisn ?? "0086820475";
    const resSub = reserveSample
      ? `NISN ${reserveSample.nisn}${reserveSample.className ? ` • ${reserveSample.className}` : ""}`
      : "Memuat NISN cadangan...";

    return [
      ...DEFAULT_STAFF_DEMO_ACCOUNTS,
      {
        label: "Siswa Eligible",
        sublabel: eligSub,
        username: eligNisn,
        password: "siswa123",
        badge: "ELIGIBLE",
        badgeStyle: "bg-emerald-100 text-emerald-700 border-emerald-200",
      },
      {
        label: "Siswa Cadangan",
        sublabel: resSub,
        username: resNisn,
        password: "siswa123",
        badge: "CADANGAN",
        badgeStyle: "bg-slate-100 text-slate-700 border-slate-200",
      },
    ];
  }, [eligibleSample, reserveSample]);

  const performLogin = async (u: string, p: string) => {
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: u.trim(), password: p }),
      });

      const data = (await res.json()) as LoginResponseBody;
      if (!res.ok || !data.user) {
        setErrorMessage(
          data.error ?? "Username/NISN atau kata sandi tidak sesuai."
        );
        return;
      }

      onLoginSuccess(data.user);
    } catch {
      setErrorMessage("Tidak dapat terhubung ke server autentikasi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password || isSubmitting) return;
    await performLogin(username, password);
  };

  const handleDemoLogin = async (demo: DemoAccount) => {
    if (isSubmitting) return;
    setUsername(demo.username);
    setPassword(demo.password);
    await performLogin(demo.username, demo.password);
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 p-4 sm:p-6">
      {/* Ambient decorative glows */}
      <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-indigo-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-emerald-500/15 blur-3xl" />

      <div className="animate-modal-in relative grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-3xl border border-white/15 bg-white/95 shadow-2xl backdrop-blur-xl lg:grid-cols-12">
        {/* Left Brand & Portal Overview Panel */}
        <div className="relative flex flex-col justify-between bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-8 text-white lg:col-span-5 lg:p-10">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-500/20 text-indigo-300 ring-1 ring-indigo-400/30">
                <GraduationCap className="h-6 w-6" />
              </div>
              <div>
                <span className="inline-flex items-center rounded-full border border-indigo-400/30 bg-indigo-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-200">
                  PDSS • SNPMB 2026
                </span>
              </div>
            </div>

            <h1 className="mt-5 text-2xl font-extrabold leading-tight tracking-tight text-white">
              Sistem Penentuan Siswa Eligible SNPMB (SNBP)
            </h1>
            <p className="mt-2.5 text-xs leading-relaxed text-slate-300">
              Platform terpadu untuk pemeringkatan nilai rapor Semester 1–5,
              konfirmasi kuota sekolah, dan transparansi verifikasi nilai siswa.
            </p>

            {/* 3 Portal Highlights */}
            <div className="mt-7 space-y-3">
              <div className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-3.5">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-300">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white">
                    Portal Admin Sekolah
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-slate-300">
                    Konfigurasi akreditasi, e-Rapor PDSS, impor/ekspor data, dan
                    manajemen seluruh akun pengguna.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-3.5">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-500/20 text-sky-300">
                  <UserCheck className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white">
                    Portal Panitia SNBP
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-slate-300">
                    Kelola nilai rapor mapel, konfirmasi Terima/Tolak eligible
                    berbasis surat resmi, dan verifikasi pembetulan nilai.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-3.5">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
                  <Users className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white">Portal Siswa</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-slate-300">
                    Cek status eligible, grafik perkembangan nilai S1–S5, dan
                    ajukan pembetulan apabila terdapat selisih nilai rapor.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 flex items-center justify-between border-t border-white/10 pt-4 text-[11px] text-slate-400">
            <span>Autentikasi RBAC Aman</span>
            {storageMode && (
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-300">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    storageMode === "postgres"
                      ? "bg-emerald-400"
                      : "bg-amber-400"
                  }`}
                />
                {storageMode === "postgres"
                  ? "PostgreSQL"
                  : "Mode Simulasi Lokal"}
              </span>
            )}
          </div>
        </div>

        {/* Right Login Form & Quick Demo Access */}
        <div className="flex flex-col justify-center p-8 lg:col-span-7 lg:p-10">
          <div className="mb-6">
            <h2 className="text-xl font-extrabold tracking-tight text-slate-900">
              Masuk ke Portal SNPMB
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Gunakan username staf/panitia atau NISN (bagi siswa) beserta kata
              sandi akun Anda.
            </p>
          </div>

          {errorMessage && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-username"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Username atau NISN Siswa
              </label>
              <input
                id="login-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={`Contoh: admin, panitia, atau ${eligibleSample?.nisn ?? "0086820475"}`}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3 text-sm font-medium text-slate-900 transition placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                required
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Kata Sandi
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3 pr-10 text-sm font-medium text-slate-900 transition placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  required
                />
                <KeyRound className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting || !username.trim() || !password}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Memverifikasi Akun...
                </>
              ) : (
                <>
                  Masuk Sekarang
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {/* Akses Cepat Demo */}
          <div className="mt-7 border-t border-slate-200/80 pt-6">
            <div className="mb-3 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                Akses Cepat Demo (1-Klik)
              </span>
              <span className="text-[11px] text-slate-400">
                Langsung masuk sesuai peran
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {demoAccounts.map((demo) => (
                <button
                  key={demo.username}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void handleDemoLogin(demo)}
                  className="group flex items-center justify-between rounded-xl border border-slate-200/90 bg-slate-50/70 px-3.5 py-2.5 text-left transition hover:border-indigo-300 hover:bg-indigo-50/50 disabled:opacity-50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-800 group-hover:text-indigo-700">
                      {demo.label}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      {demo.sublabel}
                    </p>
                  </div>
                  <span
                    className={`ml-2 shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-bold ${demo.badgeStyle}`}
                  >
                    {demo.badge}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
