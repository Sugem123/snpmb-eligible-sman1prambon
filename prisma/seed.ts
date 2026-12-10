import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/auth";
import {
  aggregateSubjectGrades,
  calculateTopAchievementPoints,
  evaluateEligibility,
  type StudentRecord,
} from "../src/lib/eligibility";
import {
  DEFAULT_CORRECTION_REQUESTS_SEED,
  DEFAULT_SCHOOL_SEED,
  DEFAULT_STAFF_USERS_SEED,
  DEFAULT_STUDENT_PASSWORD,
  DEFAULT_STUDENTS_SEED,
} from "../src/lib/seed-data";

const prisma = new PrismaClient();

async function main() {
  console.log("Memulai seeding database SNPMB Eligible...");

  const school = await prisma.schoolConfig.upsert({
    where: { npsn: DEFAULT_SCHOOL_SEED.npsn },
    update: {
      name: DEFAULT_SCHOOL_SEED.name,
      accreditation: DEFAULT_SCHOOL_SEED.accreditation,
      usesERapor: DEFAULT_SCHOOL_SEED.usesERapor,
      totalGrade12: DEFAULT_SCHOOL_SEED.totalGrade12,
      academicYear: DEFAULT_SCHOOL_SEED.academicYear,
      useAchievementTieBreaker: DEFAULT_SCHOOL_SEED.useAchievementTieBreaker,
      quotaMode: DEFAULT_SCHOOL_SEED.quotaMode,
      activeSemesters: DEFAULT_SCHOOL_SEED.activeSemesters,
    },
    create: DEFAULT_SCHOOL_SEED,
  });

  // Reset students (cascades grades, achievements, correctionRequests) & student users
  await prisma.user.deleteMany({
    where: { role: "SISWA" },
  });
  await prisma.student.deleteMany({
    where: { schoolId: school.id },
  });

  // Upsert staff users (ADMIN & PANITIA)
  for (const staff of DEFAULT_STAFF_USERS_SEED) {
    await prisma.user.upsert({
      where: { username: staff.username },
      update: {
        name: staff.name,
        role: staff.role,
        passwordHash: hashPassword(staff.password),
        isActive: true,
      },
      create: {
        username: staff.username,
        name: staff.name,
        role: staff.role,
        passwordHash: hashPassword(staff.password),
        isActive: true,
      },
    });
  }

  const createdStudents: { id: string; nisn: string; record: StudentRecord }[] =
    [];
  const studentPasswordHash = hashPassword(DEFAULT_STUDENT_PASSWORD);

  for (const s of DEFAULT_STUDENTS_SEED) {
    const agg = aggregateSubjectGrades(s.subjectGrades);
    const achPts = calculateTopAchievementPoints(s.achievements);
    const decision = s.eligibilityDecision ?? "PENDING";

    const created = await prisma.student.create({
      data: {
        nisn: s.nisn,
        nis: s.nis ?? null,
        name: s.name,
        parentName: s.parentName ?? null,
        className: s.className ?? null,
        major: s.major,
        hasValidNisn: s.hasValidNisn,
        hasTkaScore: s.hasTkaScore,
        sem1Avg: agg.sem1Avg,
        sem2Avg: agg.sem2Avg,
        sem3Avg: agg.sem3Avg,
        sem4Avg: agg.sem4Avg,
        sem5Avg: agg.sem5Avg,
        overallAvg: agg.overallAvg,
        achievementPts: achPts,
        eligibilityDecision: decision,
        decisionReason: s.decisionReason ?? null,
        decisionUpdatedAt: decision !== "PENDING" ? new Date() : null,
        decisionUpdatedBy: s.decisionUpdatedBy ?? null,
        universityChoice1Id: s.universityChoice1Id ?? null,
        universityChoice1Name: s.universityChoice1Name ?? null,
        universityChoice1Program: s.universityChoice1Program ?? null,
        universityChoice2Id: s.universityChoice2Id ?? null,
        universityChoice2Name: s.universityChoice2Name ?? null,
        universityChoice2Program: s.universityChoice2Program ?? null,
        schoolId: school.id,
        subjectGrades: {
          create: s.subjectGrades.map((g) => ({
            semester: g.semester,
            subjectName: g.subjectName,
            score: g.score,
          })),
        },
        achievements: {
          create: s.achievements.map((a) => ({
            title: a.title,
            level: a.level,
            points: a.points,
          })),
        },
      },
    });

    await prisma.user.create({
      data: {
        username: created.nisn,
        passwordHash: studentPasswordHash,
        name: created.name,
        role: "SISWA",
        isActive: true,
        studentId: created.id,
      },
    });

    createdStudents.push({
      id: created.id,
      nisn: created.nisn,
      record: {
        id: created.id,
        nisn: created.nisn,
        name: created.name,
        major: created.major,
        hasValidNisn: created.hasValidNisn,
        hasTkaScore: created.hasTkaScore,
        semesters: agg.semesters,
        achievementPoints: achPts,
        eligibilityDecision: decision,
      },
    });
  }

  // Seed sample grade correction requests
  const studentIdByNisn = new Map(createdStudents.map((c) => [c.nisn, c.id]));
  for (const corr of DEFAULT_CORRECTION_REQUESTS_SEED) {
    const studentId = studentIdByNisn.get(corr.studentNisn);
    if (!studentId) continue;
    await prisma.gradeCorrectionRequest.create({
      data: {
        studentId,
        semester: corr.semester,
        subjectName: corr.subjectName,
        currentScore: corr.currentScore,
        requestedScore: corr.requestedScore,
        reason: corr.reason,
        status: corr.status,
        reviewNote: corr.reviewNote,
        reviewedBy: corr.reviewedBy,
        reviewedAt: corr.status !== "PENDING" ? new Date() : null,
      },
    });
  }

  const evaluation = evaluateEligibility(
    createdStudents.map((c) => c.record),
    {
      accreditation: school.accreditation,
      usesERapor: school.usesERapor,
      totalStudents: school.totalGrade12,
      quotaMode: school.quotaMode === "SCHOOL_WIDE" ? "SCHOOL_WIDE" : "PER_MAJOR",
      activeSemesters: school.activeSemesters === 4 ? 4 : 5,
    },
    school.useAchievementTieBreaker
  );

  await prisma.$transaction(
    evaluation.ranked.map((ranked) =>
      prisma.student.update({
        where: { id: ranked.id },
        data: {
          rank: ranked.rank,
          groupRank: ranked.groupRank,
          status: ranked.status,
        },
      })
    )
  );

  console.log(
    `Seeding selesai: ${evaluation.summary.totalStudents} siswa (${evaluation.summary.eligibleCount} Eligible, ${evaluation.summary.notEligibleCount} Cadangan, ${evaluation.summary.incompleteCount} Perlu Verifikasi), 20 akun pengguna, dan ${DEFAULT_CORRECTION_REQUESTS_SEED.length} pengajuan pembetulan nilai.`
  );
}

main()
  .catch((error) => {
    console.error("Gagal melakukan seeding:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
