import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { ApiError, fillEligibleQuota } from "@/lib/db-service";

const fillQuotaSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("AUTO"),
    major: z.string().trim().optional(),
    count: z.number().int().min(1).max(50).default(1),
    reason: z.string().trim().max(400).optional(),
  }),
  z.object({
    mode: z.literal("MANUAL"),
    studentIds: z.array(z.string().min(1)).min(1, "Pilih minimal 1 siswa."),
    reason: z.string().trim().max(400).optional(),
  }),
  z.object({
    mode: z.literal("REVOKE"),
    studentIds: z.array(z.string().min(1)).min(1, "Pilih minimal 1 siswa."),
  }),
]);

export async function POST(req: Request) {
  const auth = await requireRole(["ADMIN", "PANITIA"]);
  if ("error" in auth) return auth.error;

  try {
    const body: unknown = await req.json();
    const parsed = fillQuotaSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Parameter lengkapi kuota tidak valid.",
          issues: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const actor = `${auth.user.name} (${auth.user.role})`;
    const result = await fillEligibleQuota(parsed.data, actor);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Gagal melengkapi kuota siswa eligible dari cadangan." },
      { status: 500 }
    );
  }
}
