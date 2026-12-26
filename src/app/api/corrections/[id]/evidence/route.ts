import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { ApiError, getCorrectionEvidence } from "@/lib/db-service";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["ADMIN", "PANITIA", "SISWA"]);
  if ("error" in auth) return auth.error;

  try {
    const { id } = await context.params;
    const evidence = await getCorrectionEvidence(id);

    // SISWA hanya boleh melihat bukti scan miliknya sendiri
    if (
      auth.user.role === "SISWA" &&
      auth.user.studentId !== evidence.studentId
    ) {
      return NextResponse.json(
        { error: "Anda tidak memiliki izin mengakses lampiran ini." },
        { status: 403 }
      );
    }

    const buffer = Buffer.from(evidence.dataBase64, "base64");
    const safeFileName = evidence.fileName.replace(/["\r\n]/g, "_");

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": evidence.mimeType,
        "Content-Disposition": `inline; filename="${safeFileName}"`,
        "Cache-Control": "private, max-age=300",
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
      { error: "Gagal memuat lampiran bukti scan rapor." },
      { status: 500 }
    );
  }
}
