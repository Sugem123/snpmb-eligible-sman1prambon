import { NextResponse } from "next/server";
import { getDashboardData } from "@/lib/db-service";

export async function GET() {
  try {
    const dashboard = await getDashboardData();
    const eligible = dashboard.students.find((s) => s.status === "ELIGIBLE");
    const reserve = dashboard.students.find((s) => s.status === "NOT_ELIGIBLE");

    return NextResponse.json(
      {
        eligible: eligible
          ? {
              nisn: eligible.nisn,
              name: eligible.name,
              className: eligible.className,
              major: eligible.major,
            }
          : null,
        reserve: reserve
          ? {
              nisn: reserve.nisn,
              name: reserve.name,
              className: reserve.className,
              major: reserve.major,
            }
          : null,
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { eligible: null, reserve: null },
      { status: 200 }
    );
  }
}
