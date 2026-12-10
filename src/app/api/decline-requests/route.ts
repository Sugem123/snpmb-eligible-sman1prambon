import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { ApiError, listDeclineRequests } from "@/lib/db-service";

export async function GET() {
  const auth = await requireRole(["ADMIN", "PANITIA"]);
  if ("error" in auth) return auth.error;

  try {
    const { requests, storageMode } = await listDeclineRequests();
    return NextResponse.json({ requests, storageMode }, { status: 200 });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Gagal memuat daftar pengajuan penolakan eligible." },
      { status: 500 }
    );
  }
}
