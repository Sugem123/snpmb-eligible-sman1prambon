import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { ApiError, getDashboardData } from "@/lib/db-service";
import { generatePdssExcelWorkbook } from "@/lib/pdss-excel";

export async function GET() {
  const auth = await requireRole(["ADMIN", "PANITIA"]);
  if ("error" in auth) return auth.error;

  try {
    const dashboard = await getDashboardData();
    const eligibleCount = dashboard.students.filter(
      (s) => s.status === "ELIGIBLE"
    ).length;

    if (eligibleCount === 0) {
      return NextResponse.json(
        { error: "Belum ada siswa berstatus ELIGIBLE untuk diekspor ke PDSS." },
        { status: 400 }
      );
    }

    const bytes = await generatePdssExcelWorkbook(dashboard);
    const safeSchool = dashboard.school.name
      .replace(/[^a-zA-Z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "");
    const safeNpsn = dashboard.school.npsn.replace(/[^a-zA-Z0-9]/g, "");
    const filename = `Data_Eligible_PDSS_${safeSchool}_${safeNpsn}.xlsx`;

    return new NextResponse(Buffer.from(bytes), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Gagal menghasilkan file Excel PDSS." },
      { status: 500 }
    );
  }
}
