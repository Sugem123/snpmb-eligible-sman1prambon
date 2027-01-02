import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import {
  ApiError,
  getStudentPortalData,
  getStudentSnpmbAccount,
  upsertStudentSnpmbAccount,
} from "@/lib/db-service";

export const dynamic = "force-dynamic";

const snpmbAccountSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Format email akun SNPMB tidak valid.")
    .max(150),
  username: z.string().trim().max(100).optional().default(""),
  password: z.string().max(150).optional().default(""),
  accountStatus: z
    .enum(["BELUM_DAFTAR", "SUDAH_REGISTRASI", "SIMPAN_PERMANEN"])
    .default("SUDAH_REGISTRASI"),
  note: z.string().trim().max(300).optional().default(""),
});

export async function GET() {
  const auth = await requireRole(["SISWA"]);
  if ("error" in auth) return auth.error;

  if (!auth.user.studentId) {
    return NextResponse.json(
      { error: "Akun siswa belum terhubung ke data siswa." },
      { status: 404 }
    );
  }

  try {
    const portal = await getStudentPortalData(auth.user.studentId);
    if (!portal.school.showEligibilityToStudents) {
      return NextResponse.json(
        {
          error:
            "Fitur Brankas Akun SNPMB baru tersedia setelah tahap pengumuman siswa eligible dibuka.",
        },
        { status: 403 }
      );
    }
    if (portal.student.status !== "ELIGIBLE") {
      return NextResponse.json(
        {
          error:
            "Fitur Brankas Akun SNPMB khusus untuk siswa berstatus Eligible SNBP.",
        },
        { status: 403 }
      );
    }

    const account = await getStudentSnpmbAccount(auth.user.studentId);
    return NextResponse.json({ account }, { status: 200 });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Gagal memuat data akun SNPMB." },
      { status: 500 }
    );
  }
}

export async function PUT(req: Request) {
  const auth = await requireRole(["SISWA"]);
  if ("error" in auth) return auth.error;

  if (!auth.user.studentId) {
    return NextResponse.json(
      { error: "Akun siswa belum terhubung ke data siswa." },
      { status: 404 }
    );
  }

  try {
    const portal = await getStudentPortalData(auth.user.studentId);
    if (!portal.school.showEligibilityToStudents) {
      return NextResponse.json(
        {
          error:
            "Fitur Brankas Akun SNPMB baru tersedia setelah tahap pengumuman siswa eligible dibuka.",
        },
        { status: 403 }
      );
    }
    if (portal.student.status !== "ELIGIBLE") {
      return NextResponse.json(
        {
          error:
            "Fitur Brankas Akun SNPMB khusus untuk siswa berstatus Eligible SNBP.",
        },
        { status: 403 }
      );
    }

    const body: unknown = await req.json();
    const parsed = snpmbAccountSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        { error: firstIssue?.message ?? "Data akun SNPMB tidak valid." },
        { status: 400 }
      );
    }

    const account = await upsertStudentSnpmbAccount(
      auth.user.studentId,
      parsed.data
    );
    return NextResponse.json({ account }, { status: 200 });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Gagal menyimpan data akun SNPMB." },
      { status: 500 }
    );
  }
}
