import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { parseGradesCsv } from "@/lib/csv";
import { ApiError, importParsedCsvStudents } from "@/lib/db-service";

const importJsonSchema = z.object({
  csvText: z
    .string()
    .min(1, "Konten CSV tidak boleh kosong."),
});

export async function POST(req: Request) {
  const auth = await requireRole(["ADMIN", "PANITIA"]);
  if ("error" in auth) return auth.error;

  try {
    const contentType = req.headers.get("content-type") ?? "";
    let csvText = "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file");
      const rawText = formData.get("csvText");

      if (file instanceof File) {
        csvText = await file.text();
      } else if (typeof rawText === "string") {
        csvText = rawText;
      } else {
        return NextResponse.json(
          { error: "File CSV tidak ditemukan dalam form upload." },
          { status: 400 }
        );
      }
    } else {
      const body: unknown = await req.json();
      const parsed = importJsonSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          {
            error: "Data CSV tidak valid.",
            issues: parsed.error.flatten().fieldErrors,
          },
          { status: 400 }
        );
      }
      csvText = parsed.data.csvText;
    }

    const csvResult = parseGradesCsv(csvText);

    if (csvResult.format === "UNKNOWN" || csvResult.students.length === 0) {
      return NextResponse.json(
        {
          error:
            csvResult.errors[0] ??
            "Tidak ada data siswa valid yang dapat diimpor dari file CSV.",
          format: csvResult.format,
          errors: csvResult.errors,
        },
        { status: 400 }
      );
    }

    const { importedCount, updatedCount, dashboard } =
      await importParsedCsvStudents(csvResult.students);

    return NextResponse.json(
      {
        format: csvResult.format,
        importedCount,
        updatedCount,
        errors: csvResult.errors,
        dashboard,
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Gagal mengimpor file CSV nilai rapor." },
      { status: 500 }
    );
  }
}
