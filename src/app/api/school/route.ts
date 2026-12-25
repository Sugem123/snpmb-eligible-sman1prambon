import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { ApiError, updateSchoolConfig } from "@/lib/db-service";

const updateSchoolSchema = z.object({
  npsn: z
    .string()
    .trim()
    .min(6, "NPSN minimal 6 karakter.")
    .max(16, "NPSN maksimal 16 karakter.")
    .optional(),
  name: z
    .string()
    .trim()
    .min(3, "Nama sekolah minimal 3 karakter.")
    .max(120, "Nama sekolah maksimal 120 karakter.")
    .optional(),
  accreditation: z
    .enum(["A", "B", "C"], {
      errorMap: () => ({ message: "Akreditasi harus bernilai A, B, atau C." }),
    })
    .optional(),
  usesERapor: z.boolean().optional(),
  totalGrade12: z
    .number()
    .int("Jumlah siswa kelas XII harus bilangan bulat.")
    .min(1, "Jumlah siswa kelas XII minimal 1.")
    .max(10000, "Jumlah siswa kelas XII terlalu besar.")
    .optional(),
  academicYear: z
    .string()
    .trim()
    .min(4, "Tahun ajaran tidak valid.")
    .max(20, "Tahun ajaran terlalu panjang.")
    .optional(),
  useAchievementTieBreaker: z.boolean().optional(),
  quotaMode: z
    .enum(["PER_MAJOR", "SCHOOL_WIDE"], {
      errorMap: () => ({
        message: "Mode kuota harus PER_MAJOR atau SCHOOL_WIDE.",
      }),
    })
    .optional(),
  activeSemesters: z
    .union([z.literal(4), z.literal(5)], {
      errorMap: () => ({
        message: "Jumlah semester aktif harus 4 atau 5.",
      }),
    })
    .optional(),
  showEligibilityToStudents: z.boolean().optional(),
  subjectMapping: z
    .record(z.string().trim().min(1), z.string().trim().min(1))
    .optional(),
  classPeminatanMapping: z
    .record(z.string().trim().min(1), z.string().trim().min(1))
    .optional(),
  applyClassMappingToExisting: z.boolean().optional(),
});

export async function PUT(req: Request) {
  const auth = await requireRole(["ADMIN", "PANITIA"]);
  if ("error" in auth) return auth.error;

  try {
    const body: unknown = await req.json();
    const parsed = updateSchoolSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data konfigurasi sekolah tidak valid.",
          issues: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const dashboard = await updateSchoolConfig(parsed.data);
    return NextResponse.json(dashboard, { status: 200 });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Gagal memperbarui konfigurasi sekolah." },
      { status: 500 }
    );
  }
}
