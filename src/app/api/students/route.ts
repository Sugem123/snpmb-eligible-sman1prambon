import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import {
  ApiError,
  createStudent,
  getDashboardData,
} from "@/lib/db-service";

const subjectGradeSchema = z.object({
  semester: z.number().int().min(1).max(5),
  subjectName: z.string().trim().min(1, "Nama mata pelajaran wajib diisi."),
  score: z.number().min(0, "Nilai minimal 0.").max(100, "Nilai maksimal 100."),
});

const achievementSchema = z.object({
  title: z.string().trim().min(1, "Judul prestasi wajib diisi."),
  level: z.string().trim().min(1, "Tingkat prestasi wajib diisi."),
  points: z.number().min(0, "Poin prestasi minimal 0."),
});

const createStudentSchema = z.object({
  nisn: z.string().trim().min(4, "NISN minimal 4 karakter.").max(20),
  nis: z.string().trim().max(30).nullable().optional(),
  name: z.string().trim().min(2, "Nama siswa minimal 2 karakter.").max(120),
  parentName: z.string().trim().max(120).nullable().optional(),
  className: z.string().trim().max(30).nullable().optional(),
  major: z.string().trim().min(1, "Peminatan wajib diisi.").default("Peminatan 1"),
  hasValidNisn: z.boolean().default(true),
  hasTkaScore: z.boolean().default(true),
  subjectGrades: z.array(subjectGradeSchema).optional(),
  achievements: z.array(achievementSchema).optional(),
});

export async function GET() {
  const auth = await requireRole(["ADMIN", "PANITIA"]);
  if ("error" in auth) return auth.error;

  try {
    const dashboard = await getDashboardData();
    return NextResponse.json(
      {
        students: dashboard.students,
        summary: dashboard.summary,
        storageMode: dashboard.storageMode,
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Gagal memuat daftar siswa." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const auth = await requireRole(["ADMIN", "PANITIA"]);
  if ("error" in auth) return auth.error;

  try {
    const body: unknown = await req.json();
    const parsed = createStudentSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data siswa tidak valid.",
          issues: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const dashboard = await createStudent(parsed.data);
    return NextResponse.json(dashboard, { status: 201 });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Gagal menambahkan data siswa." },
      { status: 500 }
    );
  }
}
