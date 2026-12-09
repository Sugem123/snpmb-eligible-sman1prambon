import { NextResponse } from "next/server";
import {
  getAllUniversities,
  getUniversityRegions,
  searchUniversities,
} from "@/lib/universities";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const query = searchParams.get("q") ?? "";
  const region = searchParams.get("region") ?? undefined;

  const universities =
    query.trim() || (region && region !== "all")
      ? searchUniversities(query, region)
      : getAllUniversities();

  return NextResponse.json(
    {
      universities,
      regions: getUniversityRegions(),
      total: universities.length,
    },
    { status: 200 }
  );
}
