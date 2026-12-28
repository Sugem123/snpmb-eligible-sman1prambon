"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import type { StorageMode } from "@/lib/db-service";
import LoginView from "./LoginView";
import SnpmbDashboard from "./SnpmbDashboard";
import StudentPortal from "./StudentPortal";

interface AuthMeResponse {
  user: SessionUser | null;
  storageMode: StorageMode;
}

export default function AppShell() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [storageMode, setStorageMode] = useState<StorageMode | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  const checkSession = useCallback(async () => {
    setIsCheckingAuth(true);
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as AuthMeResponse;
        setUser(data.user);
        setStorageMode(data.storageMode);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setIsCheckingAuth(false);
    }
  }, []);

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  const handleLogout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      setUser(null);
    }
  }, []);

  if (isCheckingAuth) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#0C1B33] text-white">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/95 p-2 shadow-lg ring-1 ring-white/20">
          <img
            src="/logo-smapra.png"
            alt="Logo SMA Negeri 1 Prambon"
            className="h-full w-full object-contain"
          />
        </div>
        <div className="mt-4 flex items-center gap-2 text-sm font-semibold text-slate-200">
          <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
          Memuat sesi SNPMB Eligible...
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginView
        storageMode={storageMode}
        onLoginSuccess={(loggedInUser) => setUser(loggedInUser)}
      />
    );
  }

  if (user.role === "SISWA") {
    return <StudentPortal user={user} onLogout={handleLogout} />;
  }

  return <SnpmbDashboard user={user} onLogout={handleLogout} />;
}
