import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import {
  ApiError,
  revertApprovedCorrectionRequest,
  reviewCorrectionRequest,
} from "@/lib/db-service";

const reviewSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED", "REVERT"], {
    errorMap: () => ({
      message: "Status verifikasi harus APPROVED, REJECTED, atau REVERT.",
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
        { error: "ID pengajuan tidak valid." },
        { status: 400 }
      );
    }

    const body: unknown = await req.json();
    const parsed = reviewSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data verifikasi pembetulan nilai tidak valid.",
          issues: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const reviewedBy = `${auth.user.name} (${auth.user.role})`;
    const result =
      parsed.data.status === "REVERT"
        ? await revertApprovedCorrectionRequest(
            id,
            parsed.data.reviewNote,
            reviewedBy
          )
        : await reviewCorrectionRequest(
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
      { error: "Gagal memverifikasi pengajuan pembetulan nilai." },
      { status: 500 }
    );
  }
}
