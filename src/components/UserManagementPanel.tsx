"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  KeyRound,
  Loader2,
  Power,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import type { UserRole } from "@/lib/auth";
import type { DashboardStudentDto, UserDto } from "@/lib/db-service";

type RoleFilter = "ALL" | UserRole;

interface UserManagementPanelProps {
  currentUserId: string;
  students: DashboardStudentDto[];
  onNotify: (
    type: "success" | "error" | "info",
    title: string,
    description?: string
  ) => void;
}

interface UsersListResponse {
  users: UserDto[];
}

interface SingleUserResponse {
  user: UserDto;
  error?: string;
}

function RoleBadge({ role }: { role: UserRole }) {
  if (role === "ADMIN") {
    return (
      <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
        ADMIN
      </span>
    );
  }
  if (role === "PANITIA") {
    return (
      <span className="inline-flex items-center rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-bold text-sky-700">
        PANITIA
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
      SISWA
    </span>
  );
}

export default function UserManagementPanel({
  currentUserId,
  students,
  onNotify,
}: UserManagementPanelProps) {
  const [users, setUsers] = useState<UserDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  // Create Account Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newUsername, setNewUsername] = useState("");
  const [newName, setNewName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<UserRole>("PANITIA");
  const [newStudentId, setNewStudentId] = useState<string>("");
  const [isCreating, setIsCreating] = useState(false);

  // Edit / Reset Password Modal
  const [editingUser, setEditingUser] = useState<UserDto | null>(null);
  const [editRole, setEditRole] = useState<UserRole>("PANITIA");
  const [editPassword, setEditPassword] = useState("");
  const [editName, setEditName] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/users", { cache: "no-store" });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Gagal memuat daftar akun.");
      }
      const data = (await res.json()) as UsersListResponse;
      setUsers(data.users);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menghubungi server."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const roleCounts = useMemo(() => {
    let admin = 0;
    let panitia = 0;
    let siswa = 0;
    for (const u of users) {
      if (u.role === "ADMIN") admin++;
      else if (u.role === "PANITIA") panitia++;
      else siswa++;
    }
    return { ALL: users.length, ADMIN: admin, PANITIA: panitia, SISWA: siswa };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== "ALL" && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        (u.studentNisn ?? "").toLowerCase().includes(q)
      );
    });
  }, [users, roleFilter, searchQuery]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCreating) return;
    setIsCreating(true);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: newUsername.trim(),
          name: newName.trim(),
          password: newPassword,
          role: newRole,
          isActive: true,
          studentId: newRole === "SISWA" && newStudentId ? newStudentId : null,
        }),
      });
      const body = (await res.json()) as SingleUserResponse;
      if (!res.ok || !body.user) {
        throw new Error(body.error ?? "Gagal membuat akun pengguna.");
      }
      setUsers((prev) => [body.user, ...prev]);
      setShowCreateModal(false);
      setNewUsername("");
      setNewName("");
      setNewPassword("");
      setNewStudentId("");
      onNotify(
        "success",
        "Akun pengguna dibuat",
        `${body.user.name} (${body.user.username}) terdaftar sebagai ${body.user.role}.`
      );
    } catch (err) {
      onNotify(
        "error",
        "Gagal membuat akun",
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setIsCreating(false);
    }
  };

  const handleToggleActive = async (target: UserDto) => {
    if (busyUserId || target.id === currentUserId) return;
    setBusyUserId(target.id);
    try {
      const res = await fetch(`/api/users/${target.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !target.isActive }),
      });
      const body = (await res.json()) as SingleUserResponse;
      if (!res.ok || !body.user) {
        throw new Error(body.error ?? "Gagal memperbarui status akun.");
      }
      setUsers((prev) =>
        prev.map((u) => (u.id === body.user.id ? body.user : u))
      );
      onNotify(
        "info",
        body.user.isActive ? "Akun diaktifkan" : "Akun dinonaktifkan",
        `${body.user.name} (${body.user.username})`
      );
    } catch (err) {
      onNotify(
        "error",
        "Gagal mengubah status",
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setBusyUserId(null);
    }
  };

  const openEditModal = (u: UserDto) => {
    setEditingUser(u);
    setEditName(u.name);
    setEditRole(u.role);
    setEditPassword("");
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser || isUpdating) return;
    setIsUpdating(true);
    try {
      const payload: {
        name: string;
        role: UserRole;
        password?: string;
      } = {
        name: editName.trim(),
        role: editRole,
      };
      if (editPassword.trim().length > 0) {
        payload.password = editPassword;
      }

      const res = await fetch(`/api/users/${editingUser.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await res.json()) as SingleUserResponse;
      if (!res.ok || !body.user) {
        throw new Error(body.error ?? "Gagal menyimpan perubahan akun.");
      }
      setUsers((prev) =>
        prev.map((u) => (u.id === body.user.id ? body.user : u))
      );
      setEditingUser(null);
      onNotify(
        "success",
        "Akun diperbarui",
        payload.password
          ? `Peran & kata sandi baru untuk ${body.user.username} telah disimpan.`
          : `Perubahan akun ${body.user.username} telah disimpan.`
      );
    } catch (err) {
      onNotify(
        "error",
        "Gagal memperbarui akun",
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDeleteUser = async (target: UserDto) => {
    if (busyUserId || target.id === currentUserId) return;
    const confirmed = window.confirm(
      `Hapus akun "${target.name}" (${target.username})? Tindakan ini tidak dapat dibatalkan.`
    );
    if (!confirmed) return;

    setBusyUserId(target.id);
    try {
      const res = await fetch(`/api/users/${target.id}`, { method: "DELETE" });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Gagal menghapus akun.");
      }
      setUsers((prev) => prev.filter((u) => u.id !== target.id));
      onNotify("info", "Akun dihapus", `${target.name} (${target.username})`);
    } catch (err) {
      onNotify(
        "error",
        "Gagal menghapus akun",
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setBusyUserId(null);
    }
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-soft">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold tracking-tight text-slate-900">
              Manajemen Akun & Hak Akses (RBAC)
            </h2>
            <p className="text-xs text-slate-500">
              Khusus Administrator Sekolah — kelola akun Admin, Panitia SNBP, dan
              Siswa.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadUsers()}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`}
            />
            Muat Ulang
          </button>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            <UserPlus className="h-4 w-4" />
            Buat Akun Baru
          </button>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col justify-between gap-3 border-b border-slate-100 bg-slate-50/60 px-5 py-3.5 sm:flex-row sm:items-center sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          {(["ALL", "ADMIN", "PANITIA", "SISWA"] as const).map((r) => {
            const active = roleFilter === r;
            return (
              <button
                key={r}
                type="button"
                onClick={() => setRoleFilter(r)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-slate-900 text-white shadow-sm"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                }`}
              >
                <span>{r === "ALL" ? "Semua" : r}</span>
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {roleCounts[r]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama atau username..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        {isLoading ? (
          <div className="flex items-center justify-center py-14 text-xs font-semibold text-slate-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-600" />
            Memuat daftar pengguna...
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <AlertTriangle className="h-7 w-7 text-rose-500" />
            <p className="mt-2 text-sm font-bold text-slate-700">{error}</p>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="py-14 text-center text-xs text-slate-500">
            <Users className="mx-auto h-7 w-7 text-slate-300" />
            <p className="mt-2 font-semibold">Tidak ada akun yang cocok.</p>
          </div>
        ) : (
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3">Nama & Username</th>
                <th className="px-4 py-3">Peran</th>
                <th className="px-4 py-3">Tautan Siswa</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredUsers.map((u) => {
                const isSelf = u.id === currentUserId;
                const isBusy = busyUserId === u.id;

                return (
                  <tr key={u.id} className="hover:bg-slate-50/80">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">
                          {u.name}
                        </span>
                        {isSelf && (
                          <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                            Anda
                          </span>
                        )}
                      </div>
                      <p className="font-mono text-xs text-slate-500">
                        @{u.username}
                      </p>
                    </td>

                    <td className="px-4 py-3">
                      <RoleBadge role={u.role} />
                    </td>

                    <td className="px-4 py-3 text-xs text-slate-600">
                      {u.studentName ? (
                        <div>
                          <p className="font-medium text-slate-800">
                            {u.studentName}
                          </p>
                          <p className="font-mono text-[11px] tabular-nums text-slate-400">
                            NISN {u.studentNisn}
                          </p>
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>

                    <td className="px-4 py-3 text-center">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                          u.isActive
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-slate-200 bg-slate-100 text-slate-500"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            u.isActive ? "bg-emerald-500" : "bg-slate-400"
                          }`}
                        />
                        {u.isActive ? "Aktif" : "Nonaktif"}
                      </span>
                    </td>

                    <td className="px-5 py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={isSelf || isBusy}
                          onClick={() => void handleToggleActive(u)}
                          title={
                            isSelf
                              ? "Tidak dapat menonaktifkan akun sendiri"
                              : u.isActive
                              ? "Nonaktifkan Akun"
                              : "Aktifkan Akun"
                          }
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Power className="h-3.5 w-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => openEditModal(u)}
                          title="Edit Peran / Reset Kata Sandi"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-indigo-600 transition hover:border-indigo-300 hover:bg-indigo-50"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                        </button>

                        <button
                          type="button"
                          disabled={isSelf || isBusy}
                          onClick={() => void handleDeleteUser(u)}
                          title={
                            isSelf
                              ? "Tidak dapat menghapus akun sendiri"
                              : "Hapus Akun"
                          }
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Create User Modal */}
      {showCreateModal && (
        <div
          className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
          onClick={() => !isCreating && setShowCreateModal(false)}
        >
          <div
            className="animate-modal-in w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-premium"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-900 px-6 py-4 text-white">
              <h3 className="text-base font-bold">Buat Akun Pengguna Baru</h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-4 p-6">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Peran Akun
                </label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as UserRole)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm font-semibold text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none"
                >
                  <option value="ADMIN">ADMIN (Administrator Sekolah)</option>
                  <option value="PANITIA">PANITIA (Panitia SNBP / BK)</option>
                  <option value="SISWA">SISWA (Portal Siswa)</option>
                </select>
              </div>

              {newRole === "SISWA" && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Tautkan ke Data Siswa (Opsional)
                  </label>
                  <select
                    value={newStudentId}
                    onChange={(e) => {
                      const sid = e.target.value;
                      setNewStudentId(sid);
                      const found = students.find((s) => s.id === sid);
                      if (found) {
                        if (!newUsername) setNewUsername(found.nisn);
                        if (!newName) setNewName(found.name);
                      }
                    }}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none"
                  >
                    <option value="">-- Pilih Siswa --</option>
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nisn} — {s.name} ({s.major})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Username / NISN
                </label>
                <input
                  type="text"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="Minimal 3 karakter"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Nama lengkap pengguna"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Kata Sandi (Minimal 6 karakter)
                </label>
                <input
                  type="password"
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {isCreating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Simpan Akun
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit / Reset Password Modal */}
      {editingUser && (
        <div
          className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
          onClick={() => !isUpdating && setEditingUser(null)}
        >
          <div
            className="animate-modal-in w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-premium"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-900 px-6 py-4 text-white">
              <div>
                <h3 className="text-base font-bold">
                  Edit Akun & Reset Kata Sandi
                </h3>
                <p className="font-mono text-xs text-slate-300">
                  @{editingUser.username}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4 p-6">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Peran Akun
                </label>
                <select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value as UserRole)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm font-semibold text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none"
                >
                  <option value="ADMIN">ADMIN</option>
                  <option value="PANITIA">PANITIA</option>
                  <option value="SISWA">SISWA</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Reset Kata Sandi Baru (Kosongkan jika tidak diubah)
                </label>
                <input
                  type="password"
                  minLength={6}
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isUpdating}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {isUpdating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
