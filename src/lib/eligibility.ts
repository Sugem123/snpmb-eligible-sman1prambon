export type Accreditation = "A" | "B" | "C";

export type EligibilityStatus =
  | "ELIGIBLE"
  | "NOT_ELIGIBLE"
  | "INCOMPLETE_DATA"
  | "DECLINED";

export type EligibilityDecision = "PENDING" | "ACCEPTED" | "DECLINED";

export type QuotaMode = "PER_MAJOR" | "SCHOOL_WIDE";

export interface SubjectGradeInput {
  id?: string;
  semester: number;
  subjectName: string;
  score: number;
}

export interface AchievementInput {
  id?: string;
  title: string;
  level: string;
  points: number;
}

export interface SchoolQuotaInput {
  accreditation: Accreditation;
  usesERapor: boolean;
  totalStudents: number;
  quotaMode?: QuotaMode;
  activeSemesters?: 4 | 5;
}

export interface SchoolQuotaResult {
  basePercent: number;
  bonusPercent: number;
  totalPercent: number;
  quotaSeats: number;
}

export interface MajorQuotaBreakdown {
  major: string;
  totalStudents: number;
  validCount: number;
  declinedCount: number;
  incompleteCount: number;
  quotaSeats: number;
  eligibleCount: number;
  cutoffScore: number | null;
}

export interface StudentRecord {
  id: string;
  nisn: string;
  nis?: string | null;
  name: string;
  parentName?: string | null;
  className?: string | null;
  major: string;
  hasValidNisn: boolean;
  hasTkaScore: boolean;
  semesters: [number, number, number, number, number];
  achievementPoints: number;
  eligibilityDecision?: EligibilityDecision;
  manualEligibleOverride?: boolean;
}

export interface RankedStudent extends StudentRecord {
  eligibilityDecision: EligibilityDecision;
  averageScore: number;
  trendSlope: number;
  rank: number | null;
  groupRank: number | null;
  status: EligibilityStatus;
  adminIssues: string[];
}

export interface AggregatedGradesResult {
  semesters: [number, number, number, number, number];
  sem1Avg: number;
  sem2Avg: number;
  sem3Avg: number;
  sem4Avg: number;
  sem5Avg: number;
  overallAvg: number;
  hasCompleteSemesters: boolean;
  subjectCountBySemester: [number, number, number, number, number];
}

export interface EligibilitySummary {
  totalStudents: number;
  validCount: number;
  eligibleCount: number;
  notEligibleCount: number;
  incompleteCount: number;
  declinedCount: number;
  acceptedCount: number;
  pendingDecisionCount: number;
}

export interface EligibilityEvaluationResult {
  quota: SchoolQuotaResult;
  ranked: RankedStudent[];
  cutoffScore: number | null;
  summary: EligibilitySummary;
  majorBreakdown: MajorQuotaBreakdown[];
}

const ACCREDITATION_PERCENT: Record<Accreditation, number> = {
  A: 40,
  B: 25,
  C: 5,
};

export function round2(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function isValidNisnFormat(nisn: string): boolean {
  return /^\d{8,10}$/.test(nisn.trim());
}

/**
 * Mengagregasi nilai per mata pelajaran (Semester 1-5) menjadi rata-rata tiap semester
 * dan rata-rata keseluruhan sesuai aturan pengolahan rapor SNPMB.
 */
export function aggregateSubjectGrades(
  grades: SubjectGradeInput[],
  activeSemesters: 4 | 5 = 5
): AggregatedGradesResult {
  const buckets: [number[], number[], number[], number[], number[]] = [
    [],
    [],
    [],
    [],
    [],
  ];

  for (const grade of grades) {
    if (
      !Number.isInteger(grade.semester) ||
      grade.semester < 1 ||
      grade.semester > 5
    ) {
      continue;
    }
    if (!Number.isFinite(grade.score) || grade.score <= 0 || grade.score > 100) {
      continue;
    }
    const idx = grade.semester - 1;
    buckets[idx].push(grade.score);
  }

  const subjectCountBySemester: [number, number, number, number, number] = [
    buckets[0].length,
    buckets[1].length,
    buckets[2].length,
    buckets[3].length,
    buckets[4].length,
  ];

  const semesters: [number, number, number, number, number] = [
    buckets[0].length > 0
      ? round2(buckets[0].reduce((acc, s) => acc + s, 0) / buckets[0].length)
      : 0,
    buckets[1].length > 0
      ? round2(buckets[1].reduce((acc, s) => acc + s, 0) / buckets[1].length)
      : 0,
    buckets[2].length > 0
      ? round2(buckets[2].reduce((acc, s) => acc + s, 0) / buckets[2].length)
      : 0,
    buckets[3].length > 0
      ? round2(buckets[3].reduce((acc, s) => acc + s, 0) / buckets[3].length)
      : 0,
    buckets[4].length > 0
      ? round2(buckets[4].reduce((acc, s) => acc + s, 0) / buckets[4].length)
      : 0,
  ];

  const activeCounts = subjectCountBySemester.slice(0, activeSemesters);
  const hasCompleteSemesters = activeCounts.every((count) => count > 0);
  const hasAnyGrade = activeCounts.some((count) => count > 0);

  let activeSum = 0;
  for (let i = 0; i < activeSemesters; i++) {
    activeSum += semesters[i];
  }
  const overallAvg = hasAnyGrade ? round2(activeSum / activeSemesters) : 0;

  return {
    semesters,
    sem1Avg: semesters[0],
    sem2Avg: semesters[1],
    sem3Avg: semesters[2],
    sem4Avg: semesters[3],
    sem5Avg: semesters[4],
    overallAvg,
    hasCompleteSemesters,
    subjectCountBySemester,
  };
}

/**
 * Menghitung total poin prestasi dari maksimal 3 prestasi terbaik.
 */
export function calculateTopAchievementPoints(
  achievements: Pick<AchievementInput, "points">[]
): number {
  const validPoints = achievements
    .map((item) => item.points)
    .filter((pts) => Number.isFinite(pts) && pts > 0)
    .sort((a, b) => b - a)
    .slice(0, 3);

  return round2(validPoints.reduce((acc, pts) => acc + pts, 0));
}

/**
 * Menghitung persentase dan jumlah kursi kuota SNBP sekolah berdasarkan akreditasi & e-Rapor.
 */
export function calculateSchoolQuota(input: SchoolQuotaInput): SchoolQuotaResult {
  const basePercent = ACCREDITATION_PERCENT[input.accreditation];
  const bonusPercent = input.usesERapor ? 5 : 0;
  const totalPercent = basePercent + bonusPercent;
  const safeTotalStudents = Math.max(0, Math.floor(input.totalStudents));
  const quotaSeats = Math.ceil((safeTotalStudents * totalPercent) / 100);

  return {
    basePercent,
    bonusPercent,
    totalPercent,
    quotaSeats,
  };
}

function compareCandidates(
  a: RankedStudent,
  b: RankedStudent,
  useAchievementTieBreaker: boolean
): number {
  if (b.averageScore !== a.averageScore) {
    return b.averageScore - a.averageScore;
  }
  if (useAchievementTieBreaker && b.achievementPoints !== a.achievementPoints) {
    return b.achievementPoints - a.achievementPoints;
  }
  if (b.trendSlope !== a.trendSlope) {
    return b.trendSlope - a.trendSlope;
  }
  return a.nisn.localeCompare(b.nisn);
}

/**
 * Mengevaluasi syarat administrasi, memeringkatkan kandidat aktif dengan tie-breaker SNPMB,
 * mendukung mode kuota PER_MAJOR (per Peminatan) maupun SCHOOL_WIDE, serta simulasi 4 atau 5 semester.
 */
export function evaluateEligibility(
  students: StudentRecord[],
  quotaInput: SchoolQuotaInput,
  useAchievementTieBreaker = true
): EligibilityEvaluationResult {
  const baseQuota = calculateSchoolQuota(quotaInput);
  const quotaMode: QuotaMode = quotaInput.quotaMode ?? "SCHOOL_WIDE";
  const activeSemesters: 4 | 5 = quotaInput.activeSemesters === 4 ? 4 : 5;

  const evaluatedAll: RankedStudent[] = students.map((student) => {
    const decision: EligibilityDecision =
      student.eligibilityDecision ?? "PENDING";
    const nisnValid = student.hasValidNisn && isValidNisnFormat(student.nisn);
    const activeScores = student.semesters.slice(0, activeSemesters);
    const validSemesters =
      activeScores.length === activeSemesters &&
      activeScores.every((s) => Number.isFinite(s) && s > 0 && s <= 100);

    const adminIssues: string[] = [];
    if (!nisnValid) {
      adminIssues.push("NISN tidak valid (harus 8-10 digit & terverifikasi)");
    }
    if (!student.hasTkaScore) {
      adminIssues.push("Nilai TKA Kemendikdasmen belum tersedia");
    }
    if (!validSemesters) {
      adminIssues.push(
        `Nilai rapor Semester 1-${activeSemesters} belum lengkap`
      );
    }

    const hasAnySemester = activeScores.some(
      (s) => Number.isFinite(s) && s > 0
    );
    const averageScore = hasAnySemester
      ? round2(
          activeScores.reduce(
            (acc, val) => acc + (Number.isFinite(val) ? val : 0),
            0
          ) / activeSemesters
        )
      : 0;
    const lastSemVal = Number.isFinite(student.semesters[activeSemesters - 1])
      ? student.semesters[activeSemesters - 1]
      : 0;
    const firstSemVal = Number.isFinite(student.semesters[0])
      ? student.semesters[0]
      : 0;
    const trendSlope = round2(lastSemVal - firstSemVal);

    return {
      ...student,
      eligibilityDecision: decision,
      averageScore,
      trendSlope,
      rank: null,
      groupRank: null,
      status:
        adminIssues.length > 0
          ? "INCOMPLETE_DATA"
          : decision === "DECLINED"
            ? "DECLINED"
            : "NOT_ELIGIBLE",
      adminIssues,
    };
  });

  if (quotaMode === "PER_MAJOR") {
    const groupsMap = new Map<string, RankedStudent[]>();
    for (const st of evaluatedAll) {
      const key = st.major.trim() || "Umum";
      const list = groupsMap.get(key) ?? [];
      list.push(st);
      groupsMap.set(key, list);
    }

    const sortedGroupNames = Array.from(groupsMap.keys()).sort((a, b) =>
      a.localeCompare(b, "id")
    );

    const majorBreakdown: MajorQuotaBreakdown[] = [];
    const allEligible: RankedStudent[] = [];
    const allNotEligible: RankedStudent[] = [];
    const allDeclined: RankedStudent[] = [];
    const allIncomplete: RankedStudent[] = [];

    for (const majorName of sortedGroupNames) {
      const groupStudents = groupsMap.get(majorName) ?? [];
      const groupQuotaSeats = Math.ceil(
        (groupStudents.length * baseQuota.totalPercent) / 100
      );

      const groupActive = groupStudents
        .filter((s) => s.adminIssues.length === 0 && s.eligibilityDecision !== "DECLINED")
        .sort((a, b) => compareCandidates(a, b, useAchievementTieBreaker));

      const groupDeclined = groupStudents
        .filter((s) => s.adminIssues.length === 0 && s.eligibilityDecision === "DECLINED")
        .map((s): RankedStudent => ({
          ...s,
          rank: null,
          groupRank: null,
          status: "DECLINED",
        }));

      const groupIncomplete = groupStudents
        .filter((s) => s.adminIssues.length > 0)
        .map((s): RankedStudent => ({
          ...s,
          rank: null,
          groupRank: null,
          status: "INCOMPLETE_DATA",
        }));

      let groupEligibleCount = 0;
      let groupCutoff: number | null = null;

      groupActive.forEach((student, idx) => {
        const gRank = idx + 1;
        const isEligible =
          gRank <= groupQuotaSeats || Boolean(student.manualEligibleOverride);
        const updated: RankedStudent = {
          ...student,
          groupRank: gRank,
          status: isEligible ? "ELIGIBLE" : "NOT_ELIGIBLE",
        };
        if (isEligible) {
          groupEligibleCount += 1;
          groupCutoff = updated.averageScore;
          allEligible.push(updated);
        } else {
          allNotEligible.push(updated);
        }
      });

      allDeclined.push(...groupDeclined);
      allIncomplete.push(...groupIncomplete);

      majorBreakdown.push({
        major: majorName,
        totalStudents: groupStudents.length,
        validCount: groupActive.length + groupDeclined.length,
        declinedCount: groupDeclined.length,
        incompleteCount: groupIncomplete.length,
        quotaSeats: groupQuotaSeats,
        eligibleCount: groupEligibleCount,
        cutoffScore: groupCutoff,
      });
    }

    allEligible.sort((a, b) => compareCandidates(a, b, useAchievementTieBreaker));
    allNotEligible.sort((a, b) =>
      compareCandidates(a, b, useAchievementTieBreaker)
    );
    allDeclined.sort((a, b) => {
      if (b.averageScore !== a.averageScore) {
        return b.averageScore - a.averageScore;
      }
      return a.nisn.localeCompare(b.nisn);
    });
    allIncomplete.sort((a, b) => a.nisn.localeCompare(b.nisn));

    let acceptedCount = 0;
    let pendingDecisionCount = 0;
    let lowestEligibleScore: number | null = null;

    const rankedEligible = allEligible.map((s, idx): RankedStudent => {
      if (s.eligibilityDecision === "ACCEPTED") {
        acceptedCount += 1;
      } else {
        pendingDecisionCount += 1;
      }
      if (lowestEligibleScore === null || s.averageScore < lowestEligibleScore) {
        lowestEligibleScore = s.averageScore;
      }
      return { ...s, rank: idx + 1 };
    });

    const rankedNotEligible = allNotEligible.map(
      (s, idx): RankedStudent => ({
        ...s,
        rank: rankedEligible.length + idx + 1,
      })
    );

    const totalGroupQuotaSeats = majorBreakdown.reduce(
      (sum, g) => sum + g.quotaSeats,
      0
    );

    return {
      quota: {
        ...baseQuota,
        quotaSeats: totalGroupQuotaSeats,
      },
      ranked: [
        ...rankedEligible,
        ...rankedNotEligible,
        ...allDeclined,
        ...allIncomplete,
      ],
      cutoffScore: lowestEligibleScore,
      summary: {
        totalStudents: students.length,
        validCount:
          rankedEligible.length + rankedNotEligible.length + allDeclined.length,
        eligibleCount: rankedEligible.length,
        notEligibleCount: rankedNotEligible.length,
        incompleteCount: allIncomplete.length,
        declinedCount: allDeclined.length,
        acceptedCount,
        pendingDecisionCount,
      },
      majorBreakdown,
    };
  }

  // SCHOOL_WIDE mode
  const activeCandidates = evaluatedAll
    .filter(
      (s) => s.adminIssues.length === 0 && s.eligibilityDecision !== "DECLINED"
    )
    .sort((a, b) => compareCandidates(a, b, useAchievementTieBreaker));

  const declinedCandidates = evaluatedAll
    .filter(
      (s) => s.adminIssues.length === 0 && s.eligibilityDecision === "DECLINED"
    )
    .sort((a, b) => {
      if (b.averageScore !== a.averageScore) {
        return b.averageScore - a.averageScore;
      }
      return a.nisn.localeCompare(b.nisn);
    });

  const invalidCandidates = evaluatedAll
    .filter((s) => s.adminIssues.length > 0)
    .sort((a, b) => a.nisn.localeCompare(b.nisn));

  let cutoffScore: number | null = null;
  let eligibleCount = 0;
  let notEligibleCount = 0;
  let acceptedCount = 0;
  let pendingDecisionCount = 0;

  const rankedActive = activeCandidates.map((student, index): RankedStudent => {
    const rank = index + 1;
    const isEligible =
      rank <= baseQuota.quotaSeats || Boolean(student.manualEligibleOverride);
    if (isEligible) {
      eligibleCount += 1;
      cutoffScore = student.averageScore;
      if (student.eligibilityDecision === "ACCEPTED") {
        acceptedCount += 1;
      } else {
        pendingDecisionCount += 1;
      }
    } else {
      notEligibleCount += 1;
    }
    return {
      ...student,
      rank,
      groupRank: null,
      status: isEligible ? "ELIGIBLE" : "NOT_ELIGIBLE",
    };
  });

  const ranked = [...rankedActive, ...declinedCandidates, ...invalidCandidates];

  // Informative major breakdown even in SCHOOL_WIDE mode
  const breakdownMap = new Map<string, RankedStudent[]>();
  for (const s of ranked) {
    const key = s.major.trim() || "Umum";
    const list = breakdownMap.get(key) ?? [];
    list.push(s);
    breakdownMap.set(key, list);
  }
  const majorBreakdown: MajorQuotaBreakdown[] = Array.from(breakdownMap.keys())
    .sort((a, b) => a.localeCompare(b, "id"))
    .map((majorName) => {
      const list = breakdownMap.get(majorName) ?? [];
      const eligibles = list.filter((s) => s.status === "ELIGIBLE");
      const groupCutoff =
        eligibles.length > 0
          ? Math.min(...eligibles.map((s) => s.averageScore))
          : null;
      return {
        major: majorName,
        totalStudents: list.length,
        validCount: list.filter((s) => s.status !== "INCOMPLETE_DATA").length,
        declinedCount: list.filter((s) => s.status === "DECLINED").length,
        incompleteCount: list.filter((s) => s.status === "INCOMPLETE_DATA")
          .length,
        quotaSeats: Math.ceil((list.length * baseQuota.totalPercent) / 100),
        eligibleCount: eligibles.length,
        cutoffScore: groupCutoff,
      };
    });

  return {
    quota: baseQuota,
    ranked,
    cutoffScore,
    summary: {
      totalStudents: students.length,
      validCount: activeCandidates.length + declinedCandidates.length,
      eligibleCount,
      notEligibleCount,
      incompleteCount: invalidCandidates.length,
      declinedCount: declinedCandidates.length,
      acceptedCount,
      pendingDecisionCount,
    },
    majorBreakdown,
  };
}
