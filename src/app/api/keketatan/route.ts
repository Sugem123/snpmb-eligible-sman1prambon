import { NextResponse } from "next/server";
import {
  searchKeketatanPrograms,
  type KeketatanJalur,
  type KeketatanSortBy,
} from "@/lib/keketatan";

const VALID_SORT_BY = new Set<KeketatanSortBy>([
  "keketatan_asc",
  "keketatan_desc",
  "peminat_desc",
  "daya_tampung_desc",
  "nama_asc",
]);

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);

    const rawJalur = (searchParams.get("jalur") ?? "snbp").toLowerCase();
    const jalur: KeketatanJalur = rawJalur === "snbt" ? "snbt" : "snbp";
    const q = searchParams.get("q") ?? undefined;
    const university = searchParams.get("university") ?? undefined;
    const jenjang = searchParams.get("jenjang") ?? undefined;
    const wilayah = searchParams.get("wilayah") ?? undefined;
    const tier = searchParams.get("tier") ?? undefined;

    const rawSort = searchParams.get("sortBy") ?? "keketatan_asc";
    const sortBy: KeketatanSortBy = VALID_SORT_BY.has(
      rawSort as KeketatanSortBy
    )
      ? (rawSort as KeketatanSortBy)
      : "keketatan_asc";

    const rawLimit = Number(searchParams.get("limit") ?? "24");
    const limit = Number.isFinite(rawLimit)
      ? Math.min(250, Math.max(1, Math.floor(rawLimit)))
      : 24;

    const rawOffset = Number(searchParams.get("offset") ?? "0");
    const offset = Number.isFinite(rawOffset)
      ? Math.max(0, Math.floor(rawOffset))
      : 0;

    const result = searchKeketatanPrograms({
      jalur,
      q,
      university,
      jenjang,
      wilayah,
      tier,
      sortBy,
      limit,
      offset,
    });

    return NextResponse.json(result, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Gagal memuat data keketatan SNPMB." },
      { status: 500 }
    );
  }
}
