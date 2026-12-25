import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import {
  ApiError,
  getStudentPortalData,
  updateStudentUniversityChoices,
} from "@/lib/db-service";

const updateChoicesSchema = z.object({
  studentId: z.string().min(1).optional(),
  choice1Id: z.string().trim().nullable().optional(),
  choice1Name: z
    .string()
    .trim()
    .max(150, "Nama PTN Pilihan 1 maksimal 150 karakter.")
    .nullable()
    .optional(),
  choice1Program: z
    .string()
    .trim()
    .max(150, "Nama jurusan/program studi Pilihan 1 maksimal 150 karakter.")
    .nullable()
    .optional(),
  choice2Id: z.string().trim().nullable().optional(),
  choice2Name: z
    .string()
    .trim()
    .max(150, "Nama PTN Pilihan 2 maksimal 150 karakter.")
    .nullable()
    .optional(),
  choice2Program: z
    .string()
    .trim()
    .max(150, "Nama jurusan/program studi Pilihan 2 maksimal 150 karakter.")
    .nullable()
    .optional(),
});

export async function PUT(req: Request) {
  const auth = await requireRole(["SISWA", "PANITIA", "ADMIN"]);
  if ("error" in auth) return auth.error;

  try {
    const body: unknown = await req.json();
    const parsed = updateChoicesSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data pilihan Jurusan & PTN tidak valid.",
          issues: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const targetStudentId =
      auth.user.role === "SISWA"
        ? auth.user.studentId
        : parsed.data.studentId ?? auth.user.studentId;

    if (!targetStudentId) {
      return NextResponse.json(
        {
          error:
            auth.user.role === "SISWA"
              ? "Akun siswa belum terhubung ke data siswa. Hubungi Administrator Sekolah."
              : "ID siswa wajib disertakan.",
        },
        { status: 400 }
      );
    }

    if (auth.user.role === "SISWA") {
      const portalCheck = await getStudentPortalData(targetStudentId);
      if (!portalCheck.school.showEligibilityToStudents) {
        return NextResponse.json(
          {
            error:
              "Tahap pengisian pilihan jurusan belum dibuka oleh sekolah. Silakan selesaikan verifikasi & finalisasi nilai rapor terlebih dahulu.",
          },
          { status: 403 }
        );
      }
    }

    const dashboard = await updateStudentUniversityChoices(targetStudentId, {
      choice1Id: parsed.data.choice1Id ?? null,
      choice1Name: parsed.data.choice1Name ?? null,
      choice1Program: parsed.data.choice1Program ?? null,
      choice2Id: parsed.data.choice2Id ?? null,
      choice2Name: parsed.data.choice2Name ?? null,
      choice2Program: parsed.data.choice2Program ?? null,
    });

    const student =
      dashboard.students.find((s) => s.id === targetStudentId) ?? null;

    if (auth.user.role === "SISWA") {
      const portal = await getStudentPortalData(targetStudentId);
      return NextResponse.json({ student, portal }, { status: 200 });
    }

    return NextResponse.json({ student, dashboard }, { status: 200 });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Gagal menyimpan pilihan Jurusan & PTN siswa." },
      { status: 500 }
    );
  }
}
