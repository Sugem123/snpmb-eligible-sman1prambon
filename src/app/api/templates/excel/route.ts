import { NextResponse } from "next/server";
import {
  generateERaporLedgerTemplateXlsx,
  generateStudentsTemplateXlsx,
} from "@/lib/excel";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const type = (searchParams.get("type") ?? "students").toLowerCase();

  if (type === "ledger") {
    const bytes = generateERaporLedgerTemplateXlsx();
    return new NextResponse(Buffer.from(bytes), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition":
          'attachment; filename="template-leger-erapor-s1-s5.xlsx"',
      },
    });
  }

  const bytes = generateStudentsTemplateXlsx();
  return new NextResponse(Buffer.from(bytes), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition":
        'attachment; filename="template-data-siswa-snpmb.xlsx"',
    },
  });
}
