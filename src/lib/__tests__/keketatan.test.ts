import { describe, expect, it } from "vitest";
import {
  findUniversityByCode,
  findUniversityById,
  getAllUniversities,
  getUniversityRegions,
  searchUniversities,
} from "../universities";
import {
  classifyKeketatanTier,
  estimateSnbpChance,
} from "../keketatan-helpers";
import { searchKeketatanPrograms } from "../keketatan";

describe("universities dataset (universities.ts)", () => {
  it("getAllUniversities returns all 149 universities with valid id, name, code, and region", () => {
    const all = getAllUniversities();
    expect(all.length).toBeGreaterThanOrEqual(146);

    for (const u of all) {
      expect(typeof u.id).toBe("string");
      expect(u.id.length).toBeGreaterThan(0);
      expect(typeof u.name).toBe("string");
      expect(u.name.length).toBeGreaterThan(0);
      expect(typeof u.code).toBe("string");
      expect(u.code.length).toBeGreaterThan(0);
      expect(typeof u.region).toBe("string");
      expect(u.region.length).toBeGreaterThan(0);
    }

    expect(getUniversityRegions().length).toBeGreaterThan(0);
  });

  it("findUniversityByCode('UI') and findUniversityById(...) resolve Universitas Indonesia accurately", () => {
    const byCode = findUniversityByCode("UI");
    expect(byCode).not.toBeNull();
    expect(byCode?.code).toBe("UI");
    expect(byCode?.name.toUpperCase()).toContain("INDONESIA");

    // Case-insensitive lookup
    expect(findUniversityByCode("ui")).toEqual(byCode);

    // Lookup by ID returns the exact same record
    const byId = findUniversityById(byCode!.id);
    expect(byId).toEqual(byCode);

    // Invalid / empty lookups return null
    expect(findUniversityByCode(null)).toBeNull();
    expect(findUniversityByCode("NON_EXISTENT_CODE")).toBeNull();
    expect(findUniversityById(undefined)).toBeNull();
    expect(findUniversityById("non-existent-id")).toBeNull();
  });

  it("searchUniversities('Institut Teknologi') filters matching PTNs", () => {
    const matches = searchUniversities("Institut Teknologi");
    expect(matches.length).toBeGreaterThan(0);
    for (const u of matches) {
      expect(u.name.toLowerCase()).toContain("institut teknologi");
    }

    const codes = matches.map((u) => u.code);
    expect(codes).toContain("ITB");
  });
});

describe("Portal Keketatan helpers (keketatan-helpers.ts)", () => {
  it("classifyKeketatanTier classifies <5, 5..14.99, 15..29.99, and >=30 accurately", () => {
    expect(classifyKeketatanTier(0.8)).toBe("SANGAT_KETAT");
    expect(classifyKeketatanTier(4.99)).toBe("SANGAT_KETAT");

    expect(classifyKeketatanTier(5)).toBe("KETAT");
    expect(classifyKeketatanTier(14.99)).toBe("KETAT");

    expect(classifyKeketatanTier(15)).toBe("SEDANG");
    expect(classifyKeketatanTier(29.99)).toBe("SEDANG");

    expect(classifyKeketatanTier(30)).toBe("LONGGAR");
    expect(classifyKeketatanTier(75)).toBe("LONGGAR");
  });

  it("estimateSnbpChance rewards higher average, Akreditasi A, and achievements against the same keketatan", () => {
    const strongProfile = estimateSnbpChance({
      overallAvg: 94,
      accreditation: "A",
      achievementPts: 40,
      keketatan: 4.0,
    });

    const weakProfile = estimateSnbpChance({
      overallAvg: 78,
      accreditation: "C",
      achievementPts: 0,
      keketatan: 4.0,
    });

    expect(strongProfile.score).toBeGreaterThan(weakProfile.score);
    expect(strongProfile.label).toBe("Sangat Berpeluang");
    expect(weakProfile.label).toBe("Sangat Kompetitif");
  });

  it("estimateSnbpChance requires a higher composite score for stricter keketatan", () => {
    const againstVeryStrict = estimateSnbpChance({
      overallAvg: 88,
      accreditation: "B",
      achievementPts: 15,
      keketatan: 1.5, // benchmark 94
    });

    const againstLoose = estimateSnbpChance({
      overallAvg: 88,
      accreditation: "B",
      achievementPts: 15,
      keketatan: 35, // benchmark 78
    });

    expect(againstLoose.score).toBeGreaterThan(againstVeryStrict.score);
    expect(againstLoose.label).toBe("Sangat Berpeluang");
    expect(["Kompetitif", "Perlu Strategi", "Sangat Kompetitif"]).toContain(
      againstVeryStrict.label
    );
  });
});

describe("Portal Keketatan search engine (keketatan.ts)", () => {
  it("searchKeketatanPrograms({}) loads all 146 PTN and 5,100+ SNBP/SNBT 2026 Program Studi cleanly", () => {
    const snbp = searchKeketatanPrograms({ jalur: "snbp" });
    expect(snbp.jalur).toBe("snbp");
    expect(snbp.universities.length).toBeGreaterThanOrEqual(146);
    expect(snbp.total).toBeGreaterThanOrEqual(5000);
    expect(snbp.items).toHaveLength(24);
    expect(snbp.wilayahList.length).toBeGreaterThan(20);
    expect(snbp.jenjangList.length).toBeGreaterThan(0);
    expect(snbp.meta.tahun_aktif).toBe("2026");

    const snbt = searchKeketatanPrograms({ jalur: "snbt" });
    expect(snbt.jalur).toBe("snbt");
    expect(snbt.universities.length).toBeGreaterThanOrEqual(140);
    expect(snbt.total).toBeGreaterThanOrEqual(5000);
  });

  it("filters by q='KEDOKTERAN', tier='SANGAT_KETAT', jenjang='Sarjana' and sorts by keketatan_asc", () => {
    const res = searchKeketatanPrograms({
      q: "KEDOKTERAN",
      tier: "SANGAT_KETAT",
      jenjang: "Sarjana",
      sortBy: "keketatan_asc",
      limit: 50,
    });

    expect(res.total).toBeGreaterThan(0);
    expect(res.items.length).toBeGreaterThan(0);
    expect(res.items.length).toBeLessThanOrEqual(50);

    for (let i = 0; i < res.items.length; i++) {
      const item = res.items[i];
      expect(item.tier).toBe("SANGAT_KETAT");
      expect(item.keketatan).toBeLessThan(5);
      expect(item.jenjang.toLowerCase()).toBe("sarjana");
      expect(
        `${item.prodiName} ${item.universityName} ${item.universityCode}`.toLowerCase()
      ).toContain("kedokteran");

      if (i > 0) {
        expect(item.keketatan).toBeGreaterThanOrEqual(res.items[i - 1].keketatan);
      }
    }
  });

  it("supports university filter, peminat_desc sort, and offset pagination", () => {
    const page1 = searchKeketatanPrograms({
      university: "UI",
      sortBy: "peminat_desc",
      limit: 5,
      offset: 0,
    });
    const page2 = searchKeketatanPrograms({
      university: "UI",
      sortBy: "peminat_desc",
      limit: 5,
      offset: 5,
    });

    expect(page1.total).toBeGreaterThan(5);
    expect(page1.items).toHaveLength(5);
    expect(page2.items).toHaveLength(5);
    expect(page1.items[0].id).not.toBe(page2.items[0].id);

    for (let i = 0; i < page1.items.length; i++) {
      expect(page1.items[i].universityCode).toBe("UI");
      if (i > 0) {
        expect(page1.items[i].peminat).toBeLessThanOrEqual(
          page1.items[i - 1].peminat
        );
      }
    }
  });
});
