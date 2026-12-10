import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import {
  ApiError,
  getSchoolMappings,
  importLedgerFromExcel,
} from "@/lib/db-service";
import { parseERaporLedgerExcel } from "@/lib/excel";

export async function POST(req: Request) {
  const auth = await requireRole(["ADMIN", "PANITIA"]);
  if ("error" in auth) return auth.error;

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const replaceRaw = formData.get("replaceExisting");
    const replaceExisting =
      replaceRaw === "true" || replaceRaw === "1" || replaceRaw === "on";

    const semesterOverrideRaw = formData.get("semesterOverride");
    const semesterOverrideNum =
      typeof semesterOverrideRaw === "string" && semesterOverrideRaw.trim()
        ? Number(semesterOverrideRaw)
        : undefined;
    const semesterOverride =
      semesterOverrideNum !== undefined &&
      Number.isInteger(semesterOverrideNum) &&
      semesterOverrideNum >= 1 &&
      semesterOverrideNum <= 5
        ? semesterOverrideNum
        : undefined;

    const activeSemestersRaw = formData.get("activeSemesters");
    const activeSemesters: 4 | 5 | undefined =
      activeSemestersRaw === "4"
        ? 4
        : activeSemestersRaw === "5"
          ? 5
          : undefined;

    let classMapping: Record<string, string> | undefined;
    const mappingRaw = formData.get("classMapping");
    if (typeof mappingRaw === "string" && mappingRaw.trim()) {
      try {
        const parsedMap = JSON.parse(mappingRaw) as unknown;
        if (parsedMap && typeof parsedMap === "object" && !Array.isArray(parsedMap)) {
          classMapping = {};
          for (const [k, v] of Object.entries(parsedMap as Record<string, unknown>)) {
            if (typeof v === "string" && v.trim()) {
              classMapping[k] = v.trim();
            }
          }
        }
      } catch {
        return NextResponse.json(
          { error: "Format JSON classMapping tidak valid." },
          { status: 400 }
        );
      }
    }

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "File Excel leger e-Rapor (.xlsx / .xls) wajib diunggah." },
        { status: 400 }
      );
    }

    const { subjectMapping } = await getSchoolMappings();

    const buffer = await file.arrayBuffer();
    const parsed = parseERaporLedgerExcel(buffer, {
      classMapping,
      subjectMapping,
      semesterOverride,
      autoDetectPeminatan: true,
    });

    if (parsed.students.length === 0) {
      return NextResponse.json(
        {
          error:
            parsed.errors[0] ??
            "Tidak ditemukan data nilai leger siswa yang valid pada file Excel.",
          detectedSheets: parsed.detectedSheets,
          errors: parsed.errors,
        },
        { status: 400 }
      );
    }

    const effectiveDetectedMapping =
      Object.keys(parsed.detectedClassMapping).length > 0
        ? { ...parsed.detectedClassMapping, ...(classMapping ?? {}) }
        : classMapping;

    const { importedCount, updatedCount, gradesImportedCount, dashboard } =
      await importLedgerFromExcel(parsed.students, {
        replaceExisting,
        activeSemesters,
        detectedClassMapping: effectiveDetectedMapping,
      });

    return NextResponse.json(
      {
        detectedSheets: parsed.detectedSheets,
        detectedPeminatanGroups: parsed.detectedPeminatanGroups,
        importedCount,
        updatedCount,
        gradesImportedCount,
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
      { error: "Gagal mengimpor file Excel leger e-Rapor." },
      { status: 500 }
    );
  }
}
