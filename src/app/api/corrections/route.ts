import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import {
  ApiError,
  createCorrectionRequest,
  listCorrectionRequests,
} from "@/lib/db-service";

const createCorrectionSchema = z.object({
  semester: z
    .number()
    .int("Semester harus bilangan bulat 1-5.")
    .min(1, "Semester minimal 1.")
    .max(5, "Semester maksimal 5."),
  subjectName: z
    .string()
    .trim()
    .min(1, "Nama mata pelajaran wajib diisi.")
    .max(100),
  requestedScore: z
    .number()
    .min(1, "Nilai usulan harus lebih dari 0.")
    .max(100, "Nilai usulan maksimal 100."),
  reason: z
    .string()
    .trim()
    .min(5, "Alasan pengajuan minimal 5 karakter.")
    .max(500, "Alasan pengajuan maksimal 500 karakter."),
});

export async function GET() {
  const auth = await requireRole(["ADMIN", "PANITIA", "SISWA"]);
  if ("error" in auth) return auth.error;

  try {
    if (auth.user.role === "SISWA") {
      if (!auth.user.studentId) {
        return NextResponse.json(
          { corrections: [], storageMode: "memory" },
          { status: 200 }
        );
      }
      const result = await listCorrectionRequests(auth.user.studentId);
      return NextResponse.json(result, { status: 200 });
    }

    const result = await listCorrectionRequests();
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Gagal memuat daftar pengajuan pembetulan nilai." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const auth = await requireRole(["SISWA"]);
  if ("error" in auth) return auth.error;

  if (!auth.user.studentId) {
    return NextResponse.json(
      {
        error:
          "Akun Anda belum terhubung ke data siswa. Hubungi Administrator Sekolah.",
      },
      { status: 400 }
    );
  }

  try {
    const body: unknown = await req.json();
    const parsed = createCorrectionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data pengajuan pembetulan nilai tidak valid.",
          issues: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const result = await createCorrectionRequest(
      auth.user.studentId,
      parsed.data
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
      { error: "Gagal mengirim pengajuan pembetulan nilai." },
      { status: 500 }
    );
  }
}
