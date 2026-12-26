import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import {
  ApiError,
  createCorrectionRequest,
  listCorrectionRequests,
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

const createCorrectionSchema = z.object({
  semester: z
    .number()
    .int("Semester harus bilangan bulat 1-5.")
    .min(1, "Semester minimal 1.")
    .max(5, "Semester maksimal 5."),
  subjectName: z
    .string()
    .trim()
    .min(1, "Nama mata pelajaran wajib diisi.")
    .max(100),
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

export async function GET() {
  const auth = await requireRole(["ADMIN", "PANITIA", "SISWA"]);
  if ("error" in auth) return auth.error;

  try {
    if (auth.user.role === "SISWA") {
      if (!auth.user.studentId) {
        return NextResponse.json(
          { corrections: [], storageMode: "memory" },
          { status: 200 }
        );
      }
      const result = await listCorrectionRequests(auth.user.studentId);
      return NextResponse.json(result, { status: 200 });
    }

    const result = await listCorrectionRequests();
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Gagal memuat daftar pengajuan pembetulan nilai." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const auth = await requireRole(["SISWA"]);
  if ("error" in auth) return auth.error;

  if (!auth.user.studentId) {
    return NextResponse.json(
      {
        error:
          "Akun Anda belum terhubung ke data siswa. Hubungi Administrator Sekolah.",
      },
      { status: 400 }
    );
  }

  try {
    const contentType = req.headers.get("content-type") || "";
    let rawPayload: {
      semester: number;
      subjectName: string;
      requestedScore: number;
      reason: string;
    };
    let evidenceFileName: string | null = null;
    let evidenceMimeType: string | null = null;
    let evidenceData: string | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      rawPayload = {
        semester: Number(formData.get("semester")),
        subjectName: String(formData.get("subjectName") ?? ""),
        requestedScore: Number(formData.get("requestedScore")),
        reason: String(formData.get("reason") ?? ""),
      };

      const file = formData.get("evidence");
      if (!(file instanceof File) || file.size === 0) {
        return NextResponse.json(
          {
            error:
              "Lampiran bukti scan rapor (PDF / JPG / PNG) wajib diunggah.",
          },
          { status: 400 }
        );
      }

      if (file.size > MAX_EVIDENCE_BYTES) {
        return NextResponse.json(
          {
            error:
              "Ukuran file scan rapor maksimal 3 MB. Silakan perkecil ukuran file terlebih dahulu.",
          },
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
    } else {
      const body = (await req.json()) as {
        semester: number;
        subjectName: string;
        requestedScore: number;
        reason: string;
      };
      rawPayload = body;
    }

    const parsed = createCorrectionSchema.safeParse(rawPayload);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data pengajuan pembetulan nilai tidak valid.",
          issues: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const result = await createCorrectionRequest(auth.user.studentId, {
      ...parsed.data,
      evidenceFileName,
      evidenceMimeType,
      evidenceData,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Gagal mengirim pengajuan pembetulan nilai." },
      { status: 500 }
    );
  }
}
