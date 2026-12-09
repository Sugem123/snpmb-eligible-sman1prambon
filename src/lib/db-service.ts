import { Prisma } from "@prisma/client";
import {
  hashPassword,
  verifyPassword,
  type SessionUser,
  type UserRole,
} from "./auth";
import {
  aggregateSubjectGrades,
  calculateTopAchievementPoints,
  evaluateEligibility,
  type Accreditation,
  type AchievementInput,
  type EligibilityDecision,
  type EligibilityStatus,
  type EligibilitySummary,
  type RankedStudent,
  type SchoolQuotaResult,
  type StudentRecord,
  type SubjectGradeInput,
} from "./eligibility";
import type { ParsedCsvStudent } from "./csv";
import { prisma } from "./prisma";
import { findUniversityById } from "./universities";
import {
  DEFAULT_CORRECTION_REQUESTS_SEED,
  DEFAULT_SCHOOL_SEED,
  DEFAULT_STAFF_USERS_SEED,
  DEFAULT_STUDENT_PASSWORD,
  DEFAULT_STUDENTS_SEED,
  type CorrectionStatus,
} from "./seed-data";

export type StorageMode = "postgres" | "memory";

export interface SchoolConfigDto {
  id: string;
  npsn: string;
  name: string;
  accreditation: Accreditation;
  usesERapor: boolean;
  totalGrade12: number;
  academicYear: string;
  useAchievementTieBreaker: boolean;
}

export interface DashboardStudentDto extends RankedStudent {
  sem1Avg: number;
  sem2Avg: number;
  sem3Avg: number;
  sem4Avg: number;
  sem5Avg: number;
  overallAvg: number;
  decisionReason: string | null;
  decisionUpdatedAt: string | null;
  decisionUpdatedBy: string | null;
  universityChoice1Id: string | null;
  universityChoice1Name: string | null;
  universityChoice1Program: string | null;
  universityChoice2Id: string | null;
  universityChoice2Name: string | null;
  universityChoice2Program: string | null;
  subjectGrades: SubjectGradeInput[];
  achievements: AchievementInput[];
}

export interface DashboardPayload {
  school: SchoolConfigDto;
  quota: SchoolQuotaResult;
  cutoffScore: number | null;
  summary: EligibilitySummary;
  students: DashboardStudentDto[];
  pendingCorrectionsCount: number;
  storageMode: StorageMode;
}

export interface GradeCorrectionRequestDto {
  id: string;
  studentId: string;
  studentName: string;
  studentNisn: string;
  studentMajor: string;
  semester: number;
  subjectName: string;
  currentScore: number;
  requestedScore: number;
  reason: string;
  status: CorrectionStatus;
  reviewNote: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StudentPortalPayload {
  school: SchoolConfigDto;
  quota: SchoolQuotaResult;
  cutoffScore: number | null;
  student: DashboardStudentDto;
  correctionRequests: GradeCorrectionRequestDto[];
  storageMode: StorageMode;
}

export interface UserDto {
  id: string;
  username: string;
  name: string;
  role: UserRole;
  isActive: boolean;
  studentId: string | null;
  studentName: string | null;
  studentNisn: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateSchoolInput {
  npsn?: string;
  name?: string;
  accreditation?: Accreditation;
  usesERapor?: boolean;
  totalGrade12?: number;
  academicYear?: string;
  useAchievementTieBreaker?: boolean;
}

export interface CreateStudentInput {
  nisn: string;
  name: string;
  major: string;
  hasValidNisn: boolean;
  hasTkaScore: boolean;
  subjectGrades?: SubjectGradeInput[];
  achievements?: AchievementInput[];
}

export interface UpdateStudentInput {
  nisn?: string;
  name?: string;
  major?: string;
  hasValidNisn?: boolean;
  hasTkaScore?: boolean;
  achievements?: AchievementInput[];
}

export interface UpdateGradesInput {
  subjectGrades: SubjectGradeInput[];
  achievements?: AchievementInput[];
  hasValidNisn?: boolean;
  hasTkaScore?: boolean;
}

export interface CreateCorrectionInput {
  semester: number;
  subjectName: string;
  requestedScore: number;
  reason: string;
}

export interface CreateUserInput {
  username: string;
  password: string;
  name: string;
  role: UserRole;
  isActive?: boolean;
  studentId?: string | null;
}

export interface UpdateUserInput {
  username?: string;
  password?: string;
  name?: string;
  role?: UserRole;
  isActive?: boolean;
  studentId?: string | null;
}

export interface UpdateUniversityChoicesInput {
  choice1Id?: string | null;
  choice1Name?: string | null;
  choice1Program?: string | null;
  choice2Id?: string | null;
  choice2Name?: string | null;
  choice2Program?: string | null;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

interface MemoryStudent {
  id: string;
  nisn: string;
  name: string;
  major: string;
  hasValidNisn: boolean;
  hasTkaScore: boolean;
  eligibilityDecision: EligibilityDecision;
  decisionReason: string | null;
  decisionUpdatedAt: string | null;
  decisionUpdatedBy: string | null;
  universityChoice1Id: string | null;
  universityChoice1Name: string | null;
  universityChoice1Program: string | null;
  universityChoice2Id: string | null;
  universityChoice2Name: string | null;
  universityChoice2Program: string | null;
  subjectGrades: SubjectGradeInput[];
  achievements: AchievementInput[];
}

interface MemoryUser {
  id: string;
  username: string;
  passwordHash: string;
  name: string;
  role: UserRole;
  isActive: boolean;
  studentId: string | null;
  createdAt: string;
  updatedAt: string;
}

interface MemoryCorrectionRequest {
  id: string;
  studentId: string;
  semester: number;
  subjectName: string;
  currentScore: number;
  requestedScore: number;
  reason: string;
  status: CorrectionStatus;
  reviewNote: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface MemoryStore {
  school: SchoolConfigDto;
  students: MemoryStudent[];
  users: MemoryUser[];
  correctionRequests: MemoryCorrectionRequest[];
}

const globalForMemory = globalThis as unknown as {
  snpmbMemoryStoreV2: MemoryStore | undefined;
};

function createId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

function getMemoryStore(): MemoryStore {
  if (!globalForMemory.snpmbMemoryStoreV2) {
    const nowIso = new Date().toISOString();
    const studentPasswordHash = hashPassword(DEFAULT_STUDENT_PASSWORD);

    const students: MemoryStudent[] = DEFAULT_STUDENTS_SEED.map((s, idx) => {
      const decision = s.eligibilityDecision ?? "PENDING";
      return {
        id: `mem_student_${idx + 1}`,
        nisn: s.nisn,
        name: s.name,
        major: s.major,
        hasValidNisn: s.hasValidNisn,
        hasTkaScore: s.hasTkaScore,
        eligibilityDecision: decision,
        decisionReason: s.decisionReason ?? null,
        decisionUpdatedAt: decision !== "PENDING" ? nowIso : null,
        decisionUpdatedBy: s.decisionUpdatedBy ?? null,
        universityChoice1Id: s.universityChoice1Id ?? null,
        universityChoice1Name: s.universityChoice1Name ?? null,
        universityChoice1Program: s.universityChoice1Program ?? null,
        universityChoice2Id: s.universityChoice2Id ?? null,
        universityChoice2Name: s.universityChoice2Name ?? null,
        universityChoice2Program: s.universityChoice2Program ?? null,
        subjectGrades: s.subjectGrades.map((g, gIdx) => ({
          id: `mem_grade_${idx + 1}_${gIdx + 1}`,
          ...g,
        })),
        achievements: s.achievements.map((a, aIdx) => ({
          id: `mem_ach_${idx + 1}_${aIdx + 1}`,
          ...a,
        })),
      };
    });

    const staffUsers: MemoryUser[] = DEFAULT_STAFF_USERS_SEED.map((u, idx) => ({
      id: `mem_staff_${idx + 1}`,
      username: u.username,
      passwordHash: hashPassword(u.password),
      name: u.name,
      role: u.role,
      isActive: true,
      studentId: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    }));

    const studentUsers: MemoryUser[] = students.map((s, idx) => ({
      id: `mem_user_siswa_${idx + 1}`,
      username: s.nisn,
      passwordHash: studentPasswordHash,
      name: s.name,
      role: "SISWA",
      isActive: true,
      studentId: s.id,
      createdAt: nowIso,
      updatedAt: nowIso,
    }));

    const studentByNisn = new Map(students.map((s) => [s.nisn, s]));
    const correctionRequests: MemoryCorrectionRequest[] = [];
    DEFAULT_CORRECTION_REQUESTS_SEED.forEach((c, idx) => {
      const student = studentByNisn.get(c.studentNisn);
      if (!student) return;
      correctionRequests.push({
        id: `mem_corr_${idx + 1}`,
        studentId: student.id,
        semester: c.semester,
        subjectName: c.subjectName,
        currentScore: c.currentScore,
        requestedScore: c.requestedScore,
        reason: c.reason,
        status: c.status,
        reviewNote: c.reviewNote,
        reviewedBy: c.reviewedBy,
        reviewedAt: c.status !== "PENDING" ? nowIso : null,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    });

    globalForMemory.snpmbMemoryStoreV2 = {
      school: {
        id: "mem_school_1",
        ...DEFAULT_SCHOOL_SEED,
      },
      students,
      users: [...staffUsers, ...studentUsers],
      correctionRequests,
    };
  }
  return globalForMemory.snpmbMemoryStoreV2;
}

function buildMemoryDashboard(): DashboardPayload {
  const store = getMemoryStore();

  const records: StudentRecord[] = store.students.map((s) => {
    const agg = aggregateSubjectGrades(s.subjectGrades);
    const achPts = calculateTopAchievementPoints(s.achievements);
    return {
      id: s.id,
      nisn: s.nisn,
      name: s.name,
      major: s.major,
      hasValidNisn: s.hasValidNisn,
      hasTkaScore: s.hasTkaScore,
      semesters: agg.semesters,
      achievementPoints: achPts,
      eligibilityDecision: s.eligibilityDecision,
    };
  });

  const evaluation = evaluateEligibility(
    records,
    {
      accreditation: store.school.accreditation,
      usesERapor: store.school.usesERapor,
      totalStudents: store.school.totalGrade12,
    },
    store.school.useAchievementTieBreaker
  );

  const rawById = new Map(store.students.map((s) => [s.id, s]));

  const students: DashboardStudentDto[] = evaluation.ranked.map((ranked) => {
    const raw = rawById.get(ranked.id);
    return {
      ...ranked,
      sem1Avg: ranked.semesters[0],
      sem2Avg: ranked.semesters[1],
      sem3Avg: ranked.semesters[2],
      sem4Avg: ranked.semesters[3],
      sem5Avg: ranked.semesters[4],
      overallAvg: ranked.averageScore,
      decisionReason: raw?.decisionReason ?? null,
      decisionUpdatedAt: raw?.decisionUpdatedAt ?? null,
      decisionUpdatedBy: raw?.decisionUpdatedBy ?? null,
      universityChoice1Id: raw?.universityChoice1Id ?? null,
      universityChoice1Name: raw?.universityChoice1Name ?? null,
      universityChoice1Program: raw?.universityChoice1Program ?? null,
      universityChoice2Id: raw?.universityChoice2Id ?? null,
      universityChoice2Name: raw?.universityChoice2Name ?? null,
      universityChoice2Program: raw?.universityChoice2Program ?? null,
      subjectGrades: raw ? raw.subjectGrades : [],
      achievements: raw ? raw.achievements : [],
    };
  });

  const pendingCorrectionsCount = store.correctionRequests.filter(
    (c) => c.status === "PENDING"
  ).length;

  return {
    school: store.school,
    quota: evaluation.quota,
    cutoffScore: evaluation.cutoffScore,
    summary: evaluation.summary,
    students,
    pendingCorrectionsCount,
    storageMode: "memory",
  };
}

function mapMemoryCorrectionDto(
  store: MemoryStore,
  c: MemoryCorrectionRequest
): GradeCorrectionRequestDto {
  const student = store.students.find((s) => s.id === c.studentId);
  return {
    ...c,
    studentName: student?.name ?? "Siswa",
    studentNisn: student?.nisn ?? "-",
    studentMajor: student?.major ?? "-",
  };
}

function mapMemoryUserDto(store: MemoryStore, u: MemoryUser): UserDto {
  const student = u.studentId
    ? store.students.find((s) => s.id === u.studentId)
    : undefined;
  return {
    id: u.id,
    username: u.username,
    name: u.name,
    role: u.role,
    isActive: u.isActive,
    studentId: u.studentId,
    studentName: student?.name ?? null,
    studentNisn: student?.nisn ?? null,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };
}

function isDatabaseUnavailableError(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientInitializationError) {
    return true;
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return [
      "P1000",
      "P1001",
      "P1002",
      "P1003",
      "P1008",
      "P1017",
      "P2021",
      "P2022",
    ].includes(error.code);
  }
  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    return (
      msg.includes("can't reach database server") ||
      msg.includes("econnrefused") ||
      msg.includes("authentication failed") ||
      msg.includes("does not exist") ||
      msg.includes("prismaclientinitializationerror")
    );
  }
  return false;
}

function handlePrismaKnownError(error: unknown): never {
  if (error instanceof ApiError) {
    throw error;
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      throw new ApiError(
        "Data duplikat ditemukan (NISN, NPSN, atau username sudah terdaftar).",
        409
      );
    }
    if (error.code === "P2025") {
      throw new ApiError("Data yang dimaksud tidak ditemukan.", 404);
    }
  }
  throw error;
}

async function ensureDefaultDataInDb() {
  let school = await prisma.schoolConfig.findFirst({
    orderBy: { updatedAt: "desc" },
  });

  if (!school) {
    school = await prisma.schoolConfig.create({
      data: DEFAULT_SCHOOL_SEED,
    });

    const studentPasswordHash = hashPassword(DEFAULT_STUDENT_PASSWORD);
    const createdByNisn = new Map<string, string>();

    for (const s of DEFAULT_STUDENTS_SEED) {
      const agg = aggregateSubjectGrades(s.subjectGrades);
      const achPts = calculateTopAchievementPoints(s.achievements);
      const decision = s.eligibilityDecision ?? "PENDING";

      const created = await prisma.student.create({
        data: {
          nisn: s.nisn,
          name: s.name,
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

      createdByNisn.set(created.nisn, created.id);

      await prisma.user.upsert({
        where: { username: created.nisn },
        update: { studentId: created.id, name: created.name },
        create: {
          username: created.nisn,
          passwordHash: studentPasswordHash,
          name: created.name,
          role: "SISWA",
          isActive: true,
          studentId: created.id,
        },
      });
    }

    for (const corr of DEFAULT_CORRECTION_REQUESTS_SEED) {
      const studentId = createdByNisn.get(corr.studentNisn);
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

    await recalculateAndSyncSchool(school.id);
  }

  // Ensure default staff accounts exist
  const userCount = await prisma.user.count();
  if (userCount === 0) {
    for (const staff of DEFAULT_STAFF_USERS_SEED) {
      await prisma.user.upsert({
        where: { username: staff.username },
        update: {},
        create: {
          username: staff.username,
          passwordHash: hashPassword(staff.password),
          name: staff.name,
          role: staff.role,
          isActive: true,
        },
      });
    }
  } else {
    for (const staff of DEFAULT_STAFF_USERS_SEED) {
      const exists = await prisma.user.findUnique({
        where: { username: staff.username },
      });
      if (!exists) {
        await prisma.user.create({
          data: {
            username: staff.username,
            passwordHash: hashPassword(staff.password),
            name: staff.name,
            role: staff.role,
            isActive: true,
          },
        });
      }
    }
  }

  return school;
}

/**
 * Menghitung ulang rata-rata semester, poin prestasi (top 3), peringkat, dan status
 * seluruh siswa di sekolah tertentu lalu menyinkronkannya ke PostgreSQL.
 */
export async function recalculateAndSyncSchool(
  schoolId: string
): Promise<DashboardPayload> {
  const school = await prisma.schoolConfig.findUnique({
    where: { id: schoolId },
  });

  if (!school) {
    throw new ApiError("Konfigurasi sekolah tidak ditemukan.", 404);
  }

  const [dbStudents, pendingCorrectionsCount] = await Promise.all([
    prisma.student.findMany({
      where: { schoolId },
      include: {
        subjectGrades: {
          orderBy: [{ semester: "asc" }, { subjectName: "asc" }],
        },
        achievements: {
          orderBy: { points: "desc" },
        },
      },
    }),
    prisma.gradeCorrectionRequest.count({
      where: { status: "PENDING" },
    }),
  ]);

  const computedById = new Map<
    string,
    {
      semesters: [number, number, number, number, number];
      overallAvg: number;
      achievementPts: number;
    }
  >();

  const records: StudentRecord[] = dbStudents.map((s) => {
    const agg = aggregateSubjectGrades(s.subjectGrades);
    const achPts = calculateTopAchievementPoints(s.achievements);
    computedById.set(s.id, {
      semesters: agg.semesters,
      overallAvg: agg.overallAvg,
      achievementPts: achPts,
    });

    return {
      id: s.id,
      nisn: s.nisn,
      name: s.name,
      major: s.major,
      hasValidNisn: s.hasValidNisn,
      hasTkaScore: s.hasTkaScore,
      semesters: agg.semesters,
      achievementPoints: achPts,
      eligibilityDecision: s.eligibilityDecision as EligibilityDecision,
    };
  });

  const evaluation = evaluateEligibility(
    records,
    {
      accreditation: school.accreditation as Accreditation,
      usesERapor: school.usesERapor,
      totalStudents: school.totalGrade12,
    },
    school.useAchievementTieBreaker
  );

  await prisma.$transaction(
    evaluation.ranked.map((ranked) => {
      const comp = computedById.get(ranked.id);
      return prisma.student.update({
        where: { id: ranked.id },
        data: {
          sem1Avg: comp?.semesters[0] ?? 0,
          sem2Avg: comp?.semesters[1] ?? 0,
          sem3Avg: comp?.semesters[2] ?? 0,
          sem4Avg: comp?.semesters[3] ?? 0,
          sem5Avg: comp?.semesters[4] ?? 0,
          overallAvg: ranked.averageScore,
          achievementPts: ranked.achievementPoints,
          rank: ranked.rank,
          status: ranked.status as EligibilityStatus,
        },
      });
    })
  );

  const rawById = new Map(dbStudents.map((s) => [s.id, s]));

  const students: DashboardStudentDto[] = evaluation.ranked.map((ranked) => {
    const raw = rawById.get(ranked.id);
    return {
      ...ranked,
      sem1Avg: ranked.semesters[0],
      sem2Avg: ranked.semesters[1],
      sem3Avg: ranked.semesters[2],
      sem4Avg: ranked.semesters[3],
      sem5Avg: ranked.semesters[4],
      overallAvg: ranked.averageScore,
      decisionReason: raw?.decisionReason ?? null,
      decisionUpdatedAt: raw?.decisionUpdatedAt
        ? raw.decisionUpdatedAt.toISOString()
        : null,
      decisionUpdatedBy: raw?.decisionUpdatedBy ?? null,
      universityChoice1Id: raw?.universityChoice1Id ?? null,
      universityChoice1Name: raw?.universityChoice1Name ?? null,
      universityChoice1Program: raw?.universityChoice1Program ?? null,
      universityChoice2Id: raw?.universityChoice2Id ?? null,
      universityChoice2Name: raw?.universityChoice2Name ?? null,
      universityChoice2Program: raw?.universityChoice2Program ?? null,
      subjectGrades: raw
        ? raw.subjectGrades.map((g) => ({
            id: g.id,
            semester: g.semester,
            subjectName: g.subjectName,
            score: g.score,
          }))
        : [],
      achievements: raw
        ? raw.achievements.map((a) => ({
            id: a.id,
            title: a.title,
            level: a.level,
            points: a.points,
          }))
        : [],
    };
  });

  return {
    school: {
      id: school.id,
      npsn: school.npsn,
      name: school.name,
      accreditation: school.accreditation as Accreditation,
      usesERapor: school.usesERapor,
      totalGrade12: school.totalGrade12,
      academicYear: school.academicYear,
      useAchievementTieBreaker: school.useAchievementTieBreaker,
    },
    quota: evaluation.quota,
    cutoffScore: evaluation.cutoffScore,
    summary: evaluation.summary,
    students,
    pendingCorrectionsCount,
    storageMode: "postgres",
  };
}

export async function getStorageMode(): Promise<StorageMode> {
  try {
    await prisma.schoolConfig.count();
    return "postgres";
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return "memory";
    }
    return "postgres";
  }
}

export async function authenticateUser(
  username: string,
  password: string
): Promise<{ user: SessionUser; storageMode: StorageMode } | null> {
  const cleanUsername = username.trim();
  if (!cleanUsername || !password) return null;

  try {
    await ensureDefaultDataInDb();
    const user = await prisma.user.findUnique({
      where: { username: cleanUsername },
    });

    if (!user || !user.isActive) return null;
    if (!verifyPassword(password, user.passwordHash)) return null;

    return {
      user: {
        id: user.id,
        username: user.username,
        name: user.name,
        role: user.role as UserRole,
        studentId: user.studentId,
      },
      storageMode: "postgres",
    };
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      const store = getMemoryStore();
      const user = store.users.find((u) => u.username === cleanUsername);
      if (!user || !user.isActive) return null;
      if (!verifyPassword(password, user.passwordHash)) return null;

      return {
        user: {
          id: user.id,
          username: user.username,
          name: user.name,
          role: user.role,
          studentId: user.studentId,
        },
        storageMode: "memory",
      };
    }
    handlePrismaKnownError(error);
  }
}

export async function getDashboardData(): Promise<DashboardPayload> {
  try {
    const school = await ensureDefaultDataInDb();
    return await recalculateAndSyncSchool(school.id);
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return buildMemoryDashboard();
    }
    handlePrismaKnownError(error);
  }
}

export async function getStudentPortalData(
  studentId: string
): Promise<StudentPortalPayload> {
  const dashboard = await getDashboardData();
  const student = dashboard.students.find((s) => s.id === studentId);
  if (!student) {
    throw new ApiError("Data siswa tidak ditemukan.", 404);
  }

  const { corrections } = await listCorrectionRequests(studentId);

  return {
    school: dashboard.school,
    quota: dashboard.quota,
    cutoffScore: dashboard.cutoffScore,
    student,
    correctionRequests: corrections,
    storageMode: dashboard.storageMode,
  };
}

export async function updateSchoolConfig(
  input: UpdateSchoolInput
): Promise<DashboardPayload> {
  try {
    const school = await ensureDefaultDataInDb();
    await prisma.schoolConfig.update({
      where: { id: school.id },
      data: {
        ...(input.npsn !== undefined ? { npsn: input.npsn } : {}),
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.accreditation !== undefined
          ? { accreditation: input.accreditation }
          : {}),
        ...(input.usesERapor !== undefined
          ? { usesERapor: input.usesERapor }
          : {}),
        ...(input.totalGrade12 !== undefined
          ? { totalGrade12: input.totalGrade12 }
          : {}),
        ...(input.academicYear !== undefined
          ? { academicYear: input.academicYear }
          : {}),
        ...(input.useAchievementTieBreaker !== undefined
          ? { useAchievementTieBreaker: input.useAchievementTieBreaker }
          : {}),
      },
    });

    return await recalculateAndSyncSchool(school.id);
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      const store = getMemoryStore();
      store.school = {
        ...store.school,
        ...input,
      };
      return buildMemoryDashboard();
    }
    handlePrismaKnownError(error);
  }
}

export async function createStudent(
  input: CreateStudentInput
): Promise<DashboardPayload> {
  const cleanNisn = input.nisn.trim();
  const cleanName = input.name.trim();
  const cleanMajor = input.major.trim();

  try {
    const school = await ensureDefaultDataInDb();
    const subjectGrades = input.subjectGrades ?? [];
    const achievements = input.achievements ?? [];
    const agg = aggregateSubjectGrades(subjectGrades);
    const achPts = calculateTopAchievementPoints(achievements);

    const created = await prisma.student.create({
      data: {
        nisn: cleanNisn,
        name: cleanName,
        major: cleanMajor,
        hasValidNisn: input.hasValidNisn,
        hasTkaScore: input.hasTkaScore,
        sem1Avg: agg.sem1Avg,
        sem2Avg: agg.sem2Avg,
        sem3Avg: agg.sem3Avg,
        sem4Avg: agg.sem4Avg,
        sem5Avg: agg.sem5Avg,
        overallAvg: agg.overallAvg,
        achievementPts: achPts,
        schoolId: school.id,
        subjectGrades:
          subjectGrades.length > 0
            ? {
                create: subjectGrades.map((g) => ({
                  semester: g.semester,
                  subjectName: g.subjectName.trim(),
                  score: g.score,
                })),
              }
            : undefined,
        achievements:
          achievements.length > 0
            ? {
                create: achievements.map((a) => ({
                  title: a.title.trim(),
                  level: a.level.trim(),
                  points: a.points,
                })),
              }
            : undefined,
      },
    });

    // Auto-create SISWA account if username (NISN) does not exist
    const existingUser = await prisma.user.findUnique({
      where: { username: cleanNisn },
    });
    if (!existingUser) {
      await prisma.user.create({
        data: {
          username: cleanNisn,
          passwordHash: hashPassword(DEFAULT_STUDENT_PASSWORD),
          name: cleanName,
          role: "SISWA",
          isActive: true,
          studentId: created.id,
        },
      });
    }

    return await recalculateAndSyncSchool(school.id);
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      const store = getMemoryStore();
      if (store.students.some((s) => s.nisn === cleanNisn)) {
        throw new ApiError("NISN tersebut sudah terdaftar.", 409);
      }
      const newStudentId = createId("mem_student");
      store.students.push({
        id: newStudentId,
        nisn: cleanNisn,
        name: cleanName,
        major: cleanMajor,
        hasValidNisn: input.hasValidNisn,
        hasTkaScore: input.hasTkaScore,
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
        subjectGrades: (input.subjectGrades ?? []).map((g) => ({
          id: createId("mem_grade"),
          semester: g.semester,
          subjectName: g.subjectName.trim(),
          score: g.score,
        })),
        achievements: (input.achievements ?? []).map((a) => ({
          id: createId("mem_ach"),
          title: a.title.trim(),
          level: a.level.trim(),
          points: a.points,
        })),
      });

      if (!store.users.some((u) => u.username === cleanNisn)) {
        const nowIso = new Date().toISOString();
        store.users.push({
          id: createId("mem_user"),
          username: cleanNisn,
          passwordHash: hashPassword(DEFAULT_STUDENT_PASSWORD),
          name: cleanName,
          role: "SISWA",
          isActive: true,
          studentId: newStudentId,
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      }

      return buildMemoryDashboard();
    }
    handlePrismaKnownError(error);
  }
}

export async function updateStudent(
  studentId: string,
  input: UpdateStudentInput
): Promise<DashboardPayload> {
  try {
    const existing = await prisma.student.findUnique({
      where: { id: studentId },
    });
    if (!existing) {
      throw new ApiError("Siswa tidak ditemukan.", 404);
    }

    await prisma.$transaction(async (tx) => {
      await tx.student.update({
        where: { id: studentId },
        data: {
          ...(input.nisn !== undefined ? { nisn: input.nisn.trim() } : {}),
          ...(input.name !== undefined ? { name: input.name.trim() } : {}),
          ...(input.major !== undefined ? { major: input.major.trim() } : {}),
          ...(input.hasValidNisn !== undefined
            ? { hasValidNisn: input.hasValidNisn }
            : {}),
          ...(input.hasTkaScore !== undefined
            ? { hasTkaScore: input.hasTkaScore }
            : {}),
        },
      });

      if (input.achievements !== undefined) {
        await tx.achievement.deleteMany({ where: { studentId } });
        if (input.achievements.length > 0) {
          await tx.achievement.createMany({
            data: input.achievements.map((a) => ({
              studentId,
              title: a.title.trim(),
              level: a.level.trim(),
              points: a.points,
            })),
          });
        }
      }
    });

    return await recalculateAndSyncSchool(existing.schoolId);
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      const store = getMemoryStore();
      const student = store.students.find((s) => s.id === studentId);
      if (!student) {
        throw new ApiError("Siswa tidak ditemukan.", 404);
      }
      if (input.nisn !== undefined) {
        const trimmed = input.nisn.trim();
        if (
          store.students.some((s) => s.id !== studentId && s.nisn === trimmed)
        ) {
          throw new ApiError("NISN tersebut sudah digunakan siswa lain.", 409);
        }
        student.nisn = trimmed;
      }
      if (input.name !== undefined) student.name = input.name.trim();
      if (input.major !== undefined) student.major = input.major.trim();
      if (input.hasValidNisn !== undefined) {
        student.hasValidNisn = input.hasValidNisn;
      }
      if (input.hasTkaScore !== undefined) {
        student.hasTkaScore = input.hasTkaScore;
      }
      if (input.achievements !== undefined) {
        student.achievements = input.achievements.map((a) => ({
          id: a.id ?? createId("mem_ach"),
          title: a.title.trim(),
          level: a.level.trim(),
          points: a.points,
        }));
      }
      return buildMemoryDashboard();
    }
    handlePrismaKnownError(error);
  }
}

export async function setStudentDecision(
  studentId: string,
  decision: EligibilityDecision,
  reason: string | undefined,
  updatedBy: string
): Promise<DashboardPayload> {
  const cleanReason = reason?.trim() || null;

  try {
    const existing = await prisma.student.findUnique({
      where: { id: studentId },
    });
    if (!existing) {
      throw new ApiError("Siswa tidak ditemukan.", 404);
    }

    await prisma.student.update({
      where: { id: studentId },
      data: {
        eligibilityDecision: decision,
        decisionReason: cleanReason,
        decisionUpdatedAt: new Date(),
        decisionUpdatedBy: updatedBy,
      },
    });

    return await recalculateAndSyncSchool(existing.schoolId);
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      const store = getMemoryStore();
      const student = store.students.find((s) => s.id === studentId);
      if (!student) {
        throw new ApiError("Siswa tidak ditemukan.", 404);
      }
      student.eligibilityDecision = decision;
      student.decisionReason = cleanReason;
      student.decisionUpdatedAt = new Date().toISOString();
      student.decisionUpdatedBy = updatedBy;
      return buildMemoryDashboard();
    }
    handlePrismaKnownError(error);
  }
}

export async function deleteStudent(
  studentId: string
): Promise<DashboardPayload> {
  try {
    const existing = await prisma.student.findUnique({
      where: { id: studentId },
    });
    if (!existing) {
      throw new ApiError("Siswa tidak ditemukan.", 404);
    }

    await prisma.student.delete({ where: { id: studentId } });
    return await recalculateAndSyncSchool(existing.schoolId);
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      const store = getMemoryStore();
      const idx = store.students.findIndex((s) => s.id === studentId);
      if (idx === -1) {
        throw new ApiError("Siswa tidak ditemukan.", 404);
      }
      store.students.splice(idx, 1);
      store.correctionRequests = store.correctionRequests.filter(
        (c) => c.studentId !== studentId
      );
      store.users.forEach((u) => {
        if (u.studentId === studentId) u.studentId = null;
      });
      return buildMemoryDashboard();
    }
    handlePrismaKnownError(error);
  }
}

export async function updateStudentGrades(
  studentId: string,
  input: UpdateGradesInput
): Promise<DashboardPayload> {
  const dedupedMap = new Map<string, SubjectGradeInput>();
  for (const g of input.subjectGrades) {
    const cleanName = g.subjectName.trim();
    if (!cleanName) continue;
    dedupedMap.set(`${g.semester}::${cleanName.toLowerCase()}`, {
      semester: g.semester,
      subjectName: cleanName,
      score: g.score,
    });
  }
  const cleanGrades = Array.from(dedupedMap.values());

  try {
    const existing = await prisma.student.findUnique({
      where: { id: studentId },
    });
    if (!existing) {
      throw new ApiError("Siswa tidak ditemukan.", 404);
    }

    await prisma.$transaction(async (tx) => {
      await tx.subjectGrade.deleteMany({ where: { studentId } });
      if (cleanGrades.length > 0) {
        await tx.subjectGrade.createMany({
          data: cleanGrades.map((g) => ({
            studentId,
            semester: g.semester,
            subjectName: g.subjectName,
            score: g.score,
          })),
        });
      }

      if (input.achievements !== undefined) {
        await tx.achievement.deleteMany({ where: { studentId } });
        if (input.achievements.length > 0) {
          await tx.achievement.createMany({
            data: input.achievements.map((a) => ({
              studentId,
              title: a.title.trim(),
              level: a.level.trim(),
              points: a.points,
            })),
          });
        }
      }

      if (
        input.hasValidNisn !== undefined ||
        input.hasTkaScore !== undefined
      ) {
        await tx.student.update({
          where: { id: studentId },
          data: {
            ...(input.hasValidNisn !== undefined
              ? { hasValidNisn: input.hasValidNisn }
              : {}),
            ...(input.hasTkaScore !== undefined
              ? { hasTkaScore: input.hasTkaScore }
              : {}),
          },
        });
      }
    });

    return await recalculateAndSyncSchool(existing.schoolId);
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      const store = getMemoryStore();
      const student = store.students.find((s) => s.id === studentId);
      if (!student) {
        throw new ApiError("Siswa tidak ditemukan.", 404);
      }
      student.subjectGrades = cleanGrades.map((g) => ({
        id: createId("mem_grade"),
        ...g,
      }));
      if (input.achievements !== undefined) {
        student.achievements = input.achievements.map((a) => ({
          id: a.id ?? createId("mem_ach"),
          title: a.title.trim(),
          level: a.level.trim(),
          points: a.points,
        }));
      }
      if (input.hasValidNisn !== undefined) {
        student.hasValidNisn = input.hasValidNisn;
      }
      if (input.hasTkaScore !== undefined) {
        student.hasTkaScore = input.hasTkaScore;
      }
      return buildMemoryDashboard();
    }
    handlePrismaKnownError(error);
  }
}

export async function importParsedCsvStudents(
  parsedStudents: ParsedCsvStudent[]
): Promise<{
  importedCount: number;
  updatedCount: number;
  dashboard: DashboardPayload;
}> {
  let importedCount = 0;
  let updatedCount = 0;

  try {
    const school = await ensureDefaultDataInDb();
    const studentPasswordHash = hashPassword(DEFAULT_STUDENT_PASSWORD);

    for (const item of parsedStudents) {
      const existing = await prisma.student.findUnique({
        where: { nisn: item.nisn },
      });

      if (!existing) {
        importedCount += 1;
        const created = await prisma.student.create({
          data: {
            nisn: item.nisn,
            name: item.name,
            major: item.major,
            hasValidNisn: item.hasValidNisn,
            hasTkaScore: item.hasTkaScore,
            schoolId: school.id,
            subjectGrades:
              item.subjectGrades.length > 0
                ? {
                    create: item.subjectGrades.map((g) => ({
                      semester: g.semester,
                      subjectName: g.subjectName,
                      score: g.score,
                    })),
                  }
                : undefined,
            achievements:
              item.achievementPoints && item.achievementPoints > 0
                ? {
                    create: [
                      {
                        title: "Rekap Prestasi CSV",
                        level: "Nasional",
                        points: item.achievementPoints,
                      },
                    ],
                  }
                : undefined,
          },
        });

        const existingUser = await prisma.user.findUnique({
          where: { username: item.nisn },
        });
        if (!existingUser) {
          await prisma.user.create({
            data: {
              username: item.nisn,
              passwordHash: studentPasswordHash,
              name: item.name,
              role: "SISWA",
              isActive: true,
              studentId: created.id,
            },
          });
        }
      } else {
        updatedCount += 1;
        await prisma.$transaction(async (tx) => {
          await tx.student.update({
            where: { id: existing.id },
            data: {
              name: item.name,
              major: item.major,
              hasValidNisn: item.hasValidNisn,
              hasTkaScore: item.hasTkaScore,
            },
          });

          for (const g of item.subjectGrades) {
            await tx.subjectGrade.upsert({
              where: {
                studentId_semester_subjectName: {
                  studentId: existing.id,
                  semester: g.semester,
                  subjectName: g.subjectName,
                },
              },
              update: { score: g.score },
              create: {
                studentId: existing.id,
                semester: g.semester,
                subjectName: g.subjectName,
                score: g.score,
              },
            });
          }

          if (item.achievementPoints !== undefined) {
            await tx.achievement.deleteMany({
              where: { studentId: existing.id },
            });
            if (item.achievementPoints > 0) {
              await tx.achievement.create({
                data: {
                  studentId: existing.id,
                  title: "Rekap Prestasi CSV",
                  level: "Nasional",
                  points: item.achievementPoints,
                },
              });
            }
          }
        });
      }
    }

    const dashboard = await recalculateAndSyncSchool(school.id);
    return { importedCount, updatedCount, dashboard };
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      const store = getMemoryStore();
      const studentPasswordHash = hashPassword(DEFAULT_STUDENT_PASSWORD);
      const nowIso = new Date().toISOString();
      importedCount = 0;
      updatedCount = 0;

      for (const item of parsedStudents) {
        const existing = store.students.find((s) => s.nisn === item.nisn);
        if (!existing) {
          importedCount += 1;
          const newId = createId("mem_student");
          store.students.push({
            id: newId,
            nisn: item.nisn,
            name: item.name,
            major: item.major,
            hasValidNisn: item.hasValidNisn,
            hasTkaScore: item.hasTkaScore,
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
            subjectGrades: item.subjectGrades.map((g) => ({
              id: createId("mem_grade"),
              ...g,
            })),
            achievements:
              item.achievementPoints && item.achievementPoints > 0
                ? [
                    {
                      id: createId("mem_ach"),
                      title: "Rekap Prestasi CSV",
                      level: "Nasional",
                      points: item.achievementPoints,
                    },
                  ]
                : [],
          });
          if (!store.users.some((u) => u.username === item.nisn)) {
            store.users.push({
              id: createId("mem_user"),
              username: item.nisn,
              passwordHash: studentPasswordHash,
              name: item.name,
              role: "SISWA",
              isActive: true,
              studentId: newId,
              createdAt: nowIso,
              updatedAt: nowIso,
            });
          }
        } else {
          updatedCount += 1;
          existing.name = item.name;
          existing.major = item.major;
          existing.hasValidNisn = item.hasValidNisn;
          existing.hasTkaScore = item.hasTkaScore;

          for (const g of item.subjectGrades) {
            const idx = existing.subjectGrades.findIndex(
              (eg) =>
                eg.semester === g.semester &&
                eg.subjectName.toLowerCase() === g.subjectName.toLowerCase()
            );
            if (idx !== -1) {
              existing.subjectGrades[idx] = {
                ...existing.subjectGrades[idx],
                score: g.score,
              };
            } else {
              existing.subjectGrades.push({
                id: createId("mem_grade"),
                ...g,
              });
            }
          }

          if (item.achievementPoints !== undefined) {
            existing.achievements =
              item.achievementPoints > 0
                ? [
                    {
                      id: createId("mem_ach"),
                      title: "Rekap Prestasi CSV",
                      level: "Nasional",
                      points: item.achievementPoints,
                    },
                  ]
                : [];
          }
        }
      }

      return {
        importedCount,
        updatedCount,
        dashboard: buildMemoryDashboard(),
      };
    }
    handlePrismaKnownError(error);
  }
}

export async function listCorrectionRequests(
  filterStudentId?: string
): Promise<{
  corrections: GradeCorrectionRequestDto[];
  storageMode: StorageMode;
}> {
  try {
    await ensureDefaultDataInDb();
    const rows = await prisma.gradeCorrectionRequest.findMany({
      where: filterStudentId ? { studentId: filterStudentId } : undefined,
      include: {
        student: {
          select: { name: true, nisn: true, major: true },
        },
      },
      orderBy: [{ createdAt: "desc" }],
    });

    return {
      corrections: rows.map((r) => ({
        id: r.id,
        studentId: r.studentId,
        studentName: r.student.name,
        studentNisn: r.student.nisn,
        studentMajor: r.student.major,
        semester: r.semester,
        subjectName: r.subjectName,
        currentScore: r.currentScore,
        requestedScore: r.requestedScore,
        reason: r.reason,
        status: r.status as CorrectionStatus,
        reviewNote: r.reviewNote,
        reviewedBy: r.reviewedBy,
        reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : null,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      })),
      storageMode: "postgres",
    };
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      const store = getMemoryStore();
      const filtered = filterStudentId
        ? store.correctionRequests.filter(
            (c) => c.studentId === filterStudentId
          )
        : store.correctionRequests;
      const sorted = [...filtered].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );
      return {
        corrections: sorted.map((c) => mapMemoryCorrectionDto(store, c)),
        storageMode: "memory",
      };
    }
    handlePrismaKnownError(error);
  }
}

export async function createCorrectionRequest(
  studentId: string,
  input: CreateCorrectionInput
): Promise<{
  correction: GradeCorrectionRequestDto;
  storageMode: StorageMode;
}> {
  const cleanSubject = input.subjectName.trim();
  const cleanReason = input.reason.trim();

  try {
    const student = await prisma.student.findUnique({
      where: { id: studentId },
      include: { subjectGrades: true },
    });
    if (!student) {
      throw new ApiError("Data siswa tidak ditemukan.", 404);
    }

    const existingGrade = student.subjectGrades.find(
      (g) =>
        g.semester === input.semester &&
        g.subjectName.toLowerCase() === cleanSubject.toLowerCase()
    );

    const created = await prisma.gradeCorrectionRequest.create({
      data: {
        studentId,
        semester: input.semester,
        subjectName: existingGrade?.subjectName ?? cleanSubject,
        currentScore: existingGrade?.score ?? 0,
        requestedScore: input.requestedScore,
        reason: cleanReason,
        status: "PENDING",
      },
      include: {
        student: { select: { name: true, nisn: true, major: true } },
      },
    });

    return {
      correction: {
        id: created.id,
        studentId: created.studentId,
        studentName: created.student.name,
        studentNisn: created.student.nisn,
        studentMajor: created.student.major,
        semester: created.semester,
        subjectName: created.subjectName,
        currentScore: created.currentScore,
        requestedScore: created.requestedScore,
        reason: created.reason,
        status: created.status as CorrectionStatus,
        reviewNote: created.reviewNote,
        reviewedBy: created.reviewedBy,
        reviewedAt: created.reviewedAt ? created.reviewedAt.toISOString() : null,
        createdAt: created.createdAt.toISOString(),
        updatedAt: created.updatedAt.toISOString(),
      },
      storageMode: "postgres",
    };
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      const store = getMemoryStore();
      const student = store.students.find((s) => s.id === studentId);
      if (!student) {
        throw new ApiError("Data siswa tidak ditemukan.", 404);
      }

      const existingGrade = student.subjectGrades.find(
        (g) =>
          g.semester === input.semester &&
          g.subjectName.toLowerCase() === cleanSubject.toLowerCase()
      );
      const nowIso = new Date().toISOString();
      const item: MemoryCorrectionRequest = {
        id: createId("mem_corr"),
        studentId,
        semester: input.semester,
        subjectName: existingGrade?.subjectName ?? cleanSubject,
        currentScore: existingGrade?.score ?? 0,
        requestedScore: input.requestedScore,
        reason: cleanReason,
        status: "PENDING",
        reviewNote: null,
        reviewedBy: null,
        reviewedAt: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      store.correctionRequests.unshift(item);

      return {
        correction: mapMemoryCorrectionDto(store, item),
        storageMode: "memory",
      };
    }
    handlePrismaKnownError(error);
  }
}

export async function reviewCorrectionRequest(
  correctionId: string,
  status: Extract<CorrectionStatus, "APPROVED" | "REJECTED">,
  reviewNote: string | undefined,
  reviewedBy: string
): Promise<{
  correction: GradeCorrectionRequestDto;
  dashboard: DashboardPayload;
}> {
  const cleanNote = reviewNote?.trim() || null;

  try {
    const existing = await prisma.gradeCorrectionRequest.findUnique({
      where: { id: correctionId },
      include: {
        student: { select: { id: true, schoolId: true, name: true, nisn: true, major: true } },
      },
    });
    if (!existing) {
      throw new ApiError("Pengajuan pembetulan nilai tidak ditemukan.", 404);
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (status === "APPROVED") {
        await tx.subjectGrade.upsert({
          where: {
            studentId_semester_subjectName: {
              studentId: existing.studentId,
              semester: existing.semester,
              subjectName: existing.subjectName,
            },
          },
          update: { score: existing.requestedScore },
          create: {
            studentId: existing.studentId,
            semester: existing.semester,
            subjectName: existing.subjectName,
            score: existing.requestedScore,
          },
        });
      }

      return tx.gradeCorrectionRequest.update({
        where: { id: correctionId },
        data: {
          status,
          reviewNote: cleanNote,
          reviewedBy,
          reviewedAt: new Date(),
        },
        include: {
          student: { select: { name: true, nisn: true, major: true } },
        },
      });
    });

    const dashboard = await recalculateAndSyncSchool(existing.student.schoolId);

    return {
      correction: {
        id: updated.id,
        studentId: updated.studentId,
        studentName: updated.student.name,
        studentNisn: updated.student.nisn,
        studentMajor: updated.student.major,
        semester: updated.semester,
        subjectName: updated.subjectName,
        currentScore: updated.currentScore,
        requestedScore: updated.requestedScore,
        reason: updated.reason,
        status: updated.status as CorrectionStatus,
        reviewNote: updated.reviewNote,
        reviewedBy: updated.reviewedBy,
        reviewedAt: updated.reviewedAt ? updated.reviewedAt.toISOString() : null,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
      dashboard,
    };
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      const store = getMemoryStore();
      const item = store.correctionRequests.find((c) => c.id === correctionId);
      if (!item) {
        throw new ApiError("Pengajuan pembetulan nilai tidak ditemukan.", 404);
      }

      const nowIso = new Date().toISOString();
      item.status = status;
      item.reviewNote = cleanNote;
      item.reviewedBy = reviewedBy;
      item.reviewedAt = nowIso;
      item.updatedAt = nowIso;

      if (status === "APPROVED") {
        const student = store.students.find((s) => s.id === item.studentId);
        if (student) {
          const gradeIdx = student.subjectGrades.findIndex(
            (g) =>
              g.semester === item.semester &&
              g.subjectName.toLowerCase() === item.subjectName.toLowerCase()
          );
          if (gradeIdx !== -1) {
            student.subjectGrades[gradeIdx] = {
              ...student.subjectGrades[gradeIdx],
              score: item.requestedScore,
            };
          } else {
            student.subjectGrades.push({
              id: createId("mem_grade"),
              semester: item.semester,
              subjectName: item.subjectName,
              score: item.requestedScore,
            });
          }
        }
      }

      return {
        correction: mapMemoryCorrectionDto(store, item),
        dashboard: buildMemoryDashboard(),
      };
    }
    handlePrismaKnownError(error);
  }
}

export async function listUsers(): Promise<{
  users: UserDto[];
  storageMode: StorageMode;
}> {
  try {
    await ensureDefaultDataInDb();
    const rows = await prisma.user.findMany({
      include: {
        student: { select: { name: true, nisn: true } },
      },
      orderBy: [{ role: "asc" }, { username: "asc" }],
    });

    return {
      users: rows.map((u) => ({
        id: u.id,
        username: u.username,
        name: u.name,
        role: u.role as UserRole,
        isActive: u.isActive,
        studentId: u.studentId,
        studentName: u.student?.name ?? null,
        studentNisn: u.student?.nisn ?? null,
        createdAt: u.createdAt.toISOString(),
        updatedAt: u.updatedAt.toISOString(),
      })),
      storageMode: "postgres",
    };
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      const store = getMemoryStore();
      const roleOrder: Record<UserRole, number> = {
        ADMIN: 0,
        PANITIA: 1,
        SISWA: 2,
      };
      const sorted = [...store.users].sort((a, b) => {
        if (roleOrder[a.role] !== roleOrder[b.role]) {
          return roleOrder[a.role] - roleOrder[b.role];
        }
        return a.username.localeCompare(b.username);
      });
      return {
        users: sorted.map((u) => mapMemoryUserDto(store, u)),
        storageMode: "memory",
      };
    }
    handlePrismaKnownError(error);
  }
}

export async function createUser(
  input: CreateUserInput
): Promise<{ user: UserDto; storageMode: StorageMode }> {
  const cleanUsername = input.username.trim();
  const cleanName = input.name.trim();
  const linkedStudentId = input.role === "SISWA" ? input.studentId ?? null : null;

  try {
    await ensureDefaultDataInDb();
    const created = await prisma.user.create({
      data: {
        username: cleanUsername,
        passwordHash: hashPassword(input.password),
        name: cleanName,
        role: input.role,
        isActive: input.isActive ?? true,
        studentId: linkedStudentId,
      },
      include: {
        student: { select: { name: true, nisn: true } },
      },
    });

    return {
      user: {
        id: created.id,
        username: created.username,
        name: created.name,
        role: created.role as UserRole,
        isActive: created.isActive,
        studentId: created.studentId,
        studentName: created.student?.name ?? null,
        studentNisn: created.student?.nisn ?? null,
        createdAt: created.createdAt.toISOString(),
        updatedAt: created.updatedAt.toISOString(),
      },
      storageMode: "postgres",
    };
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      const store = getMemoryStore();
      if (store.users.some((u) => u.username === cleanUsername)) {
        throw new ApiError("Username sudah digunakan.", 409);
      }
      if (
        linkedStudentId &&
        store.users.some((u) => u.studentId === linkedStudentId)
      ) {
        throw new ApiError(
          "Siswa tersebut sudah terhubung ke akun pengguna lain.",
          409
        );
      }
      const nowIso = new Date().toISOString();
      const newUser: MemoryUser = {
        id: createId("mem_user"),
        username: cleanUsername,
        passwordHash: hashPassword(input.password),
        name: cleanName,
        role: input.role,
        isActive: input.isActive ?? true,
        studentId: linkedStudentId,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      store.users.push(newUser);
      return {
        user: mapMemoryUserDto(store, newUser),
        storageMode: "memory",
      };
    }
    handlePrismaKnownError(error);
  }
}

export async function updateUser(
  userId: string,
  input: UpdateUserInput
): Promise<{ user: UserDto; storageMode: StorageMode }> {
  try {
    const existing = await prisma.user.findUnique({ where: { id: userId } });
    if (!existing) {
      throw new ApiError("Akun pengguna tidak ditemukan.", 404);
    }

    const nextRole = (input.role ?? existing.role) as UserRole;
    const nextStudentId =
      nextRole === "SISWA"
        ? input.studentId !== undefined
          ? input.studentId
          : existing.studentId
        : null;

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(input.username !== undefined
          ? { username: input.username.trim() }
          : {}),
        ...(input.password ? { passwordHash: hashPassword(input.password) } : {}),
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(input.role !== undefined ? { role: input.role } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        studentId: nextStudentId,
      },
      include: {
        student: { select: { name: true, nisn: true } },
      },
    });

    return {
      user: {
        id: updated.id,
        username: updated.username,
        name: updated.name,
        role: updated.role as UserRole,
        isActive: updated.isActive,
        studentId: updated.studentId,
        studentName: updated.student?.name ?? null,
        studentNisn: updated.student?.nisn ?? null,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
      storageMode: "postgres",
    };
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      const store = getMemoryStore();
      const user = store.users.find((u) => u.id === userId);
      if (!user) {
        throw new ApiError("Akun pengguna tidak ditemukan.", 404);
      }
      if (input.username !== undefined) {
        const trimmed = input.username.trim();
        if (store.users.some((u) => u.id !== userId && u.username === trimmed)) {
          throw new ApiError("Username sudah digunakan akun lain.", 409);
        }
        user.username = trimmed;
      }
      if (input.password) {
        user.passwordHash = hashPassword(input.password);
      }
      if (input.name !== undefined) user.name = input.name.trim();
      if (input.role !== undefined) user.role = input.role;
      if (input.isActive !== undefined) user.isActive = input.isActive;

      const nextStudentId =
        user.role === "SISWA"
          ? input.studentId !== undefined
            ? input.studentId
            : user.studentId
          : null;

      if (
        nextStudentId &&
        store.users.some((u) => u.id !== userId && u.studentId === nextStudentId)
      ) {
        throw new ApiError(
          "Siswa tersebut sudah terhubung ke akun pengguna lain.",
          409
        );
      }
      user.studentId = nextStudentId;
      user.updatedAt = new Date().toISOString();

      return {
        user: mapMemoryUserDto(store, user),
        storageMode: "memory",
      };
    }
    handlePrismaKnownError(error);
  }
}

export async function deleteUser(
  userId: string,
  currentUserId: string
): Promise<{ deletedId: string; storageMode: StorageMode }> {
  if (userId === currentUserId) {
    throw new ApiError(
      "Anda tidak dapat menghapus akun yang sedang aktif digunakan.",
      400
    );
  }

  try {
    const existing = await prisma.user.findUnique({ where: { id: userId } });
    if (!existing) {
      throw new ApiError("Akun pengguna tidak ditemukan.", 404);
    }

    await prisma.user.delete({ where: { id: userId } });
    return { deletedId: userId, storageMode: "postgres" };
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      const store = getMemoryStore();
      const idx = store.users.findIndex((u) => u.id === userId);
      if (idx === -1) {
        throw new ApiError("Akun pengguna tidak ditemukan.", 404);
      }
      store.users.splice(idx, 1);
      return { deletedId: userId, storageMode: "memory" };
    }
    handlePrismaKnownError(error);
  }
}

export async function updateStudentUniversityChoices(
  studentId: string,
  input: UpdateUniversityChoicesInput
): Promise<DashboardPayload> {
  const resolveChoice = (
    slotLabel: "Pilihan 1" | "Pilihan 2",
    rawId: string | null | undefined,
    rawName: string | null | undefined,
    rawProgram: string | null | undefined
  ): { id: string | null; name: string | null; program: string | null } => {
    const trimmedId = rawId?.trim() || null;
    const trimmedName = rawName?.trim() || null;
    const trimmedProgram = rawProgram?.trim() || null;

    let id: string | null = null;
    let name: string | null = null;

    if (trimmedId) {
      const found = findUniversityById(trimmedId);
      if (!found) {
        throw new ApiError(
          `Perguruan Tinggi ${slotLabel} tidak ditemukan dalam dataset PTN.`,
          400
        );
      }
      id = found.id;
      name = found.name;
    } else if (trimmedName) {
      // Manual PTN name entry when university is not in the dataset
      id = null;
      name = trimmedName;
    }

    if (name && !trimmedProgram) {
      throw new ApiError(
        `Nama jurusan/program studi ${slotLabel} wajib diisi.`,
        400
      );
    }

    if (trimmedProgram && !name) {
      throw new ApiError(
        `Nama Perguruan Tinggi ${slotLabel} wajib diisi jika memilih jurusan.`,
        400
      );
    }

    return {
      id,
      name,
      program: trimmedProgram,
    };
  };

  const c1 = resolveChoice(
    "Pilihan 1",
    input.choice1Id,
    input.choice1Name,
    input.choice1Program
  );
  const c2 = resolveChoice(
    "Pilihan 2",
    input.choice2Id,
    input.choice2Name,
    input.choice2Program
  );

  // Two different programs at the same PTN are allowed (official SNBP rule),
  // but identical PTN + identical program is rejected.
  if (
    c1.name &&
    c1.program &&
    c2.name &&
    c2.program &&
    c1.name.toLowerCase() === c2.name.toLowerCase() &&
    c1.program.toLowerCase() === c2.program.toLowerCase()
  ) {
    throw new ApiError(
      "Pilihan 1 dan Pilihan 2 tidak boleh memiliki PTN dan jurusan yang sama persis.",
      400
    );
  }

  const choice1Id = c1.id;
  const choice1Name = c1.name;
  const choice1Program = c1.program;
  const choice2Id = c2.id;
  const choice2Name = c2.name;
  const choice2Program = c2.program;

  try {
    const existing = await prisma.student.findUnique({
      where: { id: studentId },
    });
    if (!existing) {
      throw new ApiError("Siswa tidak ditemukan.", 404);
    }

    await prisma.student.update({
      where: { id: studentId },
      data: {
        universityChoice1Id: choice1Id,
        universityChoice1Name: choice1Name,
        universityChoice1Program: choice1Program,
        universityChoice2Id: choice2Id,
        universityChoice2Name: choice2Name,
        universityChoice2Program: choice2Program,
      },
    });

    return await recalculateAndSyncSchool(existing.schoolId);
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      const store = getMemoryStore();
      const student = store.students.find((s) => s.id === studentId);
      if (!student) {
        throw new ApiError("Siswa tidak ditemukan.", 404);
      }
      student.universityChoice1Id = choice1Id;
      student.universityChoice1Name = choice1Name;
      student.universityChoice1Program = choice1Program;
      student.universityChoice2Id = choice2Id;
      student.universityChoice2Name = choice2Name;
      student.universityChoice2Program = choice2Program;
      return buildMemoryDashboard();
    }
    handlePrismaKnownError(error);
  }
}
