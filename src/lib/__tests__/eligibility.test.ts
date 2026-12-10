import { describe, expect, it } from "vitest";
import {
  aggregateSubjectGrades,
  calculateSchoolQuota,
  calculateTopAchievementPoints,
  evaluateEligibility,
  isValidNisnFormat,
  round2,
  type StudentRecord,
  type SubjectGradeInput,
} from "../eligibility";

function makeStudent(overrides: Partial<StudentRecord> & { id: string; nisn: string }): StudentRecord {
  return {
    name: `Siswa ${overrides.id}`,
    major: "MIPA",
    hasValidNisn: true,
    hasTkaScore: true,
    semesters: [88, 89, 90, 91, 92],
    achievementPoints: 0,
    ...overrides,
  };
}

describe("eligibility helpers", () => {
  it("rounds finite numbers to 2 decimals and guards non-finite values", () => {
    expect(round2(89.456)).toBe(89.46);
    expect(round2(90.005)).toBe(90.01);
    expect(round2(Number.NaN)).toBe(0);
    expect(round2(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it("validates NISN format as 8 to 10 digits", () => {
    expect(isValidNisnFormat("0081234561")).toBe(true); // 10 digits
    expect(isValidNisnFormat("12345678")).toBe(true); // 8 digits
    expect(isValidNisnFormat(" 008123456 ")).toBe(true); // 9 digits with whitespace
    expect(isValidNisnFormat("1234567")).toBe(false); // 7 digits
    expect(isValidNisnFormat("12345678901")).toBe(false); // 11 digits
    expect(isValidNisnFormat("00812345AB")).toBe(false); // non-numeric
    expect(isValidNisnFormat("")).toBe(false);
  });
});

describe("aggregateSubjectGrades", () => {
  it("computes exact per-semester averages (S1-S5) and overallAvg from multiple SubjectGradeInput records", () => {
    const grades: SubjectGradeInput[] = [
      // Semester 1: (90 + 85 + 88) / 3 = 87.67
      { semester: 1, subjectName: "Matematika", score: 90 },
      { semester: 1, subjectName: "Bahasa Indonesia", score: 85 },
      { semester: 1, subjectName: "Bahasa Inggris", score: 88 },
      // Semester 2: (92 + 88) / 2 = 90
      { semester: 2, subjectName: "Matematika", score: 92 },
      { semester: 2, subjectName: "Fisika", score: 88 },
      // Semester 3: (91 + 93 + 92) / 3 = 92
      { semester: 3, subjectName: "Matematika", score: 91 },
      { semester: 3, subjectName: "Kimia", score: 93 },
      { semester: 3, subjectName: "Biologi", score: 92 },
      // Semester 4: (94 + 90) / 2 = 92
      { semester: 4, subjectName: "Matematika", score: 94 },
      { semester: 4, subjectName: "Fisika", score: 90 },
      // Semester 5: (95 + 96 + 94) / 3 = 95
      { semester: 5, subjectName: "Matematika", score: 95 },
      { semester: 5, subjectName: "Kimia", score: 96 },
      { semester: 5, subjectName: "Biologi", score: 94 },
    ];

    const result = aggregateSubjectGrades(grades);

    expect(result.sem1Avg).toBe(87.67);
    expect(result.sem2Avg).toBe(90);
    expect(result.sem3Avg).toBe(92);
    expect(result.sem4Avg).toBe(92);
    expect(result.sem5Avg).toBe(95);
    expect(result.semesters).toEqual([87.67, 90, 92, 92, 95]);
    // (87.67 + 90 + 92 + 92 + 95) / 5 = 456.67 / 5 = 91.334 -> 91.33
    expect(result.overallAvg).toBe(91.33);
    expect(result.hasCompleteSemesters).toBe(true);
    expect(result.subjectCountBySemester).toEqual([3, 2, 3, 2, 3]);
  });

  it("marks hasCompleteSemesters: false when any semester has no grades", () => {
    const grades: SubjectGradeInput[] = [
      { semester: 1, subjectName: "Matematika", score: 88 },
      { semester: 2, subjectName: "Matematika", score: 89 },
      { semester: 3, subjectName: "Matematika", score: 90 },
      { semester: 4, subjectName: "Matematika", score: 91 },
      // Semester 5 intentionally missing
    ];

    const result = aggregateSubjectGrades(grades);

    expect(result.hasCompleteSemesters).toBe(false);
    expect(result.sem5Avg).toBe(0);
    expect(result.subjectCountBySemester).toEqual([1, 1, 1, 1, 0]);
    expect(result.overallAvg).toBe(round2((88 + 89 + 90 + 91 + 0) / 5));
  });

  it("ignores invalid scores (0, negative, >100, NaN) and invalid semesters, marking hasCompleteSemesters: false when a semester ends up empty", () => {
    const grades: SubjectGradeInput[] = [
      { semester: 1, subjectName: "Matematika", score: 90 },
      { semester: 2, subjectName: "Matematika", score: 90 },
      { semester: 3, subjectName: "Matematika", score: 90 },
      { semester: 4, subjectName: "Matematika", score: 90 },
      // Semester 5 only has invalid scores
      { semester: 5, subjectName: "Matematika", score: 0 },
      { semester: 5, subjectName: "Fisika", score: 105 },
      { semester: 5, subjectName: "Kimia", score: -10 },
      { semester: 5, subjectName: "Biologi", score: Number.NaN },
      // Invalid semester numbers
      { semester: 0, subjectName: "Matematika", score: 95 },
      { semester: 6, subjectName: "Matematika", score: 95 },
      { semester: 2.5, subjectName: "Matematika", score: 95 },
    ];

    const result = aggregateSubjectGrades(grades);

    expect(result.hasCompleteSemesters).toBe(false);
    expect(result.sem5Avg).toBe(0);
    expect(result.subjectCountBySemester).toEqual([1, 1, 1, 1, 0]);
  });

  it("handles empty array cleanly", () => {
    const result = aggregateSubjectGrades([]);

    expect(result).toEqual({
      semesters: [0, 0, 0, 0, 0],
      sem1Avg: 0,
      sem2Avg: 0,
      sem3Avg: 0,
      sem4Avg: 0,
      sem5Avg: 0,
      overallAvg: 0,
      hasCompleteSemesters: false,
      subjectCountBySemester: [0, 0, 0, 0, 0],
    });
  });
});

describe("calculateTopAchievementPoints", () => {
  it("sums only the top 3 achievements when a student has 4 or more achievements", () => {
    const points = calculateTopAchievementPoints([
      { points: 10 },
      { points: 30 },
      { points: 25 },
      { points: 5 },
      { points: 20 },
    ]);

    // Top 3: 30 + 25 + 20 = 75
    expect(points).toBe(75);
  });

  it("handles fewer than 3 achievements and empty arrays", () => {
    expect(calculateTopAchievementPoints([])).toBe(0);
    expect(calculateTopAchievementPoints([{ points: 15 }])).toBe(15);
    expect(
      calculateTopAchievementPoints([{ points: 12.5 }, { points: 7.25 }])
    ).toBe(19.75);
  });

  it("ignores non-positive and non-finite achievement points", () => {
    const points = calculateTopAchievementPoints([
      { points: -5 },
      { points: 0 },
      { points: Number.NaN },
      { points: Number.POSITIVE_INFINITY },
      { points: 18 },
      { points: 12 },
    ]);

    expect(points).toBe(30);
  });
});

describe("calculateSchoolQuota", () => {
  it("computes base percentages for Akreditasi A (40%), B (25%), C (5%) without e-Rapor", () => {
    expect(
      calculateSchoolQuota({
        accreditation: "A",
        usesERapor: false,
        totalStudents: 100,
      })
    ).toEqual({
      basePercent: 40,
      bonusPercent: 0,
      totalPercent: 40,
      quotaSeats: 40,
    });

    expect(
      calculateSchoolQuota({
        accreditation: "B",
        usesERapor: false,
        totalStudents: 100,
      })
    ).toEqual({
      basePercent: 25,
      bonusPercent: 0,
      totalPercent: 25,
      quotaSeats: 25,
    });

    expect(
      calculateSchoolQuota({
        accreditation: "C",
        usesERapor: false,
        totalStudents: 100,
      })
    ).toEqual({
      basePercent: 5,
      bonusPercent: 0,
      totalPercent: 5,
      quotaSeats: 5,
    });
  });

  it("adds +5% bonus for Akreditasi A/B/C when usesERapor is true (45%, 30%, 10%)", () => {
    expect(
      calculateSchoolQuota({
        accreditation: "A",
        usesERapor: true,
        totalStudents: 100,
      })
    ).toEqual({
      basePercent: 40,
      bonusPercent: 5,
      totalPercent: 45,
      quotaSeats: 45,
    });

    expect(
      calculateSchoolQuota({
        accreditation: "B",
        usesERapor: true,
        totalStudents: 100,
      })
    ).toEqual({
      basePercent: 25,
      bonusPercent: 5,
      totalPercent: 30,
      quotaSeats: 30,
    });

    expect(
      calculateSchoolQuota({
        accreditation: "C",
        usesERapor: true,
        totalStudents: 100,
      })
    ).toEqual({
      basePercent: 5,
      bonusPercent: 5,
      totalPercent: 10,
      quotaSeats: 10,
    });
  });

  it("applies Math.ceil rounding for fractional quota seats and clamps negative totals", () => {
    // 18 * 45% = 8.1 -> 9 seats
    expect(
      calculateSchoolQuota({
        accreditation: "A",
        usesERapor: true,
        totalStudents: 18,
      }).quotaSeats
    ).toBe(9);

    // 101 * 25% = 25.25 -> 26 seats
    expect(
      calculateSchoolQuota({
        accreditation: "B",
        usesERapor: false,
        totalStudents: 101,
      }).quotaSeats
    ).toBe(26);

    // 1 * 5% = 0.05 -> 1 seat
    expect(
      calculateSchoolQuota({
        accreditation: "C",
        usesERapor: false,
        totalStudents: 1,
      }).quotaSeats
    ).toBe(1);

    // 0 or negative students -> 0 seats
    expect(
      calculateSchoolQuota({
        accreditation: "A",
        usesERapor: true,
        totalStudents: 0,
      }).quotaSeats
    ).toBe(0);
    expect(
      calculateSchoolQuota({
        accreditation: "A",
        usesERapor: true,
        totalStudents: -10,
      }).quotaSeats
    ).toBe(0);
  });
});

describe("evaluateEligibility", () => {
  it("ranks valid students descending by averageScore and assigns ELIGIBLE for 1..quotaSeats and NOT_ELIGIBLE beyond", () => {
    const students: StudentRecord[] = [
      makeStudent({ id: "s1", nisn: "0081000001", semesters: [85, 85, 85, 85, 85] }), // 85
      makeStudent({ id: "s2", nisn: "0081000002", semesters: [95, 95, 95, 95, 95] }), // 95
      makeStudent({ id: "s3", nisn: "0081000003", semesters: [90, 90, 90, 90, 90] }), // 90
      makeStudent({ id: "s4", nisn: "0081000004", semesters: [88, 88, 88, 88, 88] }), // 88
      makeStudent({ id: "s5", nisn: "0081000005", semesters: [92, 92, 92, 92, 92] }), // 92
    ];

    // 5 students * 40% = 2 seats
    const result = evaluateEligibility(students, {
      accreditation: "A",
      usesERapor: false,
      totalStudents: 5,
    });

    expect(result.quota.quotaSeats).toBe(2);
    expect(result.ranked.map((s) => ({ id: s.id, rank: s.rank, status: s.status }))).toEqual([
      { id: "s2", rank: 1, status: "ELIGIBLE" },
      { id: "s5", rank: 2, status: "ELIGIBLE" },
      { id: "s3", rank: 3, status: "NOT_ELIGIBLE" },
      { id: "s4", rank: 4, status: "NOT_ELIGIBLE" },
      { id: "s1", rank: 5, status: "NOT_ELIGIBLE" },
    ]);
    expect(result.cutoffScore).toBe(92);
    expect(result.summary).toEqual({
      totalStudents: 5,
      validCount: 5,
      eligibleCount: 2,
      notEligibleCount: 3,
      incompleteCount: 0,
      declinedCount: 0,
      acceptedCount: 0,
      pendingDecisionCount: 2,
    });
  });

  it("breaks equal averageScore by achievementPoints when useAchievementTieBreaker=true, and ignores it when false (falling through to trendSlope)", () => {
    const students: StudentRecord[] = [
      // Both have average 90.00
      // sHighAch has higher achievements (30) but lower trend (+2: 89 -> 91)
      makeStudent({
        id: "sHighAch",
        nisn: "0081000010",
        semesters: [89, 90, 90, 90, 91],
        achievementPoints: 30,
      }),
      // sHighTrend has lower achievements (5) but higher trend (+8: 86 -> 94)
      makeStudent({
        id: "sHighTrend",
        nisn: "0081000011",
        semesters: [86, 88, 90, 92, 94],
        achievementPoints: 5,
      }),
    ];

    const quotaInput = {
      accreditation: "A" as const,
      usesERapor: false,
      totalStudents: 2, // ceil(0.8) = 1 seat
    };

    const withAchTieBreaker = evaluateEligibility(students, quotaInput, true);
    expect(withAchTieBreaker.ranked[0].id).toBe("sHighAch");
    expect(withAchTieBreaker.ranked[0].status).toBe("ELIGIBLE");
    expect(withAchTieBreaker.ranked[1].id).toBe("sHighTrend");
    expect(withAchTieBreaker.ranked[1].status).toBe("NOT_ELIGIBLE");

    const withoutAchTieBreaker = evaluateEligibility(students, quotaInput, false);
    expect(withoutAchTieBreaker.ranked[0].id).toBe("sHighTrend");
    expect(withoutAchTieBreaker.ranked[0].status).toBe("ELIGIBLE");
    expect(withoutAchTieBreaker.ranked[1].id).toBe("sHighAch");
    expect(withoutAchTieBreaker.ranked[1].status).toBe("NOT_ELIGIBLE");
  });

  it("breaks equal averageScore and equal achievementPoints by trendSlope (sem5 - sem1), then ascending NISN", () => {
    const students: StudentRecord[] = [
      // avg 90, ach 15, trend -4 (92 -> 88)
      makeStudent({
        id: "sDeclining",
        nisn: "0081000001",
        semesters: [92, 91, 90, 89, 88],
        achievementPoints: 15,
      }),
      // avg 90, ach 15, trend +6 (87 -> 93), higher NISN
      makeStudent({
        id: "sRisingB",
        nisn: "0081000099",
        semesters: [87, 89, 90, 91, 93],
        achievementPoints: 15,
      }),
      // avg 90, ach 15, trend +6 (87 -> 93), lower NISN -> should rank above sRisingB
      makeStudent({
        id: "sRisingA",
        nisn: "0081000050",
        semesters: [87, 89, 90, 91, 93],
        achievementPoints: 15,
      }),
    ];

    const result = evaluateEligibility(students, {
      accreditation: "A",
      usesERapor: true,
      totalStudents: 3, // ceil(1.35) = 2 seats
    });

    expect(result.ranked.map((s) => s.id)).toEqual([
      "sRisingA",
      "sRisingB",
      "sDeclining",
    ]);
    expect(result.ranked[0].trendSlope).toBe(6);
    expect(result.ranked[2].trendSlope).toBe(-4);
    expect(result.ranked[0].status).toBe("ELIGIBLE");
    expect(result.ranked[1].status).toBe("ELIGIBLE");
    expect(result.ranked[2].status).toBe("NOT_ELIGIBLE");
  });

  it("marks administratively invalid students as INCOMPLETE_DATA with rank: null and does NOT let them consume quota seats", () => {
    const students: StudentRecord[] = [
      // Highest scores, but missing TKA -> INCOMPLETE_DATA
      makeStudent({
        id: "noTka",
        nisn: "0081000001",
        semesters: [99, 99, 99, 99, 99],
        hasTkaScore: false,
      }),
      // High scores, but hasValidNisn: false -> INCOMPLETE_DATA
      makeStudent({
        id: "unverifiedNisn",
        nisn: "0081000002",
        semesters: [98, 98, 98, 98, 98],
        hasValidNisn: false,
      }),
      // High scores, but invalid NISN format (letters / wrong length) -> INCOMPLETE_DATA
      makeStudent({
        id: "badNisnFormat",
        nisn: "12345AB",
        semesters: [97, 97, 97, 97, 97],
        hasValidNisn: true,
      }),
      // High scores, but missing Semester 5 (0) -> INCOMPLETE_DATA
      makeStudent({
        id: "missingSem5",
        nisn: "0081000004",
        semesters: [96, 96, 96, 96, 0],
      }),
      // Valid students with lower scores who should take the 2 quota seats
      makeStudent({
        id: "valid1",
        nisn: "0081000005",
        semesters: [85, 86, 87, 88, 89],
      }),
      makeStudent({
        id: "valid2",
        nisn: "0081000006",
        semesters: [82, 83, 84, 85, 86],
      }),
      makeStudent({
        id: "valid3",
        nisn: "0081000007",
        semesters: [80, 80, 80, 80, 80],
      }),
    ];

    // 7 students * 25% (Akreditasi B) = 1.75 -> 2 seats
    const result = evaluateEligibility(students, {
      accreditation: "B",
      usesERapor: false,
      totalStudents: 7,
    });

    expect(result.quota.quotaSeats).toBe(2);

    const byId = new Map(result.ranked.map((s) => [s.id, s]));

    expect(byId.get("valid1")?.status).toBe("ELIGIBLE");
    expect(byId.get("valid1")?.rank).toBe(1);
    expect(byId.get("valid2")?.status).toBe("ELIGIBLE");
    expect(byId.get("valid2")?.rank).toBe(2);
    expect(byId.get("valid3")?.status).toBe("NOT_ELIGIBLE");
    expect(byId.get("valid3")?.rank).toBe(3);

    for (const invalidId of ["noTka", "unverifiedNisn", "badNisnFormat", "missingSem5"]) {
      const student = byId.get(invalidId);
      expect(student?.status).toBe("INCOMPLETE_DATA");
      expect(student?.rank).toBeNull();
      expect(student?.adminIssues.length).toBeGreaterThan(0);
    }

    expect(result.cutoffScore).toBe(84);
    expect(result.summary).toEqual({
      totalStudents: 7,
      validCount: 3,
      eligibleCount: 2,
      notEligibleCount: 1,
      incompleteCount: 4,
      declinedCount: 0,
      acceptedCount: 0,
      pendingDecisionCount: 2,
    });
  });

  it("returns cutoffScore: null when no students are eligible", () => {
    const students: StudentRecord[] = [
      makeStudent({
        id: "incompleteOnly",
        nisn: "0081000001",
        hasTkaScore: false,
      }),
    ];

    const result = evaluateEligibility(students, {
      accreditation: "A",
      usesERapor: true,
      totalStudents: 1,
    });

    expect(result.cutoffScore).toBeNull();
    expect(result.summary).toEqual({
      totalStudents: 1,
      validCount: 0,
      eligibleCount: 0,
      notEligibleCount: 0,
      incompleteCount: 1,
      declinedCount: 0,
      acceptedCount: 0,
      pendingDecisionCount: 0,
    });
  });

  describe("eligibilityDecision & automatic quota recalculation", () => {
    const baseCohort: StudentRecord[] = [
      makeStudent({
        id: "s1",
        nisn: "0082000001",
        semesters: [96, 96, 96, 96, 96],
        eligibilityDecision: "ACCEPTED",
      }),
      makeStudent({
        id: "s2",
        nisn: "0082000002",
        semesters: [94, 94, 94, 94, 94],
        eligibilityDecision: "PENDING",
      }),
      makeStudent({
        id: "s3",
        nisn: "0082000003",
        semesters: [92, 92, 92, 92, 92],
        eligibilityDecision: "PENDING",
      }),
      makeStudent({
        id: "s4",
        nisn: "0082000004",
        semesters: [90, 90, 90, 90, 90],
        eligibilityDecision: "PENDING",
      }),
      makeStudent({
        id: "s5",
        nisn: "0082000005",
        semesters: [88, 88, 88, 88, 88],
        eligibilityDecision: "PENDING",
      }),
    ];

    // 5 students * 40% (Akreditasi A, no e-Rapor) = 2 quota seats
    const quotaInput = {
      accreditation: "A" as const,
      usesERapor: false,
      totalStudents: 5,
    };

    it("excludes a top-ranked DECLINED student from quota seats and automatically promotes the next reserve student", () => {
      const students = baseCohort.map((s) =>
        s.id === "s1" ? { ...s, eligibilityDecision: "DECLINED" as const } : s
      );

      const result = evaluateEligibility(students, quotaInput);
      const byId = new Map(result.ranked.map((s) => [s.id, s]));

      expect(result.quota.quotaSeats).toBe(2);

      // Declined top student gets status DECLINED and rank null
      expect(byId.get("s1")?.status).toBe("DECLINED");
      expect(byId.get("s1")?.rank).toBeNull();

      // s2 moves to rank 1, s3 (former reserve) is promoted to rank 2 ELIGIBLE
      expect(byId.get("s2")?.status).toBe("ELIGIBLE");
      expect(byId.get("s2")?.rank).toBe(1);
      expect(byId.get("s3")?.status).toBe("ELIGIBLE");
      expect(byId.get("s3")?.rank).toBe(2);

      // Remaining active students stay NOT_ELIGIBLE
      expect(byId.get("s4")?.status).toBe("NOT_ELIGIBLE");
      expect(byId.get("s4")?.rank).toBe(3);
      expect(byId.get("s5")?.status).toBe("NOT_ELIGIBLE");
      expect(byId.get("s5")?.rank).toBe(4);

      expect(result.cutoffScore).toBe(92);
      expect(result.summary).toEqual({
        totalStudents: 5,
        validCount: 5,
        eligibleCount: 2,
        notEligibleCount: 2,
        incompleteCount: 0,
        declinedCount: 1,
        acceptedCount: 0,
        pendingDecisionCount: 2,
      });
    });

    it("promotes multiple reserve students in exact rank order when multiple top students decline", () => {
      const students = baseCohort.map((s) =>
        s.id === "s1" || s.id === "s2"
          ? { ...s, eligibilityDecision: "DECLINED" as const }
          : s
      );

      const result = evaluateEligibility(students, quotaInput);
      const byId = new Map(result.ranked.map((s) => [s.id, s]));

      expect(byId.get("s1")?.status).toBe("DECLINED");
      expect(byId.get("s1")?.rank).toBeNull();
      expect(byId.get("s2")?.status).toBe("DECLINED");
      expect(byId.get("s2")?.rank).toBeNull();

      // s3 -> rank 1 ELIGIBLE, s4 -> rank 2 ELIGIBLE, s5 -> rank 3 NOT_ELIGIBLE
      expect(byId.get("s3")?.status).toBe("ELIGIBLE");
      expect(byId.get("s3")?.rank).toBe(1);
      expect(byId.get("s4")?.status).toBe("ELIGIBLE");
      expect(byId.get("s4")?.rank).toBe(2);
      expect(byId.get("s5")?.status).toBe("NOT_ELIGIBLE");
      expect(byId.get("s5")?.rank).toBe(3);

      expect(result.cutoffScore).toBe(90);
      expect(result.summary.declinedCount).toBe(2);
      expect(result.summary.eligibleCount).toBe(2);
      expect(result.summary.notEligibleCount).toBe(1);
    });

    it("re-enters a DECLINED student into the ranking cleanly when switched back to ACCEPTED or PENDING", () => {
      const withDeclined = baseCohort.map((s) =>
        s.id === "s1" ? { ...s, eligibilityDecision: "DECLINED" as const } : s
      );
      const afterDecline = evaluateEligibility(withDeclined, quotaInput);
      expect(afterDecline.ranked.find((s) => s.id === "s3")?.status).toBe("ELIGIBLE");

      // Switch s1 back to ACCEPTED
      const switchedToAccepted = withDeclined.map((s) =>
        s.id === "s1" ? { ...s, eligibilityDecision: "ACCEPTED" as const } : s
      );
      const afterAccepted = evaluateEligibility(switchedToAccepted, quotaInput);
      expect(afterAccepted.ranked[0].id).toBe("s1");
      expect(afterAccepted.ranked[0].rank).toBe(1);
      expect(afterAccepted.ranked[0].status).toBe("ELIGIBLE");
      expect(afterAccepted.ranked.find((s) => s.id === "s3")?.status).toBe("NOT_ELIGIBLE");
      expect(afterAccepted.cutoffScore).toBe(94);
      expect(afterAccepted.summary.declinedCount).toBe(0);
      expect(afterAccepted.summary.acceptedCount).toBe(1);
      expect(afterAccepted.summary.pendingDecisionCount).toBe(1);

      // Switch s1 to PENDING
      const switchedToPending = withDeclined.map((s) =>
        s.id === "s1" ? { ...s, eligibilityDecision: "PENDING" as const } : s
      );
      const afterPending = evaluateEligibility(switchedToPending, quotaInput);
      expect(afterPending.ranked[0].id).toBe("s1");
      expect(afterPending.ranked[0].rank).toBe(1);
      expect(afterPending.ranked[0].status).toBe("ELIGIBLE");
      expect(afterPending.summary.declinedCount).toBe(0);
      expect(afterPending.summary.acceptedCount).toBe(0);
      expect(afterPending.summary.pendingDecisionCount).toBe(2);
    });

    it("counts summary.acceptedCount and summary.pendingDecisionCount only for ELIGIBLE students", () => {
      const students: StudentRecord[] = [
        makeStudent({
          id: "e1",
          nisn: "0082000011",
          semesters: [95, 95, 95, 95, 95],
          eligibilityDecision: "ACCEPTED",
        }),
        makeStudent({
          id: "e2",
          nisn: "0082000012",
          semesters: [93, 93, 93, 93, 93],
          eligibilityDecision: "PENDING",
        }),
        // Reserve student marked ACCEPTED should NOT increment acceptedCount since they are NOT_ELIGIBLE
        makeStudent({
          id: "r1",
          nisn: "0082000013",
          semesters: [85, 85, 85, 85, 85],
          eligibilityDecision: "ACCEPTED",
        }),
        makeStudent({
          id: "r2",
          nisn: "0082000014",
          semesters: [82, 82, 82, 82, 82],
          eligibilityDecision: "PENDING",
        }),
        makeStudent({
          id: "d1",
          nisn: "0082000015",
          semesters: [98, 98, 98, 98, 98],
          eligibilityDecision: "DECLINED",
        }),
      ];

      const result = evaluateEligibility(students, quotaInput);

      expect(result.summary).toEqual({
        totalStudents: 5,
        validCount: 5,
        eligibleCount: 2,
        notEligibleCount: 2,
        incompleteCount: 0,
        declinedCount: 1,
        acceptedCount: 1,
        pendingDecisionCount: 1,
      });
    });
  });

  describe("quotaMode: PER_MAJOR (per Peminatan)", () => {
    function buildFourMajorCohort(): StudentRecord[] {
      return [
        // Peminatan 1: 5 students -> ceil(5 * 40%) = 2 seats
        makeStudent({ id: "p1-1", nisn: "0083000101", major: "Peminatan 1", semesters: [96, 96, 96, 96, 96] }),
        makeStudent({ id: "p1-2", nisn: "0083000102", major: "Peminatan 1", semesters: [94, 94, 94, 94, 94] }),
        makeStudent({ id: "p1-3", nisn: "0083000103", major: "Peminatan 1", semesters: [92, 92, 92, 92, 92] }),
        makeStudent({ id: "p1-4", nisn: "0083000104", major: "Peminatan 1", semesters: [88, 88, 88, 88, 88] }),
        makeStudent({ id: "p1-5", nisn: "0083000105", major: "Peminatan 1", semesters: [84, 84, 84, 84, 84] }),

        // Peminatan 2: 4 students -> ceil(4 * 40%) = 2 seats
        makeStudent({ id: "p2-1", nisn: "0083000201", major: "Peminatan 2", semesters: [95, 95, 95, 95, 95] }),
        makeStudent({ id: "p2-2", nisn: "0083000202", major: "Peminatan 2", semesters: [91, 91, 91, 91, 91] }),
        makeStudent({ id: "p2-3", nisn: "0083000203", major: "Peminatan 2", semesters: [90, 90, 90, 90, 90] }),
        makeStudent({ id: "p2-4", nisn: "0083000204", major: "Peminatan 2", semesters: [85, 85, 85, 85, 85] }),

        // Peminatan 3: 3 students -> ceil(3 * 40%) = 2 seats
        makeStudent({ id: "p3-1", nisn: "0083000301", major: "Peminatan 3", semesters: [93, 93, 93, 93, 93] }),
        makeStudent({ id: "p3-2", nisn: "0083000302", major: "Peminatan 3", semesters: [89, 89, 89, 89, 89] }),
        makeStudent({ id: "p3-3", nisn: "0083000303", major: "Peminatan 3", semesters: [86, 86, 86, 86, 86] }),

        // Peminatan 4: 2 students -> ceil(2 * 40%) = 1 seat
        makeStudent({ id: "p4-1", nisn: "0083000401", major: "Peminatan 4", semesters: [87, 87, 87, 87, 87] }),
        makeStudent({ id: "p4-2", nisn: "0083000402", major: "Peminatan 4", semesters: [82, 82, 82, 82, 82] }),
      ];
    }

    it("calculates independent Math.ceil(groupTotal * 40%) seats per Peminatan, assigns groupRank, merges school-wide rank, and reports majorBreakdown", () => {
      const cohort = buildFourMajorCohort();
      const result = evaluateEligibility(cohort, {
        accreditation: "A",
        usesERapor: false,
        totalStudents: cohort.length,
        quotaMode: "PER_MAJOR",
      });

      // Total quota seats = 2 + 2 + 2 + 1 = 7
      expect(result.quota.quotaSeats).toBe(7);
      expect(result.summary.eligibleCount).toBe(7);
      expect(result.summary.notEligibleCount).toBe(7);

      // Breakdown per Peminatan
      expect(result.majorBreakdown).toEqual([
        {
          major: "Peminatan 1",
          totalStudents: 5,
          validCount: 5,
          declinedCount: 0,
          incompleteCount: 0,
          quotaSeats: 2,
          eligibleCount: 2,
          cutoffScore: 94,
        },
        {
          major: "Peminatan 2",
          totalStudents: 4,
          validCount: 4,
          declinedCount: 0,
          incompleteCount: 0,
          quotaSeats: 2,
          eligibleCount: 2,
          cutoffScore: 91,
        },
        {
          major: "Peminatan 3",
          totalStudents: 3,
          validCount: 3,
          declinedCount: 0,
          incompleteCount: 0,
          quotaSeats: 2,
          eligibleCount: 2,
          cutoffScore: 89,
        },
        {
          major: "Peminatan 4",
          totalStudents: 2,
          validCount: 2,
          declinedCount: 0,
          incompleteCount: 0,
          quotaSeats: 1,
          eligibleCount: 1,
          cutoffScore: 87,
        },
      ]);

      // All 7 ELIGIBLE students are merged and ranked 1..7 school-wide by score
      const eligible = result.ranked.filter((s) => s.status === "ELIGIBLE");
      expect(eligible.map((s) => ({ id: s.id, rank: s.rank, groupRank: s.groupRank }))).toEqual([
        { id: "p1-1", rank: 1, groupRank: 1 }, // 96
        { id: "p2-1", rank: 2, groupRank: 1 }, // 95
        { id: "p1-2", rank: 3, groupRank: 2 }, // 94
        { id: "p3-1", rank: 4, groupRank: 1 }, // 93
        { id: "p2-2", rank: 5, groupRank: 2 }, // 91
        { id: "p3-2", rank: 6, groupRank: 2 }, // 89
        { id: "p4-1", rank: 7, groupRank: 1 }, // 87 (even though p1-3 has 92, p4-1 wins Peminatan 4 seat!)
      ]);

      // School-wide cutoffScore is the lowest eligible score (87)
      expect(result.cutoffScore).toBe(87);
    });

    it("promotes ONLY the next reserve in Peminatan 1 when a top Peminatan 1 student declines (no spillover to Peminatan 2)", () => {
      const cohort = buildFourMajorCohort().map((s) =>
        s.id === "p1-1" ? { ...s, eligibilityDecision: "DECLINED" as const } : s
      );

      const result = evaluateEligibility(cohort, {
        accreditation: "A",
        usesERapor: false,
        totalStudents: cohort.length,
        quotaMode: "PER_MAJOR",
      });

      const byId = new Map(result.ranked.map((s) => [s.id, s]));

      // p1-1 declined -> rank null, groupRank null
      expect(byId.get("p1-1")?.status).toBe("DECLINED");
      expect(byId.get("p1-1")?.rank).toBeNull();
      expect(byId.get("p1-1")?.groupRank).toBeNull();

      // p1-2 becomes groupRank 1, p1-3 promoted to groupRank 2 ELIGIBLE
      expect(byId.get("p1-2")?.status).toBe("ELIGIBLE");
      expect(byId.get("p1-2")?.groupRank).toBe(1);
      expect(byId.get("p1-3")?.status).toBe("ELIGIBLE");
      expect(byId.get("p1-3")?.groupRank).toBe(2);

      // Peminatan 2 reserve (p2-3) MUST remain NOT_ELIGIBLE
      expect(byId.get("p2-3")?.status).toBe("NOT_ELIGIBLE");
      expect(byId.get("p2-3")?.groupRank).toBe(3);

      const p1Breakdown = result.majorBreakdown.find((m) => m.major === "Peminatan 1");
      expect(p1Breakdown?.declinedCount).toBe(1);
      expect(p1Breakdown?.eligibleCount).toBe(2);
      expect(p1Breakdown?.cutoffScore).toBe(92);

      const p2Breakdown = result.majorBreakdown.find((m) => m.major === "Peminatan 2");
      expect(p2Breakdown?.eligibleCount).toBe(2);
      expect(p2Breakdown?.cutoffScore).toBe(91);
    });
  });

  describe("activeSemesters: 4 (S1-S4 simulation)", () => {
    it("aggregates S1-S4 with hasCompleteSemesters: true even when S5 has no grades", () => {
      const grades: SubjectGradeInput[] = [
        { semester: 1, subjectName: "Matematika", score: 84 },
        { semester: 2, subjectName: "Matematika", score: 88 },
        { semester: 3, subjectName: "Matematika", score: 92 },
        { semester: 4, subjectName: "Matematika", score: 96 },
      ];

      const agg4 = aggregateSubjectGrades(grades, 4);
      expect(agg4.hasCompleteSemesters).toBe(true);
      expect(agg4.overallAvg).toBe(90); // (84+88+92+96)/4
      expect(agg4.sem5Avg).toBe(0);

      // Default 5-semester mode still sees it as incomplete
      const agg5 = aggregateSubjectGrades(grades, 5);
      expect(agg5.hasCompleteSemesters).toBe(false);
    });

    it("evaluates students with valid S1-S4 and sem5=0 as valid, computes average over 4 semesters and trendSlope = sem4 - sem1", () => {
      const students: StudentRecord[] = [
        makeStudent({
          id: "rising",
          nisn: "0084000001",
          semesters: [86, 88, 92, 94, 0], // avg4 = 90, trend = 94 - 86 = +8
        }),
        makeStudent({
          id: "flat",
          nisn: "0084000002",
          semesters: [90, 90, 90, 90, 0], // avg4 = 90, trend = 90 - 90 = 0
        }),
        makeStudent({
          id: "missingSem4",
          nisn: "0084000003",
          semesters: [95, 95, 95, 0, 0], // missing S4 -> INCOMPLETE_DATA
        }),
      ];

      const result = evaluateEligibility(students, {
        accreditation: "A",
        usesERapor: false,
        totalStudents: 3, // ceil(1.2) = 2 seats
        activeSemesters: 4,
      });

      const byId = new Map(result.ranked.map((s) => [s.id, s]));

      expect(byId.get("rising")?.status).toBe("ELIGIBLE");
      expect(byId.get("rising")?.rank).toBe(1);
      expect(byId.get("rising")?.averageScore).toBe(90);
      expect(byId.get("rising")?.trendSlope).toBe(8);

      expect(byId.get("flat")?.status).toBe("ELIGIBLE");
      expect(byId.get("flat")?.rank).toBe(2);
      expect(byId.get("flat")?.averageScore).toBe(90);
      expect(byId.get("flat")?.trendSlope).toBe(0);

      expect(byId.get("missingSem4")?.status).toBe("INCOMPLETE_DATA");
      expect(byId.get("missingSem4")?.rank).toBeNull();
      expect(byId.get("missingSem4")?.adminIssues[0]).toContain("Semester 1-4");

      expect(result.summary.validCount).toBe(2);
      expect(result.summary.eligibleCount).toBe(2);
      expect(result.summary.incompleteCount).toBe(1);
    });
  });
});
