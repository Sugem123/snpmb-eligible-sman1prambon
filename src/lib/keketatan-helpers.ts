import type { Accreditation } from "./eligibility";

export type KeketatanJalur = "snbp" | "snbt";

export type KeketatanTier = "SANGAT_KETAT" | "KETAT" | "SEDANG" | "LONGGAR";

export type KeketatanSortBy =
  | "keketatan_asc"
  | "keketatan_desc"
  | "peminat_desc"
  | "daya_tampung_desc"
  | "nama_asc";

export interface KeketatanYearStat {
  daya_tampung: number;
  peminat: number;
  keketatan: number;
}

export interface KeketatanMeta {
  tahun_tersedia: string[];
  tahun_aktif: string;
  sumber: string;
  terakhir_diperbarui: string;
  total_universitas: number;
  total_prodi: number;
  total_prodi_snbp?: number;
  total_prodi_snbt?: number;
  disclaimer: string;
}

export interface KeketatanUniversitySummary {
  id: string;
  datasetUniversityId: string | null;
  nama: string;
  singkatan: string;
  wilayah: string;
  totalProdi: number;
}

export interface KeketatanProgramItem {
  id: string;
  universityId: string;
  datasetUniversityId: string | null;
  universityName: string;
  universityCode: string;
  wilayah: string;
  prodiName: string;
  jenjang: string;
  jalur: KeketatanJalur;
  portofolio: string;
  jenisPtn: string;
  dayaTampung: number;
  peminat: number;
  keketatan: number;
  tier: KeketatanTier;
  history: Record<string, KeketatanYearStat>;
}

export interface KeketatanSearchResponse {
  jalur: KeketatanJalur;
  meta: KeketatanMeta;
  universities: KeketatanUniversitySummary[];
  wilayahList: string[];
  jenjangList: string[];
  total: number;
  items: KeketatanProgramItem[];
}

export interface SnbpChanceEstimate {
  label:
    | "Sangat Berpeluang"
    | "Berpeluang"
    | "Kompetitif"
    | "Perlu Strategi"
    | "Sangat Kompetitif";
  score: number;
  tone: "emerald" | "teal" | "indigo" | "amber" | "rose";
  note: string;
}

export function classifyKeketatanTier(keketatan: number): KeketatanTier {
  if (keketatan < 5) return "SANGAT_KETAT";
  if (keketatan < 15) return "KETAT";
  if (keketatan < 30) return "SEDANG";
  return "LONGGAR";
}

/**
 * Mengestimasi peluang SNBP siswa terhadap sebuah Program Studi berdasarkan
 * rata-rata rapor S1-S5, akreditasi sekolah, poin prestasi, dan rasio keketatan prodi.
 * Terinspirasi dari kalkulator peluang Portal_Keketatan_SNPMB (indikatif/edukatif).
 */
export function estimateSnbpChance(params: {
  overallAvg: number;
  accreditation: Accreditation;
  achievementPts: number;
  keketatan: number;
}): SnbpChanceEstimate {
  const { overallAvg, accreditation, achievementPts, keketatan } = params;

  const accreditationBonus =
    accreditation === "A" ? 4 : accreditation === "B" ? 2 : 0;
  const achievementBonus = Math.min(Math.max(0, achievementPts) * 0.12, 5);
  const studentComposite = overallAvg + accreditationBonus + achievementBonus;

  let requiredBenchmark = 78;
  if (keketatan < 2) {
    requiredBenchmark = 94;
  } else if (keketatan < 5) {
    requiredBenchmark = 90.5;
  } else if (keketatan < 15) {
    requiredBenchmark = 86.5;
  } else if (keketatan < 30) {
    requiredBenchmark = 82.5;
  }

  const diff = studentComposite - requiredBenchmark;
  const rawScore = Math.round(
    Math.min(98, Math.max(12, 68 + diff * 4.2))
  );

  if (diff >= 5) {
    return {
      label: "Sangat Berpeluang",
      score: rawScore,
      tone: "emerald",
      note: "Skor komposit rapor & akreditasi Anda melampaui ambang persaingan prodi ini.",
    };
  }
  if (diff >= 1.5) {
    return {
      label: "Berpeluang",
      score: rawScore,
      tone: "teal",
      note: "Profil akademik Anda kompetitif dan sesuai untuk dijadikan pilihan utama.",
    };
  }
  if (diff >= -2) {
    return {
      label: "Kompetitif",
      score: rawScore,
      tone: "indigo",
      note: "Persaingan cukup seimbang; portofolio prestasi & konsistensi nilai akan sangat membantu.",
    };
  }
  if (diff >= -5.5) {
    return {
      label: "Perlu Strategi",
      score: rawScore,
      tone: "amber",
      note: "Keketatan prodi relatif tinggi; pertimbangkan prodi alternatif yang lebih aman di Pilihan 2.",
    };
  }
  return {
    label: "Sangat Kompetitif",
    score: rawScore,
    tone: "rose",
    note: "Keketatan sangat tinggi dibandingkan rata-rata saat ini; disarankan menyiapkan cadangan realistis.",
  };
}
