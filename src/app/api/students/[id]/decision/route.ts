import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { ApiError, setStudentDecision } from "@/lib/db-service";

const decisionSchema = z.object({
  decision: z.enum(["PENDING", "ACCEPTED", "DECLINED"], {
    errorMap: () => ({
      message: "Keputusan harus bernilai PENDING, ACCEPTED, atau DECLINED.",
    }),
  }),
  reason: z.string().trim().max(500, "Alasan maksimal 500 karakter.").optional(),
});

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(req: Request, context: RouteContext) {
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
    const parsed = decisionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data keputusan eligible tidak valid.",
          issues: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const updatedBy = `${auth.user.name} (${auth.user.role})`;
    const dashboard = await setStudentDecision(
      id,
      parsed.data.decision,
      parsed.data.reason,
      updatedBy
    );

    return NextResponse.json(dashboard, { status: 200 });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Gagal memperbarui keputusan eligible siswa." },
      { status: 500 }
    );
  }
}
