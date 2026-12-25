import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import {
  ApiError,
  createDeclineRequest,
  getStudentPortalData,
  studentAcceptEligibility,
} from "@/lib/db-service";

const studentDecisionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("ACCEPT"),
  }),
  z.object({
    action: z.literal("REQUEST_DECLINE"),
    reason: z
      .string()
      .trim()
      .min(10, "Alasan penolakan minimal 10 karakter.")
      .max(500, "Alasan penolakan maksimal 500 karakter."),
  }),
]);

export async function POST(req: Request) {
  const auth = await requireRole(["SISWA"]);
  if ("error" in auth) return auth.error;

  if (!auth.user.studentId) {
    return NextResponse.json(
      { error: "Akun siswa belum terhubung ke data siswa." },
      { status: 404 }
    );
  }

  try {
    const portalCheck = await getStudentPortalData(auth.user.studentId);
    if (!portalCheck.school.showEligibilityToStudents) {
      return NextResponse.json(
        {
          error:
            "Tahap pengumuman siswa eligible belum dibuka oleh sekolah. Silakan selesaikan verifikasi & finalisasi nilai rapor terlebih dahulu.",
        },
        { status: 403 }
      );
    }

    const body: unknown = await req.json();
    const parsed = studentDecisionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data konfirmasi eligible tidak valid.",
          issues: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    if (parsed.data.action === "ACCEPT") {
      const portal = await studentAcceptEligibility(auth.user.studentId);
      return NextResponse.json({ portal }, { status: 200 });
    }

    const result = await createDeclineRequest(
      auth.user.studentId,
      parsed.data.reason
    );
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Gagal memproses konfirmasi eligible siswa." },
      { status: 500 }
    );
  }
}
