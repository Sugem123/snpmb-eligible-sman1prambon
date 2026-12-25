import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import {
  ApiError,
  exportFullBackup,
  getBackupSummary,
} from "@/lib/db-service";

export const dynamic = "force-dynamic";

function formatTimestampForFilename(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

export async function GET(req: Request) {
  const auth = await requireRole(["ADMIN"]);
  if ("error" in auth) return auth.error;

  try {
    const { searchParams } = new URL(req.url);
    if (searchParams.get("summary") === "1") {
      const summary = await getBackupSummary();
      return NextResponse.json(summary, { status: 200 });
    }

    const backup = await exportFullBackup(auth.user.name || auth.user.username);
    const filename = `backup-snpmb-${formatTimestampForFilename(new Date())}.json`;
    const jsonString = JSON.stringify(backup, null, 2);

    return new NextResponse(jsonString, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Gagal membuat file backup database." },
      { status: 500 }
    );
  }
}
