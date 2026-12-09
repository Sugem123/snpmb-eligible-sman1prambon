"use client";

import { useCallback, useEffect, useState } from "react";
import { GraduationCap, Loader2 } from "lucide-react";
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
      <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500/20 text-indigo-300 ring-1 ring-indigo-400/30">
          <GraduationCap className="h-7 w-7" />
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
