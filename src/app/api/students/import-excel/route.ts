import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import {
  ApiError,
  getSchoolMappings,
  importStudentsFromExcel,
} from "@/lib/db-service";
import { parseStudentsExcel } from "@/lib/excel";

export async function POST(req: Request) {
  const auth = await requireRole(["ADMIN", "PANITIA"]);
  if ("error" in auth) return auth.error;

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const replaceRaw = formData.get("replaceExisting");
    const replaceExisting =
      replaceRaw === "true" || replaceRaw === "1" || replaceRaw === "on";

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "File Excel (.xlsx / .xls) wajib diunggah." },
        { status: 400 }
      );
    }

    const { classPeminatanMapping } = await getSchoolMappings();
    const buffer = await file.arrayBuffer();
    const parsed = parseStudentsExcel(buffer, {
      classMapping: classPeminatanMapping,
    });

    if (parsed.students.length === 0) {
      return NextResponse.json(
        {
          error:
            parsed.errors[0] ??
            "Tidak ditemukan data siswa yang valid pada file Excel.",
          errors: parsed.errors,
        },
        { status: 400 }
      );
    }

    const { importedCount, updatedCount, dashboard } =
      await importStudentsFromExcel(parsed.students, { replaceExisting });

    return NextResponse.json(
      {
        importedCount,
        updatedCount,
        rowCount: parsed.rowCount,
        errors: parsed.errors,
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
      { error: "Gagal memproses file Excel data siswa." },
      { status: 500 }
    );
  }
}
