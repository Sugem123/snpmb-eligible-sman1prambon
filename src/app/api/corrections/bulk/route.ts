import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { ApiError, bulkReviewCorrectionRequests } from "@/lib/db-service";

export const dynamic = "force-dynamic";

const bulkReviewSchema = z.object({
  ids: z
    .array(z.string().min(1))
    .min(1, "Pilih minimal 1 pengajuan terlebih dahulu."),
  status: z.enum(["APPROVED", "REJECTED"]),
  reviewNote: z
    .string()
    .trim()
    .max(500, "Catatan verifikasi maksimal 500 karakter.")
    .optional(),
});

export async function POST(req: Request) {
  const auth = await requireRole(["ADMIN", "PANITIA"]);
  if ("error" in auth) return auth.error;

  try {
    const body: unknown = await req.json();
    const parsed = bulkReviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data verifikasi massal tidak valid.",
          issues: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const reviewedBy = `${auth.user.name} (${auth.user.role})`;
    const result = await bulkReviewCorrectionRequests(
      parsed.data.ids,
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
      { error: "Gagal memproses verifikasi massal pengajuan." },
      { status: 500 }
    );
  }
}
