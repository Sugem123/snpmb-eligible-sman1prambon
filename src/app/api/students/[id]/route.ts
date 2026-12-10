import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { ApiError, deleteStudent, updateStudent } from "@/lib/db-service";

const achievementSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(1, "Judul prestasi wajib diisi."),
  level: z.string().trim().min(1, "Tingkat prestasi wajib diisi."),
  points: z.number().min(0, "Poin prestasi minimal 0."),
});

const patchStudentSchema = z.object({
  nisn: z.string().trim().min(4, "NISN minimal 4 karakter.").max(20).optional(),
  nis: z.string().trim().max(30).nullable().optional(),
  name: z
    .string()
    .trim()
    .min(2, "Nama siswa minimal 2 karakter.")
    .max(120)
    .optional(),
  parentName: z.string().trim().max(120).nullable().optional(),
  className: z.string().trim().max(30).nullable().optional(),
  major: z.string().trim().min(1, "Peminatan wajib diisi.").optional(),
  hasValidNisn: z.boolean().optional(),
  hasTkaScore: z.boolean().optional(),
  achievements: z.array(achievementSchema).optional(),
});

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(req: Request, context: RouteContext) {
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
    const parsed = patchStudentSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data pembaruan siswa tidak valid.",
          issues: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const dashboard = await updateStudent(id, parsed.data);
    return NextResponse.json(dashboard, { status: 200 });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Gagal memperbarui data siswa." },
      { status: 500 }
    );
  }
}

export async function DELETE(_req: Request, context: RouteContext) {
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

    const dashboard = await deleteStudent(id);
    return NextResponse.json(dashboard, { status: 200 });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Gagal menghapus data siswa." },
      { status: 500 }
    );
  }
}
