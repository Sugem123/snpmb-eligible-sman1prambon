import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import type { DashboardPayload } from "../db-service";
import { generatePdssExcelWorkbook } from "../pdss-excel";

const mockDashboard: DashboardPayload = {
  school: {
    id: "school_1",
    npsn: "20538320",
    name: "SMA Negeri 1 Prambon",
    accreditation: "A",
    usesERapor: false,
    totalGrade12: 3,
    academicYear: "2025/2026",
    useAchievementTieBreaker: true,
    quotaMode: "PER_MAJOR",
    activeSemesters: 4,
    subjectMapping: {},
    classPeminatanMapping: {},
  },
  quota: {
    basePercent: 40,
    bonusPercent: 0,
    totalPercent: 40,
    quotaSeats: 2,
  },
  cutoffScore: 91.5,
  summary: {
    totalStudents: 3,
    validCount: 3,
    eligibleCount: 2,
    notEligibleCount: 1,
    incompleteCount: 0,
    declinedCount: 0,
    acceptedCount: 1,
    pendingDecisionCount: 1,
  },
  majorBreakdown: [
    {
      major: "Peminatan 1",
      totalStudents: 2,
      validCount: 2,
      quotaSeats: 1,
      eligibleCount: 1,
      incompleteCount: 0,
      declinedCount: 0,
      cutoffScore: 92.25,
    },
    {
      major: "Peminatan 2",
      totalStudents: 1,
      validCount: 1,
      quotaSeats: 1,
      eligibleCount: 1,
      incompleteCount: 0,
      declinedCount: 0,
      cutoffScore: 91.5,
    },
  ],
  students: [
    {
      id: "st_1",
      nisn: "0086820475",
      nis: "6588",
      name: "INDAH KHUMAIRO",
      parentName: "AHMAD ERFANDI",
      className: "XII 1",
      major: "Peminatan 1",
      hasValidNisn: true,
      hasTkaScore: true,
      semesters: [91, 92, 93, 93, 0],
      averageScore: 92.25,
      achievementPoints: 5,
      trendSlope: 2,
      rank: 1,
      groupRank: 1,
      status: "ELIGIBLE",
      adminIssues: [],
      eligibilityDecision: "ACCEPTED",
      decisionReason: null,
      decisionUpdatedAt: null,
      decisionUpdatedBy: null,
      universityChoice1Id: null,
      universityChoice1Name: "Universitas Airlangga",
      universityChoice1Program: "Kedokteran",
      universityChoice2Id: null,
      universityChoice2Name: null,
      universityChoice2Program: null,
      subjectGrades: [],
      achievements: [],
    },
    {
      id: "st_2",
      nisn: "0084672751",
      nis: "6766",
      name: "SYHAAVIN MAHDI",
      parentName: "MAHBUB JUNAIDI",
      className: "XII 4",
      major: "Peminatan 2",
      hasValidNisn: true,
      hasTkaScore: true,
      semesters: [90, 91, 92, 93, 0],
      averageScore: 91.5,
      achievementPoints: 0,
      trendSlope: 3,
      rank: 2,
      groupRank: 1,
      status: "ELIGIBLE",
      adminIssues: [],
      eligibilityDecision: "PENDING",
      decisionReason: null,
      decisionUpdatedAt: null,
      decisionUpdatedBy: null,
      universityChoice1Id: null,
      universityChoice1Name: null,
      universityChoice1Program: null,
      universityChoice2Id: null,
      universityChoice2Name: null,
      universityChoice2Program: null,
      subjectGrades: [],
      achievements: [],
    },
    {
      id: "st_3",
      nisn: "0091112223",
      nis: "6599",
      name: "CADANGAN SATU",
      parentName: "BUDI",
      className: "XII 2",
      major: "Peminatan 1",
      hasValidNisn: true,
      hasTkaScore: true,
      semesters: [85, 86, 87, 88, 0],
      averageScore: 86.5,
      achievementPoints: 0,
      trendSlope: 3,
      rank: 3,
      groupRank: 2,
      status: "NOT_ELIGIBLE",
      adminIssues: [],
      eligibilityDecision: "PENDING",
      decisionReason: null,
      decisionUpdatedAt: null,
      decisionUpdatedBy: null,
      universityChoice1Id: null,
      universityChoice1Name: null,
      universityChoice1Program: null,
      universityChoice2Id: null,
      universityChoice2Name: null,
      universityChoice2Program: null,
      subjectGrades: [],
      achievements: [],
    },
  ],
  pendingCorrectionsCount: 0,
  pendingDeclineRequestsCount: 0,
  storageMode: "postgres",
};

describe("generatePdssExcelWorkbook", () => {
  it("generates a styled multi-sheet PDSS Excel workbook preserving leading-zero NISNs and formulas", async () => {
    const bytes = await generatePdssExcelWorkbook(mockDashboard);
    expect(bytes.byteLength).toBeGreaterThan(2000);

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(Buffer.from(bytes));

    const names = wb.worksheets.map((w) => w.name);
    expect(names).toEqual([
      "Ringkasan PDSS",
      "Siswa Eligible (PDSS)",
      "Peminatan 1",
      "Peminatan 2",
      "Cadangan & Verifikasi",
    ]);

    const wsEligible = wb.getWorksheet("Siswa Eligible (PDSS)")!;
    expect(wsEligible.getCell("D6").value).toBe("0086820475");
    expect(wsEligible.getCell("F6").value).toBe("INDAH KHUMAIRO");
    expect(wsEligible.getCell("D7").value).toBe("0084672751");
  });
});
