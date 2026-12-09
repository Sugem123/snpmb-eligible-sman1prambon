import fs from "node:fs";
import path from "node:path";
import { findUniversityByCode } from "./universities";
import {
  classifyKeketatanTier,
  estimateSnbpChance,
  type KeketatanJalur,
  type KeketatanMeta,
  type KeketatanProgramItem,
  type KeketatanSearchResponse,
  type KeketatanSortBy,
  type KeketatanTier,
  type KeketatanUniversitySummary,
  type KeketatanYearStat,
  type SnbpChanceEstimate,
} from "./keketatan-helpers";

export {
  classifyKeketatanTier,
  estimateSnbpChance,
  type KeketatanJalur,
  type KeketatanMeta,
  type KeketatanProgramItem,
  type KeketatanSearchResponse,
  type KeketatanSortBy,
  type KeketatanTier,
  type KeketatanUniversitySummary,
  type KeketatanYearStat,
  type SnbpChanceEstimate,
};

interface RawProdiEntry {
  kode_prodi?: string;
  nama: string;
  jenjang: string;
  portofolio?: string;
  daya_tampung: number;
  peminat: number;
  keketatan: number;
  history?: Record<string, KeketatanYearStat>;
}

interface RawUniversitasEntry {
  id: string;
  kode_ptn?: string;
  dataset_id?: string | null;
  nama: string;
  singkatan: string;
  wilayah: string;
  jenis?: string;
  jumlah_prodi_snbp?: number;
  jumlah_prodi_snbt?: number;
  prodi?: {
    snbp?: RawProdiEntry[];
    snbt?: RawProdiEntry[];
  };
}

interface RawKeketatanDataset {
  meta: KeketatanMeta;
  universitas: RawUniversitasEntry[];
}

interface LoadedKeketatanCache {
  meta: KeketatanMeta;
  universitiesByJalur: Record<KeketatanJalur, KeketatanUniversitySummary[]>;
  wilayahList: string[];
  jenjangList: string[];
  programsByJalur: Record<KeketatanJalur, KeketatanProgramItem[]>;
}

let cachedDataset: LoadedKeketatanCache | null = null;

function loadKeketatanDataset(): LoadedKeketatanCache {
  if (cachedDataset) return cachedDataset;

  const filePath = path.join(
    process.cwd(),
    "src",
    "data",
    "keketatan-snpmb.json"
  );
  const rawJson = fs.readFileSync(filePath, "utf8");
  const parsed = JSON.parse(rawJson) as RawKeketatanDataset;

  const universitiesByJalur: Record<KeketatanJalur, KeketatanUniversitySummary[]> = {
    snbp: [],
    snbt: [],
  };
  const programsByJalur: Record<KeketatanJalur, KeketatanProgramItem[]> = {
    snbp: [],
    snbt: [],
  };
  const wilayahSet = new Set<string>();
  const jenjangSet = new Set<string>();

  for (const u of parsed.universitas) {
    const matched = findUniversityByCode(u.singkatan);
    const datasetUniversityId = u.dataset_id ?? matched?.id ?? null;
    const jenisPtn = u.jenis ?? "AKADEMIK";

    if (u.wilayah) wilayahSet.add(u.wilayah);

    for (const jalur of ["snbp", "snbt"] as const) {
      const list = u.prodi?.[jalur] ?? [];
      if (list.length > 0) {
        universitiesByJalur[jalur].push({
          id: u.id,
          datasetUniversityId,
          nama: u.nama,
          singkatan: u.singkatan,
          wilayah: u.wilayah,
          totalProdi: list.length,
        });
      }

      list.forEach((p, idx) => {
        if (p.jenjang) jenjangSet.add(p.jenjang);
        const keketatan =
          typeof p.keketatan === "number" && Number.isFinite(p.keketatan)
            ? p.keketatan
            : p.peminat > 0
              ? Math.round((p.daya_tampung / p.peminat) * 10000) / 100
              : 100;

        programsByJalur[jalur].push({
          id: `${jalur}__${u.id}__${idx}_${p.nama.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`,
          universityId: u.id,
          datasetUniversityId,
          universityName: u.nama,
          universityCode: u.singkatan,
          wilayah: u.wilayah,
          prodiName: p.nama,
          jenjang: p.jenjang || "Sarjana",
          jalur,
          portofolio: p.portofolio || "Tidak Ada",
          jenisPtn,
          dayaTampung: Number(p.daya_tampung) || 0,
          peminat: Number(p.peminat) || 0,
          keketatan,
          tier: classifyKeketatanTier(keketatan),
          history: p.history ?? {},
        });
      });
    }
  }

  universitiesByJalur.snbp.sort((a, b) => a.nama.localeCompare(b.nama, "id"));
  universitiesByJalur.snbt.sort((a, b) => a.nama.localeCompare(b.nama, "id"));

  cachedDataset = {
    meta: parsed.meta,
    universitiesByJalur,
    wilayahList: Array.from(wilayahSet).sort((a, b) =>
      a.localeCompare(b, "id")
    ),
    jenjangList: Array.from(jenjangSet).sort((a, b) =>
      a.localeCompare(b, "id")
    ),
    programsByJalur,
  };

  return cachedDataset;
}

export interface SearchKeketatanParams {
  jalur?: KeketatanJalur;
  q?: string;
  university?: string;
  jenjang?: string;
  wilayah?: string;
  tier?: string;
  sortBy?: KeketatanSortBy;
  limit?: number;
  offset?: number;
}

export function searchKeketatanPrograms(
  params: SearchKeketatanParams = {}
): KeketatanSearchResponse {
  const data = loadKeketatanDataset();
  const jalur: KeketatanJalur = params.jalur === "snbt" ? "snbt" : "snbp";
  const sourcePrograms = data.programsByJalur[jalur];
  const sourceUniversities = data.universitiesByJalur[jalur];

  const q = params.q?.trim().toLowerCase() ?? "";
  const university = params.university?.trim().toLowerCase() ?? "";
  const jenjang = params.jenjang?.trim().toLowerCase() ?? "";
  const wilayah = params.wilayah?.trim().toLowerCase() ?? "";
  const tier = params.tier?.trim().toUpperCase() ?? "";
  const sortBy: KeketatanSortBy = params.sortBy ?? "keketatan_asc";
  const limit = Math.min(100, Math.max(1, params.limit ?? 24));
  const offset = Math.max(0, params.offset ?? 0);

  let filtered = sourcePrograms.filter((item) => {
    if (
      university &&
      university !== "all" &&
      item.universityId.toLowerCase() !== university &&
      item.universityCode.toLowerCase() !== university &&
      item.universityName.toLowerCase() !== university
    ) {
      return false;
    }
    if (
      jenjang &&
      jenjang !== "all" &&
      item.jenjang.toLowerCase() !== jenjang
    ) {
      return false;
    }
    if (
      wilayah &&
      wilayah !== "all" &&
      item.wilayah.toLowerCase() !== wilayah
    ) {
      return false;
    }
    if (tier && tier !== "ALL" && item.tier !== tier) {
      return false;
    }
    if (q) {
      const hay = `${item.prodiName} ${item.universityName} ${item.universityCode} ${item.wilayah} ${item.jenjang}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  filtered = [...filtered].sort((a, b) => {
    switch (sortBy) {
      case "keketatan_desc":
        return b.keketatan - a.keketatan;
      case "peminat_desc":
        return b.peminat - a.peminat;
      case "daya_tampung_desc":
        return b.dayaTampung - a.dayaTampung;
      case "nama_asc":
        return a.prodiName.localeCompare(b.prodiName, "id");
      case "keketatan_asc":
      default:
        return a.keketatan - b.keketatan;
    }
  });

  const total = filtered.length;
  const items = filtered.slice(offset, offset + limit);

  return {
    jalur,
    meta: {
      ...data.meta,
      total_universitas: sourceUniversities.length,
      total_prodi: sourcePrograms.length,
    },
    universities: sourceUniversities,
    wilayahList: data.wilayahList,
    jenjangList: data.jenjangList,
    total,
    items,
  };
}
