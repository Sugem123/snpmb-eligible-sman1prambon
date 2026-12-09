import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { ApiError, updateStudentGrades } from "@/lib/db-service";

const subjectGradeSchema = z.object({
  id: z.string().optional(),
  semester: z
    .number()
    .int("Semester harus bilangan bulat 1-5.")
    .min(1, "Semester minimal 1.")
    .max(5, "Semester maksimal 5."),
  subjectName: z
    .string()
    .trim()
    .min(1, "Nama mata pelajaran tidak boleh kosong.")
    .max(100),
  score: z
    .number()
    .min(0, "Nilai mata pelajaran minimal 0.")
    .max(100, "Nilai mata pelajaran maksimal 100."),
});

const achievementSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(1, "Judul prestasi wajib diisi.").max(150),
  level: z.string().trim().min(1, "Tingkat prestasi wajib diisi.").max(50),
  points: z.number().min(0, "Poin prestasi minimal 0.").max(1000),
});

const updateGradesSchema = z.object({
  subjectGrades: z.array(subjectGradeSchema),
  achievements: z.array(achievementSchema).optional(),
  hasValidNisn: z.boolean().optional(),
  hasTkaScore: z.boolean().optional(),
});

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PUT(req: Request, context: RouteContext) {
  const auth = await requireRole(["ADMIN", "PANITIA"]);
  if ("error" in auth) return auth.error;

  try {
    const { id } = await context.params;
    if (!id) {
      return NextResponse.json(
        { error: "ID siswa tidak valid." },
        { status: 400 }
      );
    }

    const body: unknown = await req.json();
    const parsed = updateGradesSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data nilai rapor mata pelajaran tidak valid.",
          issues: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const dashboard = await updateStudentGrades(id, parsed.data);
    return NextResponse.json(dashboard, { status: 200 });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Gagal menyimpan nilai rapor siswa." },
      { status: 500 }
    );
  }
}
