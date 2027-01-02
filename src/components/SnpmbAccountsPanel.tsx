"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Mail,
  Save,
  Search,
  ShieldCheck,
  User,
  Users,
  X,
} from "lucide-react";
import type {
  DashboardPayload,
  DashboardStudentDto,
  SnpmbAccountStatusValue,
  StudentSnpmbAccountDto,
} from "@/lib/db-service";

type AccountFilter = "ALL" | "FILLED" | "PERMANEN" | "EMPTY";

interface SnpmbAccountsPanelProps {
  students: DashboardStudentDto[];
  onDashboardUpdated: (updated: DashboardPayload) => void;
  onNotify: (
    type: "success" | "error" | "info",
    title: string,
    description?: string
  ) => void;
}

function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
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

export default function SnpmbAccountsPanel({
  students,
  onDashboardUpdated,
  onNotify,
}: SnpmbAccountsPanelProps) {
  const [statusFilter, setStatusFilter] = useState<AccountFilter>("ALL");
  const [classFilter, setClassFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Modal state for viewing / editing one student's SNPMB account
  const [selectedStudent, setSelectedStudent] =
    useState<DashboardStudentDto | null>(null);
  const [isLoadingModal, setIsLoadingModal] = useState(false);
  const [isSavingModal, setIsSavingModal] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [formEmail, setFormEmail] = useState("");
  const [formUsername, setFormUsername] = useState("");
  const [formPassword, setFormPassword] = useState("");
  const [formStatus, setFormStatus] =
    useState<SnpmbAccountStatusValue>("SUDAH_REGISTRASI");
  const [formNote, setFormNote] = useState("");

  const eligibleStudents = useMemo(
    () => students.filter((s) => s.status === "ELIGIBLE"),
    [students]
  );

  const summary = useMemo(() => {
    const total = eligibleStudents.length;
    const filled = eligibleStudents.filter((s) => s.hasSnpmbAccount).length;
    const permanen = eligibleStudents.filter(
      (s) => s.snpmbAccountStatus === "SIMPAN_PERMANEN"
    ).length;
    const empty = total - filled;
    return { total, filled, permanen, empty };
  }, [eligibleStudents]);

  const classes = useMemo(() => {
    const set = new Set<string>();
    for (const s of eligibleStudents) {
      set.add(s.className?.trim() || "Tanpa Kelas");
    }
    return Array.from(set).sort((a, b) =>
      a.localeCompare(b, "id", { numeric: true, sensitivity: "base" })
    );
  }, [eligibleStudents]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return eligibleStudents
      .filter((s) => {
        if (statusFilter === "FILLED" && !s.hasSnpmbAccount) return false;
        if (statusFilter === "EMPTY" && s.hasSnpmbAccount) return false;
        if (
          statusFilter === "PERMANEN" &&
          s.snpmbAccountStatus !== "SIMPAN_PERMANEN"
        ) {
          return false;
        }
        const cls = s.className?.trim() || "Tanpa Kelas";
        if (classFilter !== "ALL" && cls !== classFilter) return false;
        if (q) {
          const hay =
            `${s.name} ${s.nisn} ${cls} ${s.snpmbEmail ?? ""} ${s.snpmbUsername ?? ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const clsA = a.className?.trim() || "Tanpa Kelas";
        const clsB = b.className?.trim() || "Tanpa Kelas";
        const cmp = clsA.localeCompare(clsB, "id", {
          numeric: true,
          sensitivity: "base",
        });
        if (cmp !== 0) return cmp;
        return a.name.localeCompare(b.name, "id");
      });
  }, [eligibleStudents, statusFilter, classFilter, searchQuery]);

  const openAccountModal = async (student: DashboardStudentDto) => {
    setSelectedStudent(student);
    setShowPassword(false);
    setIsLoadingModal(true);
    setFormEmail("");
    setFormUsername("");
    setFormPassword("");
    setFormStatus("SUDAH_REGISTRASI");
    setFormNote("");

    try {
      const res = await fetch(`/api/students/${student.id}/snpmb-account`, {
        cache: "no-store",
      });
      const body = (await res.json().catch(() => ({}))) as {
        account?: StudentSnpmbAccountDto;
        error?: string;
      };
      if (!res.ok || !body.account) {
        onNotify(
          "error",
          "Gagal membuka brankas akun",
          body.error ?? "Tidak dapat memuat data akun SNPMB."
        );
        setSelectedStudent(null);
        return;
      }
      setFormEmail(body.account.email);
      setFormUsername(body.account.username);
      setFormPassword(body.account.password);
      setFormStatus(body.account.accountStatus);
      setFormNote(body.account.note);
    } catch {
      onNotify("error", "Kesalahan jaringan", "Gagal menghubungi server.");
      setSelectedStudent(null);
    } finally {
      setIsLoadingModal(false);
    }
  };

  const handleCopy = async (label: string, value: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      onNotify("success", `${label} disalin`, "Siap ditempel untuk login SNPMB.");
    } catch {
      onNotify("error", `Gagal menyalin ${label}`);
    }
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent || isSavingModal) return;
    setIsSavingModal(true);
    try {
      const res = await fetch(
        `/api/students/${selectedStudent.id}/snpmb-account`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: formEmail.trim(),
            username: formUsername.trim(),
            password: formPassword,
            accountStatus: formStatus,
            note: formNote.trim(),
          }),
        }
      );
      const body = (await res.json().catch(() => ({}))) as {
        dashboard?: DashboardPayload;
        error?: string;
      };
      if (!res.ok || !body.dashboard) {
        onNotify(
          "error",
          "Gagal menyimpan akun SNPMB",
          body.error ?? "Periksa kembali format email/data."
        );
        return;
      }
      onDashboardUpdated(body.dashboard);
      setSelectedStudent(null);
      onNotify(
        "success",
        "Data akun SNPMB diperbarui",
        `Akun SNPMB milik ${selectedStudent.name} berhasil disimpan & dienkripsi.`
      );
    } catch {
      onNotify("error", "Kesalahan jaringan", "Gagal menghubungi server.");
    } finally {
      setIsSavingModal(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">
              Total Siswa Eligible
            </span>
            <Users className="h-4 w-4 text-indigo-500" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-slate-900">
            {summary.total}
          </p>
        </div>

        <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/40 p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-indigo-700">
              Sudah Simpan Akun
            </span>
            <KeyRound className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-indigo-700">
            {summary.filled}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-700">
              Simpan Permanen
            </span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-emerald-700">
            {summary.permanen}
          </p>
        </div>

        <div className="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-800">
              Belum Isi Akun
            </span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-amber-800">
            {summary.empty}
          </p>
        </div>
      </section>

      {/* Main Table Card */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-soft">
        <div className="space-y-3 border-b border-slate-100 p-5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "ALL", label: "Semua Eligible", count: summary.total },
                  { id: "FILLED", label: "Sudah Isi", count: summary.filled },
                  {
                    id: "PERMANEN",
                    label: "Simpan Permanen",
                    count: summary.permanen,
                  },
                  { id: "EMPTY", label: "Belum Isi", count: summary.empty },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    statusFilter === tab.id
                      ? "bg-slate-900 text-white"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] ${
                      statusFilter === tab.id
                        ? "bg-white/20 text-white"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              ))}
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200">
              <ShieldCheck className="h-3.5 w-3.5" />
              Password Terenkripsi AES-256-GCM
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
            <div className="relative sm:col-span-8">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama siswa, NISN, atau email SNPMB..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-9 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div className="sm:col-span-4">
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="ALL">Semua Kelas ({summary.total})</option>
                {classes.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          {filtered.length === 0 ? (
            <div className="py-14 text-center text-xs text-slate-500">
              Tidak ada siswa Eligible yang cocok dengan filter saat ini.
            </div>
          ) : (
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="w-12 px-4 py-3 text-center">No</th>
                  <th className="px-4 py-3">Siswa Eligible</th>
                  <th className="px-4 py-3">Kelas</th>
                  <th className="px-4 py-3">Email SNPMB</th>
                  <th className="px-4 py-3 text-center">Status Akun</th>
                  <th className="px-4 py-3">Diperbarui</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((s, idx) => (
                  <tr key={s.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 text-center font-mono text-slate-400">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">{s.name}</p>
                      <p className="font-mono text-[11px] text-slate-500">
                        NISN {s.nisn}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700">
                        {s.className ?? "—"}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">
                      {s.snpmbEmail || (
                        <span className="font-sans italic text-slate-400">
                          Belum diisi
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {s.snpmbAccountStatus === "SIMPAN_PERMANEN" ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" />
                          Simpan Permanen
                        </span>
                      ) : s.hasSnpmbAccount ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
                          <KeyRound className="h-3 w-3" />
                          Tersimpan
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
                          <Clock className="h-3 w-3" />
                          Belum Isi
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[11px] text-slate-500">
                      {formatDateTime(s.snpmbAccountUpdatedAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => void openAccountModal(s)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-[11px] font-bold text-indigo-700 transition hover:bg-indigo-100"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        Lihat / Bantu Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Modal Lihat / Bantu Pulihkan Akun SNPMB Siswa */}
      {selectedStudent && (
        <div
          className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm"
          onClick={() => !isSavingModal && setSelectedStudent(null)}
        >
          <div
            className="animate-modal-in w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 bg-[#0C1B33] px-6 py-4 text-white">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#E6C88B]">
                  Brankas Akun SNPMB • {selectedStudent.className ?? "—"}
                </p>
                <h3 className="mt-0.5 text-base font-extrabold text-white">
                  {selectedStudent.name}
                </h3>
                <p className="font-mono text-xs text-slate-300">
                  NISN {selectedStudent.nisn}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                disabled={isSavingModal}
                className="rounded-lg p-1 text-slate-300 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {isLoadingModal ? (
              <div className="flex items-center justify-center py-14 text-xs font-semibold text-slate-500">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-600" />
                Mendekripsi data akun SNPMB...
              </div>
            ) : (
              <form onSubmit={handleSaveModal} className="space-y-4 p-6">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Email Akun SNPMB
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="email"
                      required
                      value={formEmail}
                      onChange={(e) => setFormEmail(e.target.value)}
                      placeholder="nama.siswa@gmail.com"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-9 pr-10 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                    />
                    {formEmail && (
                      <button
                        type="button"
                        onClick={() => void handleCopy("Email", formEmail)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                        title="Salin Email"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Username / No. Pendaftaran (Opsional)
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={formUsername}
                      onChange={(e) => setFormUsername(e.target.value)}
                      placeholder="Opsional"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-9 pr-10 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                    />
                    {formUsername && (
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopy("Username", formUsername)
                        }
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                        title="Salin Username"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Password Akun SNPMB
                  </label>
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type={showPassword ? "text" : "password"}
                      value={formPassword}
                      onChange={(e) => setFormPassword(e.target.value)}
                      placeholder="Masukkan atau lihat password tersimpan"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-9 pr-20 font-mono text-sm font-bold text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                    />
                    <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        title={showPassword ? "Sembunyikan" : "Tampilkan"}
                      >
                        {showPassword ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                      </button>
                      {formPassword && (
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopy("Password", formPassword)
                          }
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                          title="Salin Password"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Status Registrasi SNPMB
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) =>
                      setFormStatus(e.target.value as SnpmbAccountStatusValue)
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                  >
                    <option value="BELUM_DAFTAR">Belum Registrasi</option>
                    <option value="SUDAH_REGISTRASI">
                      Sudah Registrasi (Belum Simpan Permanen)
                    </option>
                    <option value="SIMPAN_PERMANEN">
                      Sudah Simpan Permanen
                    </option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Catatan (Opsional)
                  </label>
                  <input
                    type="text"
                    value={formNote}
                    onChange={(e) => setFormNote(e.target.value)}
                    placeholder="Catatan tambahan"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setSelectedStudent(null)}
                    disabled={isSavingModal}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Tutup
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingModal || !formEmail.trim()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {isSavingModal ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    Simpan Perubahan
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
