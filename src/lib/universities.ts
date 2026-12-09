import rawUniversities from "../data/universities.json";

export interface UniversityItem {
  id: string;
  name: string;
  code: string;
  city: string;
  region: string;
  type: string;
  logoUrl: string | null;
  totalMajors: number;
  totalQuota: number;
  totalApplicants: number;
}

const UNIVERSITIES: readonly UniversityItem[] =
  rawUniversities as UniversityItem[];

const UNIVERSITY_BY_ID = new Map<string, UniversityItem>(
  UNIVERSITIES.map((u) => [u.id, u])
);

const UNIVERSITY_BY_CODE = new Map<string, UniversityItem>(
  UNIVERSITIES.map((u) => [u.code.toUpperCase(), u])
);

const UNIQUE_REGIONS: readonly string[] = Array.from(
  new Set(UNIVERSITIES.map((u) => u.region).filter((r) => r.length > 0))
).sort((a, b) => a.localeCompare(b, "id"));

export function getAllUniversities(): UniversityItem[] {
  return [...UNIVERSITIES];
}

export function findUniversityById(
  id: string | null | undefined
): UniversityItem | null {
  if (!id) return null;
  return UNIVERSITY_BY_ID.get(id.trim()) ?? null;
}

export function findUniversityByCode(
  code: string | null | undefined
): UniversityItem | null {
  if (!code) return null;
  return UNIVERSITY_BY_CODE.get(code.trim().toUpperCase()) ?? null;
}

export function getUniversityRegions(): string[] {
  return [...UNIQUE_REGIONS];
}

export function searchUniversities(
  query: string,
  region?: string
): UniversityItem[] {
  const q = query.trim().toLowerCase();
  const r = region?.trim().toLowerCase() ?? "";

  return UNIVERSITIES.filter((u) => {
    if (r && r !== "all" && u.region.toLowerCase() !== r) {
      return false;
    }
    if (!q) return true;
    return (
      u.name.toLowerCase().includes(q) ||
      u.code.toLowerCase().includes(q) ||
      u.city.toLowerCase().includes(q) ||
      u.region.toLowerCase().includes(q)
    );
  });
}
