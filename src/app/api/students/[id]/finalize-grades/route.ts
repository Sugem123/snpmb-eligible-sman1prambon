import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { ApiError, setStudentGradesFinalized } from "@/lib/db-service";

export const dynamic = "force-dynamic";

const payloadSchema = z.object({
  finalized: z.boolean(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["ADMIN", "PANITIA"]);
  if ("error" in auth) return auth.error;

  try {
    const { id } = await context.params;
    const raw = (await req.json().catch(() => null)) as unknown;
    const parsed = payloadSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Parameter finalized (boolean) tidak valid." },
        { status: 400 }
      );
    }

    const dashboard = await setStudentGradesFinalized(
      id,
      parsed.data.finalized,
      `${auth.user.name} (${auth.user.role})`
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
      { error: "Gagal mengubah status kunci nilai siswa." },
      { status: 500 }
    );
  }
}
