import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import {
  ApiError,
  reopenCorrectionRequestToPending,
  revertApprovedCorrectionRequest,
  reviewCorrectionRequest,
  updateStudentCorrectionRequest,
} from "@/lib/db-service";

const MAX_EVIDENCE_BYTES = 3 * 1024 * 1024; // 3 MB

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

function resolveMimeType(file: File): string | null {
  const rawType = (file.type || "").toLowerCase().trim();
  if (rawType === "image/jpg") return "image/jpeg";
  if (ALLOWED_MIME_TYPES.has(rawType)) return rawType;

  const lowerName = (file.name || "").toLowerCase();
  if (lowerName.endsWith(".pdf")) return "application/pdf";
  if (lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg")) {
    return "image/jpeg";
  }
  if (lowerName.endsWith(".png")) return "image/png";
  if (lowerName.endsWith(".webp")) return "image/webp";
  return null;
}

const reviewSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED", "REVERT", "REOPEN"], {
    errorMap: () => ({
      message: "Status verifikasi harus APPROVED, REJECTED, REVERT, atau REOPEN.",
    }),
  }),
  reviewNote: z
    .string()
    .trim()
    .max(500, "Catatan verifikasi maksimal 500 karakter.")
    .optional(),
});

const studentResubmitSchema = z.object({
  requestedScore: z
    .number()
    .min(1, "Nilai usulan harus lebih dari 0.")
    .max(100, "Nilai usulan maksimal 100."),
  reason: z
    .string()
    .trim()
    .min(5, "Alasan pengajuan minimal 5 karakter.")
    .max(500, "Alasan pengajuan maksimal 500 karakter."),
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
      parsed.data.status === "REOPEN"
        ? await reopenCorrectionRequestToPending(id)
        : parsed.data.status === "REVERT"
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

export async function PUT(req: Request, context: RouteContext) {
  const auth = await requireRole(["SISWA"]);
  if ("error" in auth) return auth.error;

  if (!auth.user.studentId) {
    return NextResponse.json(
      { error: "Akun siswa belum terhubung ke data siswa." },
      { status: 400 }
    );
  }

  try {
    const { id } = await context.params;
    if (!id) {
      return NextResponse.json(
        { error: "ID pengajuan tidak valid." },
        { status: 400 }
      );
    }

    const formData = await req.formData();
    const rawPayload = {
      requestedScore: Number(formData.get("requestedScore")),
      reason: String(formData.get("reason") ?? ""),
    };

    const parsed = studentResubmitSchema.safeParse(rawPayload);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data perbaikan pengajuan tidak valid.",
          issues: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    let evidenceFileName: string | null = null;
    let evidenceMimeType: string | null = null;
    let evidenceData: string | null = null;

    const file = formData.get("evidence");
    if (file instanceof File && file.size > 0) {
      if (file.size > MAX_EVIDENCE_BYTES) {
        return NextResponse.json(
          { error: "Ukuran file scan rapor maksimal 3 MB." },
          { status: 400 }
        );
      }
      const resolvedMime = resolveMimeType(file);
      if (!resolvedMime) {
        return NextResponse.json(
          {
            error:
              "Format file tidak didukung. Gunakan file PDF, JPG, JPEG, atau PNG.",
          },
          { status: 400 }
        );
      }
      const arrayBuf = await file.arrayBuffer();
      evidenceFileName = file.name.slice(0, 150) || "scan-rapor";
      evidenceMimeType = resolvedMime;
      evidenceData = Buffer.from(arrayBuf).toString("base64");
    }

    const result = await updateStudentCorrectionRequest(
      id,
      auth.user.studentId,
      {
        ...parsed.data,
        evidenceFileName,
        evidenceMimeType,
        evidenceData,
      }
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
      { error: "Gagal memperbarui pengajuan pembetulan nilai." },
      { status: 500 }
    );
  }
}
