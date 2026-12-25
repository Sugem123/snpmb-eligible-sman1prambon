import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { ApiError, getStudentPortalData } from "@/lib/db-service";

export async function GET(req: Request) {
  const auth = await requireRole(["SISWA", "ADMIN", "PANITIA"]);
  if ("error" in auth) return auth.error;

  try {
    let targetStudentId: string | null = null;

    if (auth.user.role === "SISWA") {
      // SISWA hanya boleh mengakses data pribadinya sendiri (tidak bisa override lewat query param)
      targetStudentId = auth.user.studentId;
    } else {
      const { searchParams } = new URL(req.url);
      targetStudentId = searchParams.get("studentId") ?? auth.user.studentId;
    }

    if (!targetStudentId) {
      return NextResponse.json(
        {
          error:
            "Akun siswa belum terhubung ke data siswa. Hubungi Administrator Sekolah.",
        },
        { status: 404 }
      );
    }

    const payload = await getStudentPortalData(targetStudentId);

    // Saat tahap verifikasi nilai aktif (showEligibilityToStudents === false),
    // sembunyikan seluruh data eligible/peringkat/cutoff dari response siswa agar tidak bisa diintip lewat DevTools.
    if (
      auth.user.role === "SISWA" &&
      !payload.school.showEligibilityToStudents
    ) {
      return NextResponse.json(
        {
          ...payload,
          cutoffScore: null,
          declineRequests: [],
          student: {
            ...payload.student,
            rank: null,
            groupRank: null,
            status: "NOT_ELIGIBLE",
            eligibilityDecision: "PENDING",
            decisionReason: null,
            decisionUpdatedAt: null,
            decisionUpdatedBy: null,
          },
        },
        { status: 200 }
      );
    }

    return NextResponse.json(payload, { status: 200 });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Gagal memuat data portal siswa." },
      { status: 500 }
    );
  }
}
