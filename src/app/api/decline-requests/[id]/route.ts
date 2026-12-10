import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { ApiError, reviewDeclineRequest } from "@/lib/db-service";

const reviewSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"], {
    errorMap: () => ({
      message: "Status verifikasi harus APPROVED atau REJECTED.",
    }),
  }),
  reviewNote: z
    .string()
    .trim()
    .max(500, "Catatan verifikasi maksimal 500 karakter.")
    .optional(),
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
        { error: "ID pengajuan penolakan tidak valid." },
        { status: 400 }
      );
    }

    const body: unknown = await req.json();
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data verifikasi pengajuan penolakan tidak valid.",
          issues: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const reviewedBy = `${auth.user.name} (${auth.user.role})`;
    const result = await reviewDeclineRequest(
      id,
      parsed.data.status,
      parsed.data.reviewNote,
      reviewedBy
    );

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Gagal memproses verifikasi pengajuan penolakan." },
      { status: 500 }
    );
  }
}
