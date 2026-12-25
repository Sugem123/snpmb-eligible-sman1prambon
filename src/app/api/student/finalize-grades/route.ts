import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import {
  ApiError,
  getStudentPortalData,
  setStudentGradesFinalized,
} from "@/lib/db-service";

export const dynamic = "force-dynamic";

export async function POST() {
  const auth = await requireRole(["SISWA"]);
  if ("error" in auth) return auth.error;

  if (!auth.user.studentId) {
    return NextResponse.json(
      { error: "Akun siswa belum terhubung ke data siswa." },
      { status: 404 }
    );
  }

  try {
    await setStudentGradesFinalized(
      auth.user.studentId,
      true,
      `${auth.user.name} (Siswa)`,
      { isStudentSelf: true }
    );

    const portal = await getStudentPortalData(auth.user.studentId);
    return NextResponse.json({ portal }, { status: 200 });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Gagal memfinalisasi nilai rapor." },
      { status: 500 }
    );
  }
}
