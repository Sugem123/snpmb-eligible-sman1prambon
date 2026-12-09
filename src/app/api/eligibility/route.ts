import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { ApiError, getDashboardData } from "@/lib/db-service";
import { evaluateEligibility } from "@/lib/eligibility";

const statelessEvaluationSchema = z.object({
  school: z.object({
    accreditation: z.enum(["A", "B", "C"], {
      errorMap: () => ({ message: "Akreditasi sekolah harus A, B, atau C." }),
    }),
    usesERapor: z.boolean(),
    totalStudents: z.number().int().min(0, "Total siswa minimal 0."),
  }),
  useAchievementTieBreaker: z.boolean().optional().default(true),
  students: z.array(
    z.object({
      id: z.string().min(1),
      nisn: z.string(),
      name: z.string().min(1, "Nama siswa wajib diisi."),
      major: z.string().default("MIPA"),
      hasValidNisn: z.boolean(),
      hasTkaScore: z.boolean(),
      semesters: z.tuple([
        z.number().min(0).max(100),
        z.number().min(0).max(100),
        z.number().min(0).max(100),
        z.number().min(0).max(100),
        z.number().min(0).max(100),
      ]),
      achievementPoints: z.number().min(0).default(0),
      eligibilityDecision: z
        .enum(["PENDING", "ACCEPTED", "DECLINED"])
        .optional()
        .default("PENDING"),
    })
  ),
});

export async function GET() {
  const auth = await requireRole(["ADMIN", "PANITIA"]);
  if ("error" in auth) return auth.error;

  try {
    const dashboard = await getDashboardData();
    return NextResponse.json(dashboard, { status: 200 });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Gagal memuat data dashboard SNPMB Eligible." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body: unknown = await req.json();
    const parsed = statelessEvaluationSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data evaluasi tidak valid.",
          issues: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { school, useAchievementTieBreaker, students } = parsed.data;
    const result = evaluateEligibility(
      students,
      school,
      useAchievementTieBreaker
    );

    return NextResponse.json(result, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Format JSON permintaan tidak valid." },
      { status: 400 }
    );
  }
}
