"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  ShieldCheck,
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

interface PublicStats {
  schoolName: string;
  npsn: string;
  academicYear: string;
  activeSemesters: number;
  classCount: number;
  totalStudents: number;
  finalizedCount: number;
}

export default function LoginView({
  storageMode,
  onLoginSuccess,
}: LoginViewProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [stats, setStats] = useState<PublicStats | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/ceknilai", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            school?: {
              name: string;
              npsn: string;
              academicYear: string;
              activeSemesters: number;
            };
            classes?: string[];
            students?: { gradesFinalized?: boolean }[];
          } | null
        ) => {
          if (!active || !data?.school || !Array.isArray(data.students)) return;
          const totalStudents = data.students.length;
          const finalizedCount = data.students.filter(
            (s) => s.gradesFinalized
          ).length;
          setStats({
            schoolName: data.school.name,
            npsn: data.school.npsn,
            academicYear: data.school.academicYear,
            activeSemesters: data.school.activeSemesters,
            classCount: data.classes?.length ?? 0,
            totalStudents,
            finalizedCount,
          });
        }
      )
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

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

  const finalizedPct =
    stats && stats.totalStudents > 0
      ? Math.round((stats.finalizedCount / stats.totalStudents) * 100)
      : 0;

  return (
    <div className="min-h-screen bg-[#F7F9FC] text-[#0C1B33]">
      <div className="animate-fade-in grid min-h-screen grid-cols-1 lg:grid-cols-12">
        {/* LEFT EDITORIAL CANVAS */}
        <section className="relative flex flex-col justify-between overflow-hidden px-6 py-8 sm:px-10 lg:col-span-7 lg:px-14 lg:py-12 xl:px-20">
          {/* Subtle architectural blueprint grid */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.45]"
            style={{
              backgroundImage:
                "linear-gradient(to right, rgba(12, 27, 51, 0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(12, 27, 51, 0.04) 1px, transparent 1px)",
              backgroundSize: "48px 48px",
            }}
          />

          {/* Top Institutional Header */}
          <header className="relative flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/90 pb-5">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white p-1.5 shadow-sm ring-1 ring-slate-200/80">
                <img
                  src="/logo-smapra.png"
                  alt="Logo SMA Negeri 1 Prambon"
                  className="h-full w-full object-contain"
                />
              </div>
              <div>
                <p className="text-sm font-bold tracking-tight text-[#0C1B33]">
                  {stats?.schoolName ?? "SMA Negeri 1 Prambon"}
                </p>
                <p className="text-xs text-slate-500">
                  {stats
                    ? `NPSN ${stats.npsn}, Tahun Ajaran ${stats.academicYear}`
                    : "Portal Resmi PDSS dan SNPMB"}
                </p>
              </div>
            </div>

            <Link
              href="/ceknilai"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#0C1B33] shadow-sm transition hover:border-[#0C1B33] hover:bg-slate-50"
            >
              <BookOpen className="h-3.5 w-3.5 text-[#15305B]" />
              Cek Nilai Tanpa Login
              <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
            </Link>
          </header>

          {/* Main Editorial Hero */}
          <div className="relative my-10 max-w-2xl lg:my-12">
            {/* Restrained brass rule */}
            <div className="mb-6 flex items-center gap-3">
              <span className="h-[2px] w-10 bg-[#B8893A]" />
              <span className="text-xs font-semibold text-[#8C6523]">
                Seleksi Nasional Berdasarkan Prestasi 2026
              </span>
            </div>

            <h1 className="font-serif text-4xl font-semibold leading-[1.12] tracking-[-0.02em] text-[#0C1B33] sm:text-5xl xl:text-[3.35rem]">
              Verifikasi Nilai Rapor dan Pemeringkatan Siswa Eligible
            </h1>

            <p className="mt-5 max-w-[60ch] text-[15px] leading-relaxed text-slate-600">
              Portal resmi untuk memeriksa kesesuaian nilai rapor Semester 1
              sampai {stats?.activeSemesters ?? 5}, mengajukan pembetulan
              berbasis bukti scan rapor, serta memantau progres finalisasi
              kelas secara transparan.
            </p>

            {/* Live Verification Progress Block (real production data) */}
            {stats && stats.totalStudents > 0 && (
              <div className="mt-8 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-slate-500">
                      Progres verifikasi nilai Kelas XII saat ini
                    </p>
                    <p className="mt-1 flex items-baseline gap-2">
                      <span className="font-serif text-3xl font-semibold tabular-nums text-[#0C1B33]">
                        {stats.finalizedCount}
                      </span>
                      <span className="text-sm font-medium text-slate-500">
                        dari {stats.totalStudents} siswa ({stats.classCount}{" "}
                        kelas) telah memfinalisasi nilai
                      </span>
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 font-mono text-xs font-bold tabular-nums text-teal-800 ring-1 ring-teal-200/80">
                    <CheckCircle2 className="h-3.5 w-3.5 text-teal-700" />
                    {finalizedPct}% selesai
                  </span>
                </div>

                <div className="mt-3.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#0F766E] transition-all duration-500"
                    style={{ width: `${finalizedPct}%` }}
                  />
                </div>
              </div>
            )}

            {/* True 3-Step Sequential Student Flow */}
            <div className="mt-9">
              <h2 className="text-xs font-bold text-slate-500">
                Alur verifikasi nilai untuk siswa
              </h2>
              <ol className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <li className="border-t-2 border-[#0C1B33] pt-3">
                  <span className="font-mono text-xs font-bold text-[#B8893A]">
                    01
                  </span>
                  <p className="mt-1 text-sm font-bold text-[#0C1B33]">
                    Cocokkan nilai rapor
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Masuk dengan NISN lalu periksa nilai tiap mata pelajaran
                    Semester 1–{stats?.activeSemesters ?? 5} sesuai buku rapor
                    asli.
                  </p>
                </li>

                <li className="border-t-2 border-slate-300 pt-3">
                  <span className="font-mono text-xs font-bold text-[#B8893A]">
                    02
                  </span>
                  <p className="mt-1 text-sm font-bold text-[#0C1B33]">
                    Ajukan pembetulan
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Jika terdapat selisih, kirim usulan perbaikan beserta
                    lampiran scan atau foto halaman rapor (PDF/JPG).
                  </p>
                </li>

                <li className="border-t-2 border-slate-300 pt-3">
                  <span className="font-mono text-xs font-bold text-[#B8893A]">
                    03
                  </span>
                  <p className="mt-1 text-sm font-bold text-[#0C1B33]">
                    Finalisasi dan kunci
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Apabila seluruh nilai sudah benar, tekan Finalisasi untuk
                    mengunci data rapor Anda.
                  </p>
                </li>
              </ol>
            </div>
          </div>

          {/* Subtle Editorial Footer */}
          <footer className="relative flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/90 pt-4 text-xs text-slate-500">
            <span>Panitia SNBP {stats?.schoolName ?? "SMA Negeri 1 Prambon"}</span>
            {storageMode && (
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-500">
                <span
                  className={`h-2 w-2 rounded-full ${
                    storageMode === "postgres"
                      ? "bg-teal-600"
                      : "bg-amber-500"
                  }`}
                />
                {storageMode === "postgres"
                  ? "Basis data terhubung"
                  : "Mode simulasi lokal"}
              </span>
            )}
          </footer>
        </section>

        {/* RIGHT SIGN-IN SANCTUARY PANEL */}
        <aside className="relative flex flex-col justify-center bg-[#0C1B33] px-6 py-10 text-white sm:px-10 lg:col-span-5 lg:px-12 xl:px-16">
          {/* Thin top brass accent line on mobile, left hairline on desktop */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 hidden w-px bg-gradient-to-b from-transparent via-[#B8893A]/50 to-transparent lg:block"
          />

          <div className="mx-auto w-full max-w-md">
            <div className="mb-8">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-[#E6C88B]">
                <Lock className="h-3.5 w-3.5" />
                Akses Portal Terverifikasi
              </div>
              <h2 className="mt-4 font-serif text-3xl font-semibold tracking-tight text-white">
                Masuk ke akun Anda
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Siswa masuk menggunakan NISN dan kata sandi. Admin sekolah dan
                Panitia SNBP masuk dengan username staf.
              </p>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="mb-6 flex items-start gap-2.5 rounded-xl border border-rose-400/30 bg-rose-500/15 px-4 py-3 text-xs font-medium text-rose-100"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label
                  htmlFor="login-username"
                  className="mb-2 block text-xs font-semibold text-slate-200"
                >
                  NISN Siswa atau Username Staf
                </label>
                <input
                  id="login-username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Masukkan 10 digit NISN atau username"
                  className="w-full rounded-xl border border-white/15 bg-white/[0.07] px-4 py-3.5 text-sm font-medium text-white transition placeholder:text-slate-400 focus:border-[#E6C88B] focus:bg-white/[0.11] focus:outline-none focus:ring-2 focus:ring-[#E6C88B]/25"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="mb-2 block text-xs font-semibold text-slate-200"
                >
                  Kata Sandi
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi akun"
                    className="w-full rounded-xl border border-white/15 bg-white/[0.07] px-4 py-3.5 pr-11 text-sm font-medium text-white transition placeholder:text-slate-400 focus:border-[#E6C88B] focus:bg-white/[0.11] focus:outline-none focus:ring-2 focus:ring-[#E6C88B]/25"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword
                        ? "Sembunyikan kata sandi"
                        : "Tampilkan kata sandi"
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || !username.trim() || !password}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#E6C88B] px-5 py-3.5 text-sm font-bold text-[#0C1B33] shadow-sm transition hover:bg-[#f0d6a0] focus:outline-none focus:ring-2 focus:ring-[#E6C88B]/50 disabled:cursor-not-allowed disabled:bg-white/15 disabled:text-slate-400"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Memverifikasi akun...
                  </>
                ) : (
                  "Masuk ke Portal"
                )}
              </button>
            </form>

            {/* Public Quick Access Divider */}
            <div className="mt-8 border-t border-white/10 pt-6">
              <p className="text-xs font-semibold text-slate-300">
                Ingin melihat nilai rapor atau memantau kelas tanpa login?
              </p>
              <Link
                href="/ceknilai"
                className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-white/15 bg-white/[0.05] px-4 py-3.5 transition hover:border-[#E6C88B]/60 hover:bg-white/[0.09]"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#15305B] text-[#E6C88B]">
                    <BookOpen className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white">
                      Buka Halaman Cek Nilai & Pantau Kelas
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-300">
                      Hanya lihat untuk siswa dan Wali Kelas. Perubahan nilai
                      tetap melalui login.
                    </p>
                  </div>
                </div>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-[#E6C88B]" />
              </Link>
            </div>

            <div className="mt-7 flex items-center gap-2 text-[11px] text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#E6C88B]" />
              <span>
                Dilindungi autentikasi berbasis peran (Siswa, Panitia, Admin).
              </span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
