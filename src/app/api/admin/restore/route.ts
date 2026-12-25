import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { systemBackupSchema } from "@/lib/backup-schema";
import { ApiError, restoreFullBackup } from "@/lib/db-service";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const auth = await requireRole(["ADMIN"]);
  if ("error" in auth) return auth.error;

  try {
    const rawBody = (await req.json().catch(() => null)) as unknown;
    if (!rawBody || typeof rawBody !== "object") {
      return NextResponse.json(
        { error: "File backup harus berupa JSON yang valid." },
        { status: 400 }
      );
    }

    const parsed = systemBackupSchema.safeParse(rawBody);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      const pathStr = firstIssue?.path?.join(".") || "root";
      return NextResponse.json(
        {
          error: `Struktur file backup tidak valid (${pathStr}: ${firstIssue?.message ?? "format tidak sesuai"}).`,
        },
        { status: 400 }
      );
    }

    const result = await restoreFullBackup(parsed.data);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Gagal memulihkan database dari file backup." },
      { status: 500 }
    );
  }
}
