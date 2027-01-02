import type { ValidatedSystemBackup } from "./backup-schema";
import { Prisma } from "@prisma/client";
import { decryptVaultSecret, encryptVaultSecret } from "./vault-crypto";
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
  type MajorQuotaBreakdown,
  type QuotaMode,
  type RankedStudent,
  type SchoolQuotaResult,
  type StudentRecord,
  type SubjectGradeInput,
} from "./eligibility";
import type { ParsedCsvStudent } from "./csv";
import {
  DEFAULT_CLASS_TO_PEMINATAN,
  MAPEL_CODE_MAP,
  resolvePeminatanFromClass,
  type ParsedLedgerStudent,
  type ParsedStudentExcelRow,
} from "./excel";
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
  quotaMode: QuotaMode;
  activeSemesters: 4 | 5;
  showEligibilityToStudents: boolean;
  subjectMapping: Record<string, string>;
  classPeminatanMapping: Record<string, string>;
}

export interface DashboardStudentDto extends RankedStudent {
  nis: string | null;
  parentName: string | null;
  className: string | null;
  sem1Avg: number;
  sem2Avg: number;
  sem3Avg: number;
  sem4Avg: number;
  sem5Avg: number;
  overallAvg: number;
  decisionReason: string | null;
  decisionUpdatedAt: string | null;
  decisionUpdatedBy: string | null;
  manualEligibleOverride?: boolean;
  manualOverrideReason?: string | null;
  manualOverrideBy?: string | null;
  gradesFinalized: boolean;
  gradesFinalizedAt: string | null;
  gradesFinalizedBy: string | null;
  universityChoice1Id: string | null;
  universityChoice1Name: string | null;
  universityChoice1Program: string | null;
  universityChoice2Id: string | null;
  universityChoice2Name: string | null;
  universityChoice2Program: string | null;
  hasSnpmbAccount: boolean;
  snpmbEmail: string | null;
  snpmbUsername: string | null;
  snpmbAccountStatus: string | null;
  snpmbAccountUpdatedAt: string | null;
  subjectGrades: SubjectGradeInput[];
  achievements: AchievementInput[];
}

export interface DashboardPayload {
  school: SchoolConfigDto;
  quota: SchoolQuotaResult;
  cutoffScore: number | null;
  summary: EligibilitySummary;
  majorBreakdown: MajorQuotaBreakdown[];
  students: DashboardStudentDto[];
  pendingCorrectionsCount: number;
  pendingDeclineRequestsCount: number;
  storageMode: StorageMode;
}

export interface EligibilityDeclineRequestDto {
  id: string;
  studentId: string;
  studentName: string;
  studentNisn: string;
  studentClassName: string | null;
  studentMajor: string;
  reason: string;
  status: CorrectionStatus;
  reviewNote: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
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
  hasEvidence: boolean;
  evidenceFileName: string | null;
  evidenceMimeType: string | null;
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
  declineRequests: EligibilityDeclineRequestDto[];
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
  quotaMode?: QuotaMode;
  activeSemesters?: 4 | 5;
  showEligibilityToStudents?: boolean;
  subjectMapping?: Record<string, string>;
  classPeminatanMapping?: Record<string, string>;
  applyClassMappingToExisting?: boolean;
}

function normalizeMappingJson(
  raw: unknown,
  fallback: Readonly<Record<string, string>>
): Record<string, string> {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const cleaned: Record<string, string> = {};
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      const key = k.trim();
      const val = typeof v === "string" ? v.trim() : "";
      if (key && val) {
        cleaned[key] = val;
      }
    }
    if (Object.keys(cleaned).length > 0) {
      return cleaned;
    }
  }
  return { ...fallback };
}

export interface CreateStudentInput {
  nisn: string;
  nis?: string | null;
  name: string;
  parentName?: string | null;
  className?: string | null;
  major: string;
  hasValidNisn: boolean;
  hasTkaScore: boolean;
  subjectGrades?: SubjectGradeInput[];
  achievements?: AchievementInput[];
}

export interface UpdateStudentInput {
  nisn?: string;
  nis?: string | null;
  name?: string;
  parentName?: string | null;
  className?: string | null;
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
  evidenceFileName?: string | null;
  evidenceMimeType?: string | null;
  evidenceData?: string | null;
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
  nis: string | null;
  name: string;
  parentName: string | null;
  className: string | null;
  major: string;
  hasValidNisn: boolean;
  hasTkaScore: boolean;
  eligibilityDecision: EligibilityDecision;
  decisionReason: string | null;
  decisionUpdatedAt: string | null;
  decisionUpdatedBy: string | null;
  manualEligibleOverride?: boolean;
  manualOverrideReason?: string | null;
  manualOverrideBy?: string | null;
  gradesFinalized?: boolean;
  gradesFinalizedAt?: string | null;
  gradesFinalizedBy?: string | null;
  universityChoice1Id: string | null;
  universityChoice1Name: string | null;
  universityChoice1Program: string | null;
  universityChoice2Id: string | null;
  universityChoice2Name: string | null;
  universityChoice2Program: string | null;
  snpmbEmail?: string | null;
  snpmbUsername?: string | null;
  snpmbPasswordEnc?: string | null;
  snpmbAccountStatus?: string | null;
  snpmbAccountNote?: string | null;
  snpmbAccountUpdatedAt?: string | null;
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
  evidenceFileName?: string | null;
  evidenceMimeType?: string | null;
  evidenceData?: string | null;
  status: CorrectionStatus;
  reviewNote: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface MemoryDeclineRequest {
  id: string;
  studentId: string;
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
  declineRequests: MemoryDeclineRequest[];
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
        nis: s.nis ?? null,
        name: s.name,
        parentName: s.parentName ?? null,
        className: s.className ?? null,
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
        showEligibilityToStudents: Boolean(
          DEFAULT_SCHOOL_SEED.showEligibilityToStudents
        ),
        subjectMapping: { ...MAPEL_CODE_MAP },
        classPeminatanMapping: { ...DEFAULT_CLASS_TO_PEMINATAN },
      },
      students,
      users: [...staffUsers, ...studentUsers],
      correctionRequests,
      declineRequests: [],
    };
  }
  return globalForMemory.snpmbMemoryStoreV2;
}

function buildMemoryDashboard(): DashboardPayload {
  const store = getMemoryStore();
  const activeSemesters: 4 | 5 = store.school.activeSemesters === 4 ? 4 : 5;
  const quotaMode: QuotaMode =
    store.school.quotaMode === "SCHOOL_WIDE" ? "SCHOOL_WIDE" : "PER_MAJOR";

  const records: StudentRecord[] = store.students.map((s) => {
    const agg = aggregateSubjectGrades(s.subjectGrades, activeSemesters);
    const achPts = calculateTopAchievementPoints(s.achievements);
    return {
      id: s.id,
      nisn: s.nisn,
      nis: s.nis,
      name: s.name,
      parentName: s.parentName,
      className: s.className,
      major: s.major,
      hasValidNisn: s.hasValidNisn,
      hasTkaScore: s.hasTkaScore,
      semesters: agg.semesters,
      achievementPoints: achPts,
      eligibilityDecision: s.eligibilityDecision,
      manualEligibleOverride: Boolean(s.manualEligibleOverride),
    };
  });

  const evaluation = evaluateEligibility(
    records,
    {
      accreditation: store.school.accreditation,
      usesERapor: store.school.usesERapor,
      totalStudents: store.school.totalGrade12,
      quotaMode,
      activeSemesters,
    },
    store.school.useAchievementTieBreaker
  );

  const rawById = new Map(store.students.map((s) => [s.id, s]));

  const students: DashboardStudentDto[] = evaluation.ranked.map((ranked) => {
    const raw = rawById.get(ranked.id);
    return {
      ...ranked,
      nis: raw?.nis ?? null,
      parentName: raw?.parentName ?? null,
      className: raw?.className ?? null,
      sem1Avg: ranked.semesters[0],
      sem2Avg: ranked.semesters[1],
      sem3Avg: ranked.semesters[2],
      sem4Avg: ranked.semesters[3],
      sem5Avg: ranked.semesters[4],
      overallAvg: ranked.averageScore,
      decisionReason: raw?.decisionReason ?? null,
      decisionUpdatedAt: raw?.decisionUpdatedAt ?? null,
      decisionUpdatedBy: raw?.decisionUpdatedBy ?? null,
      manualEligibleOverride: Boolean(raw?.manualEligibleOverride),
      manualOverrideReason: raw?.manualOverrideReason ?? null,
      manualOverrideBy: raw?.manualOverrideBy ?? null,
      gradesFinalized: Boolean(raw?.gradesFinalized),
      gradesFinalizedAt: raw?.gradesFinalizedAt ?? null,
      gradesFinalizedBy: raw?.gradesFinalizedBy ?? null,
      universityChoice1Id: raw?.universityChoice1Id ?? null,
      universityChoice1Name: raw?.universityChoice1Name ?? null,
      universityChoice1Program: raw?.universityChoice1Program ?? null,
      universityChoice2Id: raw?.universityChoice2Id ?? null,
      universityChoice2Name: raw?.universityChoice2Name ?? null,
      universityChoice2Program: raw?.universityChoice2Program ?? null,
      hasSnpmbAccount: Boolean(raw?.snpmbEmail || raw?.snpmbPasswordEnc),
      snpmbEmail: raw?.snpmbEmail ?? null,
      snpmbUsername: raw?.snpmbUsername ?? null,
      snpmbAccountStatus: raw?.snpmbAccountStatus ?? null,
      snpmbAccountUpdatedAt: raw?.snpmbAccountUpdatedAt ?? null,
      subjectGrades: raw ? raw.subjectGrades : [],
      achievements: raw ? raw.achievements : [],
    };
  });

  const pendingCorrectionsCount = store.correctionRequests.filter(
    (c) => c.status === "PENDING"
  ).length;
  const pendingDeclineRequestsCount = store.declineRequests.filter(
    (d) => d.status === "PENDING"
  ).length;

  return {
    school: store.school,
    quota: evaluation.quota,
    cutoffScore: evaluation.cutoffScore,
    summary: evaluation.summary,
    majorBreakdown: evaluation.majorBreakdown,
    students,
    pendingCorrectionsCount,
    pendingDeclineRequestsCount,
    storageMode: "memory",
  };
}

function mapMemoryCorrectionDto(
  store: MemoryStore,
  c: MemoryCorrectionRequest
): GradeCorrectionRequestDto {
  const student = store.students.find((s) => s.id === c.studentId);
  return {
    id: c.id,
    studentId: c.studentId,
    studentName: student?.name ?? "Siswa",
    studentNisn: student?.nisn ?? "-",
    studentMajor: student?.major ?? "-",
    semester: c.semester,
    subjectName: c.subjectName,
    currentScore: c.currentScore,
    requestedScore: c.requestedScore,
    reason: c.reason,
    hasEvidence: Boolean(c.evidenceData),
    evidenceFileName: c.evidenceFileName ?? null,
    evidenceMimeType: c.evidenceMimeType ?? null,
    status: c.status,
    reviewNote: c.reviewNote,
    reviewedBy: c.reviewedBy,
    reviewedAt: c.reviewedAt,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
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

  const [dbStudents, pendingCorrectionsCount, pendingDeclineRequestsCount] =
    await Promise.all([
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
      prisma.eligibilityDeclineRequest.count({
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

  const activeSemesters: 4 | 5 = school.activeSemesters === 4 ? 4 : 5;
  const quotaMode: QuotaMode =
    school.quotaMode === "SCHOOL_WIDE" ? "SCHOOL_WIDE" : "PER_MAJOR";

  const records: StudentRecord[] = dbStudents.map((s) => {
    const agg = aggregateSubjectGrades(s.subjectGrades, activeSemesters);
    const achPts = calculateTopAchievementPoints(s.achievements);
    computedById.set(s.id, {
      semesters: agg.semesters,
      overallAvg: agg.overallAvg,
      achievementPts: achPts,
    });

    return {
      id: s.id,
      nisn: s.nisn,
      nis: s.nis,
      name: s.name,
      parentName: s.parentName,
      className: s.className,
      major: s.major,
      hasValidNisn: s.hasValidNisn,
      hasTkaScore: s.hasTkaScore,
      semesters: agg.semesters,
      achievementPoints: achPts,
      eligibilityDecision: s.eligibilityDecision as EligibilityDecision,
      manualEligibleOverride: Boolean(s.manualEligibleOverride),
    };
  });

  const evaluation = evaluateEligibility(
    records,
    {
      accreditation: school.accreditation as Accreditation,
      usesERapor: school.usesERapor,
      totalStudents: school.totalGrade12,
      quotaMode,
      activeSemesters,
    },
    school.useAchievementTieBreaker
  );

  // Batch student updates in chunks of 50 for fast 350+ student recalculation
  const CHUNK_SIZE = 50;
  for (let i = 0; i < evaluation.ranked.length; i += CHUNK_SIZE) {
    const chunk = evaluation.ranked.slice(i, i + CHUNK_SIZE);
    await prisma.$transaction(
      chunk.map((ranked) => {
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
            groupRank: ranked.groupRank,
            status: ranked.status as EligibilityStatus,
          },
        });
      })
    );
  }

  const rawById = new Map(dbStudents.map((s) => [s.id, s]));

  const students: DashboardStudentDto[] = evaluation.ranked.map((ranked) => {
    const raw = rawById.get(ranked.id);
    return {
      ...ranked,
      nis: raw?.nis ?? null,
      parentName: raw?.parentName ?? null,
      className: raw?.className ?? null,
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
      manualEligibleOverride: Boolean(raw?.manualEligibleOverride),
      manualOverrideReason: raw?.manualOverrideReason ?? null,
      manualOverrideBy: raw?.manualOverrideBy ?? null,
      gradesFinalized: Boolean(raw?.gradesFinalized),
      gradesFinalizedAt:
        raw?.gradesFinalizedAt instanceof Date
          ? raw.gradesFinalizedAt.toISOString()
          : (raw?.gradesFinalizedAt ?? null),
      gradesFinalizedBy: raw?.gradesFinalizedBy ?? null,
      universityChoice1Id: raw?.universityChoice1Id ?? null,
      universityChoice1Name: raw?.universityChoice1Name ?? null,
      universityChoice1Program: raw?.universityChoice1Program ?? null,
      universityChoice2Id: raw?.universityChoice2Id ?? null,
      universityChoice2Name: raw?.universityChoice2Name ?? null,
      universityChoice2Program: raw?.universityChoice2Program ?? null,
      hasSnpmbAccount: Boolean(raw?.snpmbEmail || raw?.snpmbPasswordEnc),
      snpmbEmail: raw?.snpmbEmail ?? null,
      snpmbUsername: raw?.snpmbUsername ?? null,
      snpmbAccountStatus: raw?.snpmbAccountStatus ?? null,
      snpmbAccountUpdatedAt: raw?.snpmbAccountUpdatedAt
        ? raw.snpmbAccountUpdatedAt.toISOString()
        : null,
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
      quotaMode,
      activeSemesters,
      showEligibilityToStudents: Boolean(school.showEligibilityToStudents),
      subjectMapping: normalizeMappingJson(
        school.subjectMapping,
        MAPEL_CODE_MAP
      ),
      classPeminatanMapping: normalizeMappingJson(
        school.classPeminatanMapping,
        DEFAULT_CLASS_TO_PEMINATAN
      ),
    },
    quota: evaluation.quota,
    cutoffScore: evaluation.cutoffScore,
    summary: evaluation.summary,
    majorBreakdown: evaluation.majorBreakdown,
    students,
    pendingCorrectionsCount,
    pendingDeclineRequestsCount,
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

  const [{ corrections }, { requests: declineRequests }] = await Promise.all([
    listCorrectionRequests(studentId),
    listDeclineRequests(studentId),
  ]);

  return {
    school: dashboard.school,
    quota: dashboard.quota,
    cutoffScore: dashboard.cutoffScore,
    student,
    correctionRequests: corrections,
    declineRequests,
    storageMode: dashboard.storageMode,
  };
}

export async function getSchoolMappings(): Promise<{
  subjectMapping: Record<string, string>;
  classPeminatanMapping: Record<string, string>;
}> {
  try {
    const school = await ensureDefaultDataInDb();
    return {
      subjectMapping: normalizeMappingJson(
        school.subjectMapping,
        MAPEL_CODE_MAP
      ),
      classPeminatanMapping: normalizeMappingJson(
        school.classPeminatanMapping,
        DEFAULT_CLASS_TO_PEMINATAN
      ),
    };
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      const store = getMemoryStore();
      return {
        subjectMapping: normalizeMappingJson(
          store.school.subjectMapping,
          MAPEL_CODE_MAP
        ),
        classPeminatanMapping: normalizeMappingJson(
          store.school.classPeminatanMapping,
          DEFAULT_CLASS_TO_PEMINATAN
        ),
      };
    }
    return {
      subjectMapping: { ...MAPEL_CODE_MAP },
      classPeminatanMapping: { ...DEFAULT_CLASS_TO_PEMINATAN },
    };
  }
}

export async function updateSchoolConfig(
  input: UpdateSchoolInput
): Promise<DashboardPayload> {
  const cleanedSubjectMapping =
    input.subjectMapping !== undefined
      ? normalizeMappingJson(input.subjectMapping, MAPEL_CODE_MAP)
      : undefined;
  const cleanedClassMapping =
    input.classPeminatanMapping !== undefined
      ? normalizeMappingJson(
          input.classPeminatanMapping,
          DEFAULT_CLASS_TO_PEMINATAN
        )
      : undefined;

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
        ...(input.quotaMode !== undefined ? { quotaMode: input.quotaMode } : {}),
        ...(input.activeSemesters !== undefined
          ? { activeSemesters: input.activeSemesters }
          : {}),
        ...(input.showEligibilityToStudents !== undefined
          ? { showEligibilityToStudents: input.showEligibilityToStudents }
          : {}),
        ...(cleanedSubjectMapping !== undefined
          ? { subjectMapping: cleanedSubjectMapping as Prisma.InputJsonValue }
          : {}),
        ...(cleanedClassMapping !== undefined
          ? {
              classPeminatanMapping:
                cleanedClassMapping as Prisma.InputJsonValue,
            }
          : {}),
      },
    });

    if (input.applyClassMappingToExisting && cleanedClassMapping) {
      const existingStudents = await prisma.student.findMany({
        where: { schoolId: school.id, className: { not: null } },
        select: { id: true, className: true, major: true },
      });
      for (const st of existingStudents) {
        if (!st.className) continue;
        const resolved = resolvePeminatanFromClass(
          st.className,
          cleanedClassMapping
        );
        if (resolved !== st.major) {
          await prisma.student.update({
            where: { id: st.id },
            data: { major: resolved },
          });
        }
      }
    }

    return await recalculateAndSyncSchool(school.id);
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      const store = getMemoryStore();
      store.school = {
        ...store.school,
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
        ...(input.quotaMode !== undefined ? { quotaMode: input.quotaMode } : {}),
        ...(input.activeSemesters !== undefined
          ? { activeSemesters: input.activeSemesters }
          : {}),
        ...(input.showEligibilityToStudents !== undefined
          ? { showEligibilityToStudents: input.showEligibilityToStudents }
          : {}),
        ...(cleanedSubjectMapping !== undefined
          ? { subjectMapping: cleanedSubjectMapping }
          : {}),
        ...(cleanedClassMapping !== undefined
          ? { classPeminatanMapping: cleanedClassMapping }
          : {}),
      };
      if (input.applyClassMappingToExisting && cleanedClassMapping) {
        for (const st of store.students) {
          if (st.className) {
            st.major = resolvePeminatanFromClass(
              st.className,
              cleanedClassMapping
            );
          }
        }
      }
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
        nis: input.nis?.trim() || null,
        name: cleanName,
        parentName: input.parentName?.trim() || null,
        className: input.className?.trim() || null,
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
        nis: input.nis?.trim() || null,
        name: cleanName,
        parentName: input.parentName?.trim() || null,
        className: input.className?.trim() || null,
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
    if (existing.gradesFinalized) {
      throw new ApiError(
        "Nilai rapor siswa sudah difinalisasi dan dikunci. Buka kunci nilai terlebih dahulu sebelum mengubah nilai.",
        400
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.student.update({
        where: { id: studentId },
        data: {
          ...(input.nisn !== undefined ? { nisn: input.nisn.trim() } : {}),
          ...(input.nis !== undefined ? { nis: input.nis?.trim() || null } : {}),
          ...(input.name !== undefined ? { name: input.name.trim() } : {}),
          ...(input.parentName !== undefined
            ? { parentName: input.parentName?.trim() || null }
            : {}),
          ...(input.className !== undefined
            ? { className: input.className?.trim() || null }
            : {}),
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
      if (input.nis !== undefined) student.nis = input.nis?.trim() || null;
      if (input.parentName !== undefined) {
        student.parentName = input.parentName?.trim() || null;
      }
      if (input.className !== undefined) {
        student.className = input.className?.trim() || null;
      }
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
    if (existing.gradesFinalized) {
      throw new ApiError(
        "Nilai rapor siswa sudah difinalisasi dan dikunci. Buka kunci nilai terlebih dahulu sebelum mengubah nilai.",
        400
      );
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
    if (existing.gradesFinalized) {
      throw new ApiError(
        "Nilai rapor siswa sudah difinalisasi dan dikunci. Buka kunci nilai terlebih dahulu sebelum mengubah nilai.",
        400
      );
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
    if (existing.gradesFinalized) {
      throw new ApiError(
        "Nilai rapor siswa sudah difinalisasi dan dikunci. Buka kunci nilai terlebih dahulu sebelum mengubah nilai.",
        400
      );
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
            nis: null,
            name: item.name,
            parentName: null,
            className: null,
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
        hasEvidence: Boolean(r.evidenceData),
        evidenceFileName: r.evidenceFileName ?? null,
        evidenceMimeType: r.evidenceMimeType ?? null,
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
    if (student.gradesFinalized) {
      throw new ApiError(
        "Nilai rapor Anda sudah difinalisasi dan dikunci. Hubungi Admin/Panitia SNBP apabila perlu membuka kunci nilai.",
        400
      );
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
        evidenceFileName: input.evidenceFileName ?? null,
        evidenceMimeType: input.evidenceMimeType ?? null,
        evidenceData: input.evidenceData ?? null,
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
        hasEvidence: Boolean(created.evidenceData),
        evidenceFileName: created.evidenceFileName ?? null,
        evidenceMimeType: created.evidenceMimeType ?? null,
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
        evidenceFileName: input.evidenceFileName ?? null,
        evidenceMimeType: input.evidenceMimeType ?? null,
        evidenceData: input.evidenceData ?? null,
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
        hasEvidence: Boolean(updated.evidenceData),
        evidenceFileName: updated.evidenceFileName ?? null,
        evidenceMimeType: updated.evidenceMimeType ?? null,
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
    if (existing.gradesFinalized) {
      throw new ApiError(
        "Nilai rapor siswa sudah difinalisasi dan dikunci. Buka kunci nilai terlebih dahulu sebelum mengubah nilai.",
        400
      );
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

export async function importStudentsFromExcel(
  rows: ParsedStudentExcelRow[],
  options?: { replaceExisting?: boolean }
): Promise<{
  importedCount: number;
  updatedCount: number;
  dashboard: DashboardPayload;
}> {
  const replaceExisting = options?.replaceExisting ?? false;

  try {
    const school = await ensureDefaultDataInDb();
    const studentPasswordHash = hashPassword(DEFAULT_STUDENT_PASSWORD);

    if (replaceExisting) {
      await prisma.user.deleteMany({ where: { role: "SISWA" } });
      await prisma.student.deleteMany({ where: { schoolId: school.id } });
    }

    const existingStudents = await prisma.student.findMany({
      where: { schoolId: school.id },
      select: { id: true, nisn: true },
    });
    const existingByNisn = new Map(
      existingStudents.map((s) => [s.nisn, s.id])
    );

    const toCreate: ParsedStudentExcelRow[] = [];
    const toUpdate: { id: string; row: ParsedStudentExcelRow }[] = [];

    for (const row of rows) {
      const existingId = existingByNisn.get(row.nisn);
      if (existingId) {
        toUpdate.push({ id: existingId, row });
      } else {
        toCreate.push(row);
      }
    }

    // Bulk create new students in chunks of 500
    for (let i = 0; i < toCreate.length; i += 500) {
      const chunk = toCreate.slice(i, i + 500);
      await prisma.student.createMany({
        data: chunk.map((r) => ({
          nisn: r.nisn,
          nis: r.nis,
          name: r.name,
          parentName: r.parentName,
          className: r.className,
          major: r.major,
          hasValidNisn: r.hasValidNisn,
          hasTkaScore: true,
          schoolId: school.id,
        })),
        skipDuplicates: true,
      });
    }

    // Bulk update existing students in chunks of 50
    for (let i = 0; i < toUpdate.length; i += 50) {
      const chunk = toUpdate.slice(i, i + 50);
      await prisma.$transaction(
        chunk.map(({ id, row }) =>
          prisma.student.update({
            where: { id },
            data: {
              nis: row.nis,
              name: row.name,
              parentName: row.parentName,
              ...(row.className ? { className: row.className } : {}),
              major: row.major,
              hasValidNisn: row.hasValidNisn,
            },
          })
        )
      );
    }

    // Bulk create missing SISWA user accounts for newly created students
    if (toCreate.length > 0) {
      const createdStudents = await prisma.student.findMany({
        where: {
          schoolId: school.id,
          nisn: { in: toCreate.map((r) => r.nisn) },
        },
        select: { id: true, nisn: true, name: true },
      });

      for (let i = 0; i < createdStudents.length; i += 500) {
        const chunk = createdStudents.slice(i, i + 500);
        await prisma.user.createMany({
          data: chunk.map((s) => ({
            username: s.nisn,
            passwordHash: studentPasswordHash,
            name: s.name,
            role: "SISWA" as const,
            isActive: true,
            studentId: s.id,
          })),
          skipDuplicates: true,
        });
      }
    }

    const totalCount = await prisma.student.count({
      where: { schoolId: school.id },
    });
    if (replaceExisting || totalCount > school.totalGrade12) {
      await prisma.schoolConfig.update({
        where: { id: school.id },
        data: { totalGrade12: totalCount },
      });
    }

    const dashboard = await recalculateAndSyncSchool(school.id);
    return {
      importedCount: toCreate.length,
      updatedCount: toUpdate.length,
      dashboard,
    };
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      const store = getMemoryStore();
      const studentPasswordHash = hashPassword(DEFAULT_STUDENT_PASSWORD);
      const nowIso = new Date().toISOString();

      if (replaceExisting) {
        store.students = [];
        store.correctionRequests = [];
        store.users = store.users.filter((u) => u.role !== "SISWA");
      }

      let importedCount = 0;
      let updatedCount = 0;

      for (const row of rows) {
        const existing = store.students.find((s) => s.nisn === row.nisn);
        if (existing) {
          updatedCount += 1;
          existing.nis = row.nis ?? existing.nis;
          existing.name = row.name;
          existing.parentName = row.parentName ?? existing.parentName;
          if (row.className) existing.className = row.className;
          existing.major = row.major;
          existing.hasValidNisn = row.hasValidNisn;
        } else {
          importedCount += 1;
          const newId = createId("mem_student");
          store.students.push({
            id: newId,
            nisn: row.nisn,
            nis: row.nis,
            name: row.name,
            parentName: row.parentName,
            className: row.className,
            major: row.major,
            hasValidNisn: row.hasValidNisn,
            hasTkaScore: true,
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
          });
          if (!store.users.some((u) => u.username === row.nisn)) {
            store.users.push({
              id: createId("mem_user"),
              username: row.nisn,
              passwordHash: studentPasswordHash,
              name: row.name,
              role: "SISWA",
              isActive: true,
              studentId: newId,
              createdAt: nowIso,
              updatedAt: nowIso,
            });
          }
        }
      }

      if (replaceExisting || store.students.length > store.school.totalGrade12) {
        store.school.totalGrade12 = store.students.length;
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

export async function importLedgerFromExcel(
  parsedStudents: ParsedLedgerStudent[],
  options?: {
    replaceExisting?: boolean;
    activeSemesters?: 4 | 5;
    detectedClassMapping?: Record<string, string>;
  }
): Promise<{
  importedCount: number;
  updatedCount: number;
  gradesImportedCount: number;
  dashboard: DashboardPayload;
}> {
  const replaceExisting = options?.replaceExisting ?? false;

  try {
    const school = await ensureDefaultDataInDb();
    const studentPasswordHash = hashPassword(DEFAULT_STUDENT_PASSWORD);

    if (replaceExisting) {
      await prisma.user.deleteMany({ where: { role: "SISWA" } });
      await prisma.student.deleteMany({ where: { schoolId: school.id } });
    }

    const existingStudents = await prisma.student.findMany({
      where: { schoolId: school.id },
      select: { id: true, nisn: true },
    });
    const existingByNisn = new Map(
      existingStudents.map((s) => [s.nisn, s.id])
    );

    const toCreate: ParsedLedgerStudent[] = [];
    const toUpdate: { id: string; item: ParsedLedgerStudent }[] = [];

    for (const item of parsedStudents) {
      const existingId = existingByNisn.get(item.nisn);
      if (existingId) {
        toUpdate.push({ id: existingId, item });
      } else {
        toCreate.push(item);
      }
    }

    // 1. Bulk create missing students
    for (let i = 0; i < toCreate.length; i += 500) {
      const chunk = toCreate.slice(i, i + 500);
      await prisma.student.createMany({
        data: chunk.map((s) => ({
          nisn: s.nisn,
          nis: s.nis,
          name: s.name,
          className: s.className,
          major: s.major,
          hasValidNisn: s.hasValidNisn,
          hasTkaScore: true,
          schoolId: school.id,
        })),
        skipDuplicates: true,
      });
    }

    // 2. Bulk update metadata of existing students in chunks of 50
    for (let i = 0; i < toUpdate.length; i += 50) {
      const chunk = toUpdate.slice(i, i + 50);
      await prisma.$transaction(
        chunk.map(({ id, item }) =>
          prisma.student.update({
            where: { id },
            data: {
              name: item.name,
              ...(item.nis ? { nis: item.nis } : {}),
              ...(item.className
                ? { className: item.className, major: item.major }
                : {}),
              hasValidNisn: item.hasValidNisn,
            },
          })
        )
      );
    }

    // 3. Resolve all student IDs in a single query
    const allNisns = parsedStudents.map((s) => s.nisn);
    const resolvedStudents = await prisma.student.findMany({
      where: { schoolId: school.id, nisn: { in: allNisns } },
      select: { id: true, nisn: true, name: true },
    });
    const idByNisn = new Map(resolvedStudents.map((s) => [s.nisn, s.id]));

    // 4. Bulk create missing SISWA user accounts for newly created students
    if (toCreate.length > 0) {
      const newNisnSet = new Set(toCreate.map((s) => s.nisn));
      const newStudentsForUsers = resolvedStudents.filter((s) =>
        newNisnSet.has(s.nisn)
      );
      for (let i = 0; i < newStudentsForUsers.length; i += 500) {
        const chunk = newStudentsForUsers.slice(i, i + 500);
        await prisma.user.createMany({
          data: chunk.map((s) => ({
            username: s.nisn,
            passwordHash: studentPasswordHash,
            name: s.name,
            role: "SISWA" as const,
            isActive: true,
            studentId: s.id,
          })),
          skipDuplicates: true,
        });
      }
    }

    // 5. Flatten all grades & group by (semester, subjectName) for surgical merge/upsert
    const studentIdsBySemSubject = new Map<
      string,
      { semester: number; subjectName: string; studentIds: Set<string> }
    >();
    const allGradeRows: {
      studentId: string;
      semester: number;
      subjectName: string;
      score: number;
    }[] = [];

    for (const item of parsedStudents) {
      const studentId = idByNisn.get(item.nisn);
      if (!studentId) continue;
      for (const g of item.subjectGrades) {
        allGradeRows.push({
          studentId,
          semester: g.semester,
          subjectName: g.subjectName,
          score: g.score,
        });
        const key = `${g.semester}::${g.subjectName}`;
        let group = studentIdsBySemSubject.get(key);
        if (!group) {
          group = {
            semester: g.semester,
            subjectName: g.subjectName,
            studentIds: new Set<string>(),
          };
          studentIdsBySemSubject.set(key, group);
        }
        group.studentIds.add(studentId);
      }
    }

    // Surgical upsert: when not replacing all data, ONLY remove existing rows for the exact
    // (studentId, semester, subjectName) cells present in the uploaded file so other subjects stay untouched!
    if (!replaceExisting && studentIdsBySemSubject.size > 0) {
      for (const group of studentIdsBySemSubject.values()) {
        const ids = Array.from(group.studentIds);
        for (let i = 0; i < ids.length; i += 500) {
          const idChunk = ids.slice(i, i + 500);
          await prisma.subjectGrade.deleteMany({
            where: {
              studentId: { in: idChunk },
              semester: group.semester,
              subjectName: group.subjectName,
            },
          });
        }
      }
    }

    // Bulk insert all ~20,000 grades in chunks of 1,000
    for (let i = 0; i < allGradeRows.length; i += 1000) {
      const chunk = allGradeRows.slice(i, i + 1000);
      await prisma.subjectGrade.createMany({
        data: chunk,
        skipDuplicates: true,
      });
    }

    // 6. Update school totalGrade12, optional activeSemesters, and detected classPeminatanMapping
    const totalCount = await prisma.student.count({
      where: { schoolId: school.id },
    });
    const schoolUpdateData: {
      totalGrade12?: number;
      activeSemesters?: number;
      classPeminatanMapping?: Record<string, string>;
    } = {};
    if (replaceExisting || totalCount > school.totalGrade12) {
      schoolUpdateData.totalGrade12 = totalCount;
    }
    if (options?.activeSemesters === 4 || options?.activeSemesters === 5) {
      schoolUpdateData.activeSemesters = options.activeSemesters;
    }
    if (
      options?.detectedClassMapping &&
      Object.keys(options.detectedClassMapping).length > 0
    ) {
      schoolUpdateData.classPeminatanMapping = options.detectedClassMapping;
    }
    if (Object.keys(schoolUpdateData).length > 0) {
      await prisma.schoolConfig.update({
        where: { id: school.id },
        data: schoolUpdateData,
      });
    }

    const dashboard = await recalculateAndSyncSchool(school.id);
    return {
      importedCount: toCreate.length,
      updatedCount: toUpdate.length,
      gradesImportedCount: allGradeRows.length,
      dashboard,
    };
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      const store = getMemoryStore();
      const studentPasswordHash = hashPassword(DEFAULT_STUDENT_PASSWORD);
      const nowIso = new Date().toISOString();

      if (replaceExisting) {
        store.students = [];
        store.correctionRequests = [];
        store.users = store.users.filter((u) => u.role !== "SISWA");
      }

      let importedCount = 0;
      let updatedCount = 0;
      let gradesImportedCount = 0;

      for (const item of parsedStudents) {
        const existing = store.students.find((s) => s.nisn === item.nisn);
        if (!existing) {
          importedCount += 1;
          const newId = createId("mem_student");
          gradesImportedCount += item.subjectGrades.length;
          store.students.push({
            id: newId,
            nisn: item.nisn,
            nis: item.nis,
            name: item.name,
            parentName: null,
            className: item.className,
            major: item.major,
            hasValidNisn: item.hasValidNisn,
            hasTkaScore: true,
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
            achievements: [],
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
          if (item.nis) existing.nis = item.nis;
          if (item.className) {
            existing.className = item.className;
            existing.major = item.major;
          }
          existing.hasValidNisn = item.hasValidNisn;

          const importedKeys = new Set(
            item.subjectGrades.map(
              (g) => `${g.semester}::${g.subjectName.toLowerCase()}`
            )
          );
          existing.subjectGrades = existing.subjectGrades.filter(
            (g) =>
              !importedKeys.has(
                `${g.semester}::${g.subjectName.toLowerCase()}`
              )
          );
          for (const g of item.subjectGrades) {
            gradesImportedCount += 1;
            existing.subjectGrades.push({
              id: createId("mem_grade"),
              ...g,
            });
          }
        }
      }

      if (replaceExisting || store.students.length > store.school.totalGrade12) {
        store.school.totalGrade12 = store.students.length;
      }
      if (options?.activeSemesters === 4 || options?.activeSemesters === 5) {
        store.school.activeSemesters = options.activeSemesters;
      }

      return {
        importedCount,
        updatedCount,
        gradesImportedCount,
        dashboard: buildMemoryDashboard(),
      };
    }
    handlePrismaKnownError(error);
  }
}


export async function listDeclineRequests(
  studentId?: string
): Promise<{
  requests: EligibilityDeclineRequestDto[];
  storageMode: StorageMode;
}> {
  try {
    await ensureDefaultDataInDb();
    const rows = await prisma.eligibilityDeclineRequest.findMany({
      where: studentId ? { studentId } : undefined,
      include: {
        student: {
          select: {
            id: true,
            name: true,
            nisn: true,
            className: true,
            major: true,
          },
        },
      },
      orderBy: [{ createdAt: "desc" }],
    });

    const mapped: EligibilityDeclineRequestDto[] = rows.map((r) => ({
      id: r.id,
      studentId: r.studentId,
      studentName: r.student.name,
      studentNisn: r.student.nisn,
      studentClassName: r.student.className ?? null,
      studentMajor: r.student.major,
      reason: r.reason,
      status: r.status as CorrectionStatus,
      reviewNote: r.reviewNote ?? null,
      reviewedBy: r.reviewedBy ?? null,
      reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : null,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    }));

    return { requests: mapped, storageMode: "postgres" };
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      const store = getMemoryStore();
      const filtered = studentId
        ? store.declineRequests.filter((r) => r.studentId === studentId)
        : store.declineRequests;

      const mapped: EligibilityDeclineRequestDto[] = filtered
        .map((r) => {
          const st = store.students.find((s) => s.id === r.studentId);
          return {
            id: r.id,
            studentId: r.studentId,
            studentName: st?.name ?? "Siswa",
            studentNisn: st?.nisn ?? "-",
            studentClassName: st?.className ?? null,
            studentMajor: st?.major ?? "-",
            reason: r.reason,
            status: r.status,
            reviewNote: r.reviewNote,
            reviewedBy: r.reviewedBy,
            reviewedAt: r.reviewedAt,
            createdAt: r.createdAt,
            updatedAt: r.updatedAt,
          };
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      return { requests: mapped, storageMode: "memory" };
    }
    handlePrismaKnownError(error);
  }
}

export async function studentAcceptEligibility(
  studentId: string
): Promise<StudentPortalPayload> {
  const portal = await getStudentPortalData(studentId);
  if (portal.student.status !== "ELIGIBLE") {
    throw new ApiError(
      "Hanya siswa yang saat ini berstatus Eligible yang dapat mengonfirmasi Menerima Eligible.",
      400
    );
  }

  const actor = `${portal.student.name} (SISWA)`;

  try {
    const school = await ensureDefaultDataInDb();
    await prisma.student.update({
      where: { id: studentId },
      data: {
        eligibilityDecision: "ACCEPTED",
        decisionUpdatedAt: new Date(),
        decisionUpdatedBy: actor,
      },
    });
    // Cancel any pending decline request if the student explicitly confirms acceptance
    await prisma.eligibilityDeclineRequest.updateMany({
      where: { studentId, status: "PENDING" },
      data: {
        status: "REJECTED",
        reviewNote: "Dibatalkan otomatis karena siswa mengonfirmasi Menerima Eligible.",
        reviewedBy: actor,
        reviewedAt: new Date(),
      },
    });
    await recalculateAndSyncSchool(school.id);
    return getStudentPortalData(studentId);
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      const store = getMemoryStore();
      const st = store.students.find((s) => s.id === studentId);
      if (!st) throw new ApiError("Siswa tidak ditemukan.", 404);
      const nowIso = new Date().toISOString();
      st.eligibilityDecision = "ACCEPTED";
      st.decisionUpdatedAt = nowIso;
      st.decisionUpdatedBy = actor;
      for (const req of store.declineRequests) {
        if (req.studentId === studentId && req.status === "PENDING") {
          req.status = "REJECTED";
          req.reviewNote =
            "Dibatalkan otomatis karena siswa mengonfirmasi Menerima Eligible.";
          req.reviewedBy = actor;
          req.reviewedAt = nowIso;
          req.updatedAt = nowIso;
        }
      }
      return getStudentPortalData(studentId);
    }
    handlePrismaKnownError(error);
  }
}

export async function createDeclineRequest(
  studentId: string,
  reason: string
): Promise<{
  request: EligibilityDeclineRequestDto;
  portal: StudentPortalPayload;
}> {
  const cleanReason = reason.trim();
  if (cleanReason.length < 10) {
    throw new ApiError(
      "Alasan pengajuan penolakan minimal 10 karakter.",
      400
    );
  }

  const portal = await getStudentPortalData(studentId);
  if (portal.student.status !== "ELIGIBLE") {
    throw new ApiError(
      "Pengajuan penolakan hanya berlaku untuk siswa yang saat ini berstatus Eligible.",
      400
    );
  }

  const existingPending = portal.declineRequests.find(
    (r) => r.status === "PENDING"
  );
  if (existingPending) {
    throw new ApiError(
      "Anda sudah memiliki pengajuan penolakan yang sedang menunggu verifikasi Panitia SNBP.",
      409
    );
  }

  try {
    await ensureDefaultDataInDb();
    const created = await prisma.eligibilityDeclineRequest.create({
      data: {
        studentId,
        reason: cleanReason,
        status: "PENDING",
      },
      include: {
        student: {
          select: {
            name: true,
            nisn: true,
            className: true,
            major: true,
          },
        },
      },
    });

    const requestDto: EligibilityDeclineRequestDto = {
      id: created.id,
      studentId: created.studentId,
      studentName: created.student.name,
      studentNisn: created.student.nisn,
      studentClassName: created.student.className ?? null,
      studentMajor: created.student.major,
      reason: created.reason,
      status: created.status as CorrectionStatus,
      reviewNote: created.reviewNote ?? null,
      reviewedBy: created.reviewedBy ?? null,
      reviewedAt: created.reviewedAt ? created.reviewedAt.toISOString() : null,
      createdAt: created.createdAt.toISOString(),
      updatedAt: created.updatedAt.toISOString(),
    };

    const updatedPortal = await getStudentPortalData(studentId);
    return { request: requestDto, portal: updatedPortal };
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      const store = getMemoryStore();
      const st = store.students.find((s) => s.id === studentId);
      if (!st) throw new ApiError("Siswa tidak ditemukan.", 404);
      const nowIso = new Date().toISOString();
      const memReq: MemoryDeclineRequest = {
        id: createId("mem_decl"),
        studentId,
        reason: cleanReason,
        status: "PENDING",
        reviewNote: null,
        reviewedBy: null,
        reviewedAt: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      store.declineRequests.unshift(memReq);
      const requestDto: EligibilityDeclineRequestDto = {
        ...memReq,
        studentName: st.name,
        studentNisn: st.nisn,
        studentClassName: st.className,
        studentMajor: st.major,
      };
      const updatedPortal = await getStudentPortalData(studentId);
      return { request: requestDto, portal: updatedPortal };
    }
    handlePrismaKnownError(error);
  }
}

export async function reviewDeclineRequest(
  id: string,
  status: "APPROVED" | "REJECTED",
  reviewNote: string | undefined,
  reviewedBy: string
): Promise<{
  request: EligibilityDeclineRequestDto;
  dashboard: DashboardPayload;
}> {
  const cleanNote = reviewNote?.trim() || null;

  try {
    await ensureDefaultDataInDb();
    const existing = await prisma.eligibilityDeclineRequest.findUnique({
      where: { id },
      include: {
        student: {
          select: {
            id: true,
            name: true,
            nisn: true,
            className: true,
            major: true,
          },
        },
      },
    });

    if (!existing) {
      throw new ApiError("Pengajuan penolakan tidak ditemukan.", 404);
    }
    if (existing.status !== "PENDING") {
      throw new ApiError(
        "Pengajuan penolakan ini sudah diproses sebelumnya.",
        409
      );
    }

    const updated = await prisma.eligibilityDeclineRequest.update({
      where: { id },
      data: {
        status,
        reviewNote: cleanNote,
        reviewedBy,
        reviewedAt: new Date(),
      },
      include: {
        student: {
          select: {
            id: true,
            name: true,
            nisn: true,
            className: true,
            major: true,
          },
        },
      },
    });

    let dashboard: DashboardPayload;
    if (status === "APPROVED") {
      const combinedReason = cleanNote
        ? `${existing.reason} (Disetujui Panitia: ${cleanNote})`
        : existing.reason;
      dashboard = await setStudentDecision(
        existing.studentId,
        "DECLINED",
        combinedReason,
        reviewedBy
      );
    } else {
      dashboard = await getDashboardData();
    }

    return {
      request: {
        id: updated.id,
        studentId: updated.studentId,
        studentName: updated.student.name,
        studentNisn: updated.student.nisn,
        studentClassName: updated.student.className ?? null,
        studentMajor: updated.student.major,
        reason: updated.reason,
        status: updated.status as CorrectionStatus,
        reviewNote: updated.reviewNote ?? null,
        reviewedBy: updated.reviewedBy ?? null,
        reviewedAt: updated.reviewedAt ? updated.reviewedAt.toISOString() : null,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
      dashboard,
    };
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      const store = getMemoryStore();
      const target = store.declineRequests.find((r) => r.id === id);
      if (!target) {
        throw new ApiError("Pengajuan penolakan tidak ditemukan.", 404);
      }
      if (target.status !== "PENDING") {
        throw new ApiError(
          "Pengajuan penolakan ini sudah diproses sebelumnya.",
          409
        );
      }
      const nowIso = new Date().toISOString();
      target.status = status;
      target.reviewNote = cleanNote;
      target.reviewedBy = reviewedBy;
      target.reviewedAt = nowIso;
      target.updatedAt = nowIso;

      const st = store.students.find((s) => s.id === target.studentId);
      let dashboard: DashboardPayload;
      if (status === "APPROVED" && st) {
        const combinedReason = cleanNote
          ? `${target.reason} (Disetujui Panitia: ${cleanNote})`
          : target.reason;
        dashboard = await setStudentDecision(
          target.studentId,
          "DECLINED",
          combinedReason,
          reviewedBy
        );
      } else {
        dashboard = buildMemoryDashboard();
      }

      return {
        request: {
          ...target,
          studentName: st?.name ?? "Siswa",
          studentNisn: st?.nisn ?? "-",
          studentClassName: st?.className ?? null,
          studentMajor: st?.major ?? "-",
        },
        dashboard,
      };
    }
    handlePrismaKnownError(error);
  }
}


export interface FillQuotaInput {
  mode: "AUTO" | "MANUAL" | "REVOKE";
  major?: string;
  count?: number;
  studentIds?: string[];
  reason?: string;
}

export async function fillEligibleQuota(
  input: FillQuotaInput,
  actor: string
): Promise<{
  affectedCount: number;
  promotedNames: string[];
  dashboard: DashboardPayload;
}> {
  const current = await getDashboardData();
  let targetIds: string[] = [];
  let promotedNames: string[] = [];
  const cleanReason =
    input.reason?.trim() ||
    (input.mode === "AUTO"
      ? "Dilengkapi otomatis dari cadangan oleh Panitia"
      : "Dipromosikan manual dari cadangan oleh Panitia");

  if (input.mode === "AUTO") {
    const reserveCandidates = current.students
      .filter(
        (s) =>
          s.status === "NOT_ELIGIBLE" &&
          (!input.major || input.major === "ALL" || s.major === input.major)
      )
      .sort((a, b) => {
        if (input.major && input.major !== "ALL") {
          return (a.groupRank ?? 9999) - (b.groupRank ?? 9999);
        }
        return (a.rank ?? 9999) - (b.rank ?? 9999);
      });

    const requestedCount = Math.max(1, Math.min(50, Math.floor(input.count ?? 1)));
    const picked = reserveCandidates.slice(0, requestedCount);
    if (picked.length === 0) {
      throw new ApiError(
        "Tidak ada siswa cadangan yang tersedia untuk ditambahkan ke kuota Eligible.",
        400
      );
    }
    targetIds = picked.map((s) => s.id);
    promotedNames = picked.map((s) => s.name);
  } else if (input.mode === "MANUAL") {
    const ids = Array.from(new Set(input.studentIds ?? [])).filter(Boolean);
    if (ids.length === 0) {
      throw new ApiError(
        "Pilih minimal 1 siswa cadangan untuk ditambahkan ke Eligible.",
        400
      );
    }
    const validTargets = current.students.filter(
      (s) => ids.includes(s.id) && s.status === "NOT_ELIGIBLE"
    );
    if (validTargets.length === 0) {
      throw new ApiError(
        "Siswa yang dipilih tidak berstatus Cadangan (NOT_ELIGIBLE).",
        400
      );
    }
    targetIds = validTargets.map((s) => s.id);
    promotedNames = validTargets.map((s) => s.name);
  } else {
    const ids = Array.from(new Set(input.studentIds ?? [])).filter(Boolean);
    if (ids.length === 0) {
      throw new ApiError(
        "Pilih minimal 1 siswa tambahan untuk dikembalikan ke cadangan.",
        400
      );
    }
    const validTargets = current.students.filter(
      (s) => ids.includes(s.id) && Boolean(s.manualEligibleOverride)
    );
    targetIds = validTargets.map((s) => s.id);
    promotedNames = validTargets.map((s) => s.name);
  }

  try {
    const school = await ensureDefaultDataInDb();
    if (input.mode === "REVOKE") {
      await prisma.student.updateMany({
        where: { id: { in: targetIds } },
        data: {
          manualEligibleOverride: false,
          manualOverrideReason: null,
          manualOverrideBy: null,
        },
      });
    } else {
      await prisma.student.updateMany({
        where: { id: { in: targetIds } },
        data: {
          manualEligibleOverride: true,
          manualOverrideReason: cleanReason,
          manualOverrideBy: actor,
        },
      });
    }
    const dashboard = await recalculateAndSyncSchool(school.id);
    return {
      affectedCount: targetIds.length,
      promotedNames,
      dashboard,
    };
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      const store = getMemoryStore();
      for (const st of store.students) {
        if (!targetIds.includes(st.id)) continue;
        if (input.mode === "REVOKE") {
          st.manualEligibleOverride = false;
          st.manualOverrideReason = null;
          st.manualOverrideBy = null;
        } else {
          st.manualEligibleOverride = true;
          st.manualOverrideReason = cleanReason;
          st.manualOverrideBy = actor;
        }
      }
      return {
        affectedCount: targetIds.length,
        promotedNames,
        dashboard: buildMemoryDashboard(),
      };
    }
    handlePrismaKnownError(error);
  }
}


export interface BackupSummaryCounts {
  schoolName: string;
  academicYear: string;
  students: number;
  subjectGrades: number;
  achievements: number;
  correctionRequests: number;
  declineRequests: number;
  users: number;
  storageMode: StorageMode;
}

export async function getBackupSummary(): Promise<BackupSummaryCounts> {
  try {
    const school = await ensureDefaultDataInDb();
    const [
      students,
      subjectGrades,
      achievements,
      correctionRequests,
      declineRequests,
      users,
    ] = await Promise.all([
      prisma.student.count({ where: { schoolId: school.id } }),
      prisma.subjectGrade.count(),
      prisma.achievement.count(),
      prisma.gradeCorrectionRequest.count(),
      prisma.eligibilityDeclineRequest.count(),
      prisma.user.count(),
    ]);

    return {
      schoolName: school.name,
      academicYear: school.academicYear,
      students,
      subjectGrades,
      achievements,
      correctionRequests,
      declineRequests,
      users,
      storageMode: "postgres",
    };
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      const store = getMemoryStore();
      return {
        schoolName: store.school.name,
        academicYear: store.school.academicYear,
        students: store.students.length,
        subjectGrades: store.students.reduce(
          (sum, s) => sum + s.subjectGrades.length,
          0
        ),
        achievements: store.students.reduce(
          (sum, s) => sum + s.achievements.length,
          0
        ),
        correctionRequests: store.correctionRequests.length,
        declineRequests: store.declineRequests.length,
        users: store.users.length,
        storageMode: "memory",
      };
    }
    handlePrismaKnownError(error);
  }
}

export async function exportFullBackup(
  exportedBy: string
): Promise<ValidatedSystemBackup> {
  const exportedAt = new Date().toISOString();

  try {
    const school = await ensureDefaultDataInDb();
    const [
      students,
      subjectGrades,
      achievements,
      correctionRequests,
      declineRequests,
      users,
    ] = await Promise.all([
      prisma.student.findMany({
        where: { schoolId: school.id },
        orderBy: { nisn: "asc" },
      }),
      prisma.subjectGrade.findMany({
        orderBy: [{ studentId: "asc" }, { semester: "asc" }, { subjectName: "asc" }],
      }),
      prisma.achievement.findMany({ orderBy: { id: "asc" } }),
      prisma.gradeCorrectionRequest.findMany({ orderBy: { createdAt: "asc" } }),
      prisma.eligibilityDeclineRequest.findMany({ orderBy: { createdAt: "asc" } }),
      prisma.user.findMany({ orderBy: { createdAt: "asc" } }),
    ]);

    return {
      format: "snpmb-eligible-backup",
      version: 1,
      exportedAt,
      exportedBy,
      counts: {
        students: students.length,
        subjectGrades: subjectGrades.length,
        achievements: achievements.length,
        correctionRequests: correctionRequests.length,
        declineRequests: declineRequests.length,
        users: users.length,
      },
      data: {
        school: {
          id: school.id,
          npsn: school.npsn,
          name: school.name,
          accreditation: school.accreditation as Accreditation,
          usesERapor: school.usesERapor,
          totalGrade12: school.totalGrade12,
          academicYear: school.academicYear,
          useAchievementTieBreaker: school.useAchievementTieBreaker,
          quotaMode:
            school.quotaMode === "SCHOOL_WIDE" ? "SCHOOL_WIDE" : "PER_MAJOR",
          activeSemesters: school.activeSemesters === 4 ? 4 : 5,
          showEligibilityToStudents: Boolean(school.showEligibilityToStudents),
          subjectMapping: normalizeMappingJson(
            school.subjectMapping,
            MAPEL_CODE_MAP
          ),
          classPeminatanMapping: normalizeMappingJson(
            school.classPeminatanMapping,
            DEFAULT_CLASS_TO_PEMINATAN
          ),
        },
        students: students.map((s) => ({
          id: s.id,
          nisn: s.nisn,
          nis: s.nis,
          name: s.name,
          parentName: s.parentName,
          className: s.className,
          major: s.major,
          hasValidNisn: s.hasValidNisn,
          hasTkaScore: s.hasTkaScore,
          sem1Avg: s.sem1Avg,
          sem2Avg: s.sem2Avg,
          sem3Avg: s.sem3Avg,
          sem4Avg: s.sem4Avg,
          sem5Avg: s.sem5Avg,
          overallAvg: s.overallAvg,
          achievementPts: s.achievementPts,
          rank: s.rank,
          groupRank: s.groupRank,
          status: s.status as EligibilityStatus,
          eligibilityDecision: s.eligibilityDecision as EligibilityDecision,
          decisionReason: s.decisionReason,
          decisionUpdatedAt: s.decisionUpdatedAt
            ? s.decisionUpdatedAt.toISOString()
            : null,
          decisionUpdatedBy: s.decisionUpdatedBy,
          manualEligibleOverride: s.manualEligibleOverride,
          manualOverrideReason: s.manualOverrideReason,
          manualOverrideBy: s.manualOverrideBy,
          gradesFinalized: s.gradesFinalized,
          gradesFinalizedAt: s.gradesFinalizedAt
            ? s.gradesFinalizedAt.toISOString()
            : null,
          gradesFinalizedBy: s.gradesFinalizedBy,
          universityChoice1Id: s.universityChoice1Id,
          universityChoice1Name: s.universityChoice1Name,
          universityChoice1Program: s.universityChoice1Program,
          universityChoice2Id: s.universityChoice2Id,
          universityChoice2Name: s.universityChoice2Name,
          universityChoice2Program: s.universityChoice2Program,
          snpmbEmail: s.snpmbEmail,
          snpmbUsername: s.snpmbUsername,
          snpmbPasswordEnc: s.snpmbPasswordEnc,
          snpmbAccountStatus: s.snpmbAccountStatus,
          snpmbAccountNote: s.snpmbAccountNote,
          snpmbAccountUpdatedAt: s.snpmbAccountUpdatedAt
            ? s.snpmbAccountUpdatedAt.toISOString()
            : null,
          createdAt: s.createdAt.toISOString(),
          updatedAt: s.updatedAt.toISOString(),
        })),
        subjectGrades: subjectGrades.map((g) => ({
          id: g.id,
          studentId: g.studentId,
          semester: g.semester,
          subjectName: g.subjectName,
          score: g.score,
        })),
        achievements: achievements.map((a) => ({
          id: a.id,
          studentId: a.studentId,
          title: a.title,
          level: a.level,
          points: a.points,
        })),
        correctionRequests: correctionRequests.map((c) => ({
          id: c.id,
          studentId: c.studentId,
          semester: c.semester,
          subjectName: c.subjectName,
          currentScore: c.currentScore,
          requestedScore: c.requestedScore,
          reason: c.reason,
          evidenceFileName: c.evidenceFileName ?? null,
          evidenceMimeType: c.evidenceMimeType ?? null,
          evidenceData: c.evidenceData ?? null,
          status: c.status as CorrectionStatus,
          reviewNote: c.reviewNote,
          reviewedBy: c.reviewedBy,
          reviewedAt: c.reviewedAt ? c.reviewedAt.toISOString() : null,
          createdAt: c.createdAt.toISOString(),
          updatedAt: c.updatedAt.toISOString(),
        })),
        declineRequests: declineRequests.map((d) => ({
          id: d.id,
          studentId: d.studentId,
          reason: d.reason,
          status: d.status as CorrectionStatus,
          reviewNote: d.reviewNote,
          reviewedBy: d.reviewedBy,
          reviewedAt: d.reviewedAt ? d.reviewedAt.toISOString() : null,
          createdAt: d.createdAt.toISOString(),
          updatedAt: d.updatedAt.toISOString(),
        })),
        users: users.map((u) => ({
          id: u.id,
          username: u.username,
          passwordHash: u.passwordHash,
          name: u.name,
          role: u.role as UserRole,
          isActive: u.isActive,
          studentId: u.studentId,
          createdAt: u.createdAt.toISOString(),
          updatedAt: u.updatedAt.toISOString(),
        })),
      },
    };
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      const store = getMemoryStore();
      const subjectGrades = store.students.flatMap((s) =>
        s.subjectGrades.map((g, idx) => ({
          id: g.id ?? `sg-${s.id}-${g.semester}-${idx}`,
          studentId: s.id,
          semester: g.semester,
          subjectName: g.subjectName,
          score: g.score,
        }))
      );
      const achievements = store.students.flatMap((s) =>
        s.achievements.map((a, idx) => ({
          id: a.id ?? `ach-${s.id}-${idx}`,
          studentId: s.id,
          title: a.title,
          level: a.level,
          points: a.points,
        }))
      );

      return {
        format: "snpmb-eligible-backup",
        version: 1,
        exportedAt,
        exportedBy,
        counts: {
          students: store.students.length,
          subjectGrades: subjectGrades.length,
          achievements: achievements.length,
          correctionRequests: store.correctionRequests.length,
          declineRequests: store.declineRequests.length,
          users: store.users.length,
        },
        data: {
          school: {
            id: store.school.id,
            npsn: store.school.npsn,
            name: store.school.name,
            accreditation: store.school.accreditation,
            usesERapor: store.school.usesERapor,
            totalGrade12: store.school.totalGrade12,
            academicYear: store.school.academicYear,
            useAchievementTieBreaker: store.school.useAchievementTieBreaker,
            quotaMode: store.school.quotaMode,
            activeSemesters: store.school.activeSemesters,
            showEligibilityToStudents: Boolean(
              store.school.showEligibilityToStudents
            ),
            subjectMapping: store.school.subjectMapping,
            classPeminatanMapping: store.school.classPeminatanMapping,
          },
          students: store.students.map((s) => ({
            id: s.id,
            nisn: s.nisn,
            nis: s.nis,
            name: s.name,
            parentName: s.parentName,
            className: s.className,
            major: s.major,
            hasValidNisn: s.hasValidNisn,
            hasTkaScore: s.hasTkaScore,
            sem1Avg: 0,
            sem2Avg: 0,
            sem3Avg: 0,
            sem4Avg: 0,
            sem5Avg: 0,
            overallAvg: 0,
            achievementPts: 0,
            rank: null,
            groupRank: null,
            status: "INCOMPLETE_DATA",
            eligibilityDecision: s.eligibilityDecision,
            decisionReason: s.decisionReason,
            decisionUpdatedAt: s.decisionUpdatedAt,
            decisionUpdatedBy: s.decisionUpdatedBy,
            manualEligibleOverride: Boolean(s.manualEligibleOverride),
            manualOverrideReason: s.manualOverrideReason ?? null,
            manualOverrideBy: s.manualOverrideBy ?? null,
            gradesFinalized: Boolean(s.gradesFinalized),
            gradesFinalizedAt: s.gradesFinalizedAt ?? null,
            gradesFinalizedBy: s.gradesFinalizedBy ?? null,
            universityChoice1Id: s.universityChoice1Id,
            universityChoice1Name: s.universityChoice1Name,
            universityChoice1Program: s.universityChoice1Program,
            universityChoice2Id: s.universityChoice2Id,
            universityChoice2Name: s.universityChoice2Name,
            universityChoice2Program: s.universityChoice2Program,
            snpmbEmail: s.snpmbEmail ?? null,
            snpmbUsername: s.snpmbUsername ?? null,
            snpmbPasswordEnc: s.snpmbPasswordEnc ?? null,
            snpmbAccountStatus: s.snpmbAccountStatus ?? null,
            snpmbAccountNote: s.snpmbAccountNote ?? null,
            snpmbAccountUpdatedAt: s.snpmbAccountUpdatedAt ?? null,
            createdAt: exportedAt,
            updatedAt: exportedAt,
          })),
          subjectGrades,
          achievements,
          correctionRequests: store.correctionRequests,
          declineRequests: store.declineRequests,
          users: store.users,
        },
      };
    }
    handlePrismaKnownError(error);
  }
}

function parseOptionalDate(val: string | null | undefined): Date | null {
  if (!val) return null;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function restoreFullBackup(
  backup: ValidatedSystemBackup
): Promise<{
  restored: {
    students: number;
    subjectGrades: number;
    achievements: number;
    correctionRequests: number;
    declineRequests: number;
    users: number;
  };
  dashboard: DashboardPayload;
}> {
  const {
    school,
    students,
    subjectGrades,
    achievements,
    correctionRequests,
    declineRequests,
    users,
  } = backup.data;

  const hasActiveAdmin = users.some(
    (u) => u.role === "ADMIN" && u.isActive
  );
  if (!hasActiveAdmin) {
    throw new ApiError(
      "File backup tidak memiliki minimal 1 akun ADMIN yang aktif. Restore dibatalkan demi keamanan akses.",
      400
    );
  }

  const studentIdSet = new Set(students.map((s) => s.id));
  const validGrades = subjectGrades.filter((g) => studentIdSet.has(g.studentId));
  const validAchievements = achievements.filter((a) =>
    studentIdSet.has(a.studentId)
  );
  const validCorrections = correctionRequests.filter((c) =>
    studentIdSet.has(c.studentId)
  );
  const validDeclines = declineRequests.filter((d) =>
    studentIdSet.has(d.studentId)
  );

  try {
    await prisma.$transaction(
      async (tx) => {
        await tx.user.deleteMany();
        await tx.gradeCorrectionRequest.deleteMany();
        await tx.eligibilityDeclineRequest.deleteMany();
        await tx.achievement.deleteMany();
        await tx.subjectGrade.deleteMany();
        await tx.student.deleteMany();
        await tx.schoolConfig.deleteMany();

        await tx.schoolConfig.create({
          data: {
            id: school.id,
            npsn: school.npsn,
            name: school.name,
            accreditation: school.accreditation,
            usesERapor: school.usesERapor,
            totalGrade12: school.totalGrade12,
            academicYear: school.academicYear,
            useAchievementTieBreaker: school.useAchievementTieBreaker,
            quotaMode: school.quotaMode,
            activeSemesters: school.activeSemesters,
            showEligibilityToStudents: Boolean(school.showEligibilityToStudents),
            subjectMapping:
              school.subjectMapping ?? (MAPEL_CODE_MAP as Prisma.InputJsonValue),
            classPeminatanMapping:
              school.classPeminatanMapping ??
              (DEFAULT_CLASS_TO_PEMINATAN as Prisma.InputJsonValue),
          },
        });

        if (students.length > 0) {
          await tx.student.createMany({
            data: students.map((s) => ({
              id: s.id,
              nisn: s.nisn,
              nis: s.nis ?? null,
              name: s.name,
              parentName: s.parentName ?? null,
              className: s.className ?? null,
              major: s.major,
              hasValidNisn: s.hasValidNisn,
              hasTkaScore: s.hasTkaScore,
              sem1Avg: s.sem1Avg ?? 0,
              sem2Avg: s.sem2Avg ?? 0,
              sem3Avg: s.sem3Avg ?? 0,
              sem4Avg: s.sem4Avg ?? 0,
              sem5Avg: s.sem5Avg ?? 0,
              overallAvg: s.overallAvg ?? 0,
              achievementPts: s.achievementPts ?? 0,
              rank: s.rank ?? null,
              groupRank: s.groupRank ?? null,
              status: s.status ?? "INCOMPLETE_DATA",
              eligibilityDecision: s.eligibilityDecision ?? "PENDING",
              decisionReason: s.decisionReason ?? null,
              decisionUpdatedAt: parseOptionalDate(s.decisionUpdatedAt),
              decisionUpdatedBy: s.decisionUpdatedBy ?? null,
              manualEligibleOverride: Boolean(s.manualEligibleOverride),
              manualOverrideReason: s.manualOverrideReason ?? null,
              manualOverrideBy: s.manualOverrideBy ?? null,
              gradesFinalized: Boolean(s.gradesFinalized),
              gradesFinalizedAt: parseOptionalDate(s.gradesFinalizedAt),
              gradesFinalizedBy: s.gradesFinalizedBy ?? null,
              universityChoice1Id: s.universityChoice1Id ?? null,
              universityChoice1Name: s.universityChoice1Name ?? null,
              universityChoice1Program: s.universityChoice1Program ?? null,
              universityChoice2Id: s.universityChoice2Id ?? null,
              universityChoice2Name: s.universityChoice2Name ?? null,
              universityChoice2Program: s.universityChoice2Program ?? null,
              snpmbEmail: s.snpmbEmail ?? null,
              snpmbUsername: s.snpmbUsername ?? null,
              snpmbPasswordEnc: s.snpmbPasswordEnc ?? null,
              snpmbAccountStatus: s.snpmbAccountStatus ?? null,
              snpmbAccountNote: s.snpmbAccountNote ?? null,
              snpmbAccountUpdatedAt: parseOptionalDate(s.snpmbAccountUpdatedAt),
              schoolId: school.id,
              createdAt: parseOptionalDate(s.createdAt) ?? new Date(),
              updatedAt: parseOptionalDate(s.updatedAt) ?? new Date(),
            })),
          });
        }

        const CHUNK_SIZE = 2000;
        for (let i = 0; i < validGrades.length; i += CHUNK_SIZE) {
          const chunk = validGrades.slice(i, i + CHUNK_SIZE);
          await tx.subjectGrade.createMany({
            data: chunk.map((g) => ({
              id: g.id,
              studentId: g.studentId,
              semester: g.semester,
              subjectName: g.subjectName,
              score: g.score,
            })),
            skipDuplicates: true,
          });
        }

        if (validAchievements.length > 0) {
          await tx.achievement.createMany({
            data: validAchievements.map((a) => ({
              id: a.id,
              studentId: a.studentId,
              title: a.title,
              level: a.level,
              points: a.points,
            })),
            skipDuplicates: true,
          });
        }

        if (validCorrections.length > 0) {
          await tx.gradeCorrectionRequest.createMany({
            data: validCorrections.map((c) => ({
              id: c.id,
              studentId: c.studentId,
              semester: c.semester,
              subjectName: c.subjectName,
              currentScore: c.currentScore,
              requestedScore: c.requestedScore,
              reason: c.reason,
              evidenceFileName: c.evidenceFileName ?? null,
              evidenceMimeType: c.evidenceMimeType ?? null,
              evidenceData: c.evidenceData ?? null,
              status: c.status,
              reviewNote: c.reviewNote ?? null,
              reviewedBy: c.reviewedBy ?? null,
              reviewedAt: parseOptionalDate(c.reviewedAt),
              createdAt: parseOptionalDate(c.createdAt) ?? new Date(),
              updatedAt: parseOptionalDate(c.updatedAt) ?? new Date(),
            })),
            skipDuplicates: true,
          });
        }

        if (validDeclines.length > 0) {
          await tx.eligibilityDeclineRequest.createMany({
            data: validDeclines.map((d) => ({
              id: d.id,
              studentId: d.studentId,
              reason: d.reason,
              status: d.status,
              reviewNote: d.reviewNote ?? null,
              reviewedBy: d.reviewedBy ?? null,
              reviewedAt: parseOptionalDate(d.reviewedAt),
              createdAt: parseOptionalDate(d.createdAt) ?? new Date(),
              updatedAt: parseOptionalDate(d.updatedAt) ?? new Date(),
            })),
            skipDuplicates: true,
          });
        }

        if (users.length > 0) {
          await tx.user.createMany({
            data: users.map((u) => ({
              id: u.id,
              username: u.username,
              passwordHash: u.passwordHash,
              name: u.name,
              role: u.role,
              isActive: u.isActive,
              studentId:
                u.studentId && studentIdSet.has(u.studentId)
                  ? u.studentId
                  : null,
              createdAt: parseOptionalDate(u.createdAt) ?? new Date(),
              updatedAt: parseOptionalDate(u.updatedAt) ?? new Date(),
            })),
            skipDuplicates: true,
          });
        }
      },
      { timeout: 60000 }
    );

    const dashboard = await recalculateAndSyncSchool(school.id);
    return {
      restored: {
        students: students.length,
        subjectGrades: validGrades.length,
        achievements: validAchievements.length,
        correctionRequests: validCorrections.length,
        declineRequests: validDeclines.length,
        users: users.length,
      },
      dashboard,
    };
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      const store = getMemoryStore();
      const gradesByStudent = new Map<string, SubjectGradeInput[]>();
      for (const g of validGrades) {
        const list = gradesByStudent.get(g.studentId) ?? [];
        list.push({
          id: g.id,
          semester: g.semester,
          subjectName: g.subjectName,
          score: g.score,
        });
        gradesByStudent.set(g.studentId, list);
      }
      const achByStudent = new Map<string, AchievementInput[]>();
      for (const a of validAchievements) {
        const list = achByStudent.get(a.studentId) ?? [];
        list.push({
          id: a.id,
          title: a.title,
          level: a.level,
          points: a.points,
        });
        achByStudent.set(a.studentId, list);
      }

      store.school = {
        id: school.id,
        npsn: school.npsn,
        name: school.name,
        accreditation: school.accreditation,
        usesERapor: school.usesERapor,
        totalGrade12: school.totalGrade12,
        academicYear: school.academicYear,
        useAchievementTieBreaker: school.useAchievementTieBreaker,
        quotaMode: school.quotaMode,
        activeSemesters: school.activeSemesters,
        showEligibilityToStudents: Boolean(school.showEligibilityToStudents),
        subjectMapping: normalizeMappingJson(
          school.subjectMapping,
          MAPEL_CODE_MAP
        ),
        classPeminatanMapping: normalizeMappingJson(
          school.classPeminatanMapping,
          DEFAULT_CLASS_TO_PEMINATAN
        ),
      };

      store.students = students.map((s) => ({
        id: s.id,
        nisn: s.nisn,
        nis: s.nis ?? null,
        name: s.name,
        parentName: s.parentName ?? null,
        className: s.className ?? null,
        major: s.major,
        hasValidNisn: s.hasValidNisn,
        hasTkaScore: s.hasTkaScore,
        eligibilityDecision: s.eligibilityDecision ?? "PENDING",
        decisionReason: s.decisionReason ?? null,
        decisionUpdatedAt: s.decisionUpdatedAt ?? null,
        decisionUpdatedBy: s.decisionUpdatedBy ?? null,
        manualEligibleOverride: Boolean(s.manualEligibleOverride),
        manualOverrideReason: s.manualOverrideReason ?? null,
        manualOverrideBy: s.manualOverrideBy ?? null,
        gradesFinalized: Boolean(s.gradesFinalized),
        gradesFinalizedAt: s.gradesFinalizedAt ?? null,
        gradesFinalizedBy: s.gradesFinalizedBy ?? null,
        universityChoice1Id: s.universityChoice1Id ?? null,
        universityChoice1Name: s.universityChoice1Name ?? null,
        universityChoice1Program: s.universityChoice1Program ?? null,
        universityChoice2Id: s.universityChoice2Id ?? null,
        universityChoice2Name: s.universityChoice2Name ?? null,
        universityChoice2Program: s.universityChoice2Program ?? null,
        snpmbEmail: s.snpmbEmail ?? null,
        snpmbUsername: s.snpmbUsername ?? null,
        snpmbPasswordEnc: s.snpmbPasswordEnc ?? null,
        snpmbAccountStatus: s.snpmbAccountStatus ?? null,
        snpmbAccountNote: s.snpmbAccountNote ?? null,
        snpmbAccountUpdatedAt: s.snpmbAccountUpdatedAt ?? null,
        subjectGrades: gradesByStudent.get(s.id) ?? [],
        achievements: achByStudent.get(s.id) ?? [],
      }));

      const nowIso = new Date().toISOString();
      store.correctionRequests = validCorrections.map((c) => ({
        id: c.id,
        studentId: c.studentId,
        semester: c.semester,
        subjectName: c.subjectName,
        currentScore: c.currentScore,
        requestedScore: c.requestedScore,
        reason: c.reason,
        status: c.status,
        reviewNote: c.reviewNote ?? null,
        reviewedBy: c.reviewedBy ?? null,
        reviewedAt: c.reviewedAt ?? null,
        createdAt: c.createdAt ?? nowIso,
        updatedAt: c.updatedAt ?? nowIso,
      }));

      store.declineRequests = validDeclines.map((d) => ({
        id: d.id,
        studentId: d.studentId,
        reason: d.reason,
        status: d.status,
        reviewNote: d.reviewNote ?? null,
        reviewedBy: d.reviewedBy ?? null,
        reviewedAt: d.reviewedAt ?? null,
        createdAt: d.createdAt ?? nowIso,
        updatedAt: d.updatedAt ?? nowIso,
      }));

      store.users = users.map((u) => ({
        id: u.id,
        username: u.username,
        passwordHash: u.passwordHash,
        name: u.name,
        role: u.role,
        isActive: u.isActive,
        studentId:
          u.studentId && studentIdSet.has(u.studentId) ? u.studentId : null,
        createdAt: u.createdAt ?? nowIso,
        updatedAt: u.updatedAt ?? nowIso,
      }));

      return {
        restored: {
          students: students.length,
          subjectGrades: validGrades.length,
          achievements: validAchievements.length,
          correctionRequests: validCorrections.length,
          declineRequests: validDeclines.length,
          users: users.length,
        },
        dashboard: buildMemoryDashboard(),
      };
    }
    handlePrismaKnownError(error);
  }
}


export async function setStudentGradesFinalized(
  studentId: string,
  finalized: boolean,
  actorName: string,
  options?: { isStudentSelf?: boolean }
): Promise<DashboardPayload> {
  const isStudentSelf = Boolean(options?.isStudentSelf);
  if (isStudentSelf && !finalized) {
    throw new ApiError(
      "Siswa tidak dapat membuka kunci nilai yang sudah difinalisasi. Hubungi Admin atau Panitia SNBP.",
      403
    );
  }

  try {
    const student = await prisma.student.findUnique({
      where: { id: studentId },
      include: {
        subjectGrades: { select: { id: true } },
        correctionRequests: {
          where: { status: "PENDING" },
          select: { id: true },
        },
      },
    });
    if (!student) {
      throw new ApiError("Data siswa tidak ditemukan.", 404);
    }

    if (finalized) {
      if (student.subjectGrades.length === 0) {
        throw new ApiError(
          "Belum ada nilai rapor yang tercatat sehingga belum dapat difinalisasi.",
          400
        );
      }
      if (isStudentSelf && student.correctionRequests.length > 0) {
        throw new ApiError(
          "Masih ada pengajuan pembetulan nilai yang menunggu verifikasi Panitia. Tunggu hingga selesai sebelum finalisasi nilai.",
          400
        );
      }
    }

    await prisma.student.update({
      where: { id: studentId },
      data: finalized
        ? {
            gradesFinalized: true,
            gradesFinalizedAt: new Date(),
            gradesFinalizedBy: actorName,
          }
        : {
            gradesFinalized: false,
            gradesFinalizedAt: null,
            gradesFinalizedBy: null,
          },
    });

    return await recalculateAndSyncSchool(student.schoolId);
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      const store = getMemoryStore();
      const student = store.students.find((s) => s.id === studentId);
      if (!student) {
        throw new ApiError("Data siswa tidak ditemukan.", 404);
      }
      if (finalized) {
        if (student.subjectGrades.length === 0) {
          throw new ApiError(
            "Belum ada nilai rapor yang tercatat sehingga belum dapat difinalisasi.",
            400
          );
        }
        const hasPendingCorr = store.correctionRequests.some(
          (c) => c.studentId === studentId && c.status === "PENDING"
        );
        if (isStudentSelf && hasPendingCorr) {
          throw new ApiError(
            "Masih ada pengajuan pembetulan nilai yang menunggu verifikasi Panitia. Tunggu hingga selesai sebelum finalisasi nilai.",
            400
          );
        }
        student.gradesFinalized = true;
        student.gradesFinalizedAt = new Date().toISOString();
        student.gradesFinalizedBy = actorName;
      } else {
        student.gradesFinalized = false;
        student.gradesFinalizedAt = null;
        student.gradesFinalizedBy = null;
      }
      return buildMemoryDashboard();
    }
    handlePrismaKnownError(error);
  }
}


export async function getCorrectionEvidence(correctionId: string): Promise<{
  studentId: string;
  fileName: string;
  mimeType: string;
  dataBase64: string;
}> {
  try {
    const row = await prisma.gradeCorrectionRequest.findUnique({
      where: { id: correctionId },
      select: {
        studentId: true,
        evidenceFileName: true,
        evidenceMimeType: true,
        evidenceData: true,
      },
    });
    if (!row) {
      throw new ApiError("Pengajuan pembetulan nilai tidak ditemukan.", 404);
    }
    if (!row.evidenceData || !row.evidenceMimeType) {
      throw new ApiError(
        "Pengajuan ini tidak memiliki lampiran bukti scan rapor.",
        404
      );
    }
    return {
      studentId: row.studentId,
      fileName: row.evidenceFileName || "bukti-rapor",
      mimeType: row.evidenceMimeType,
      dataBase64: row.evidenceData,
    };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (isDatabaseUnavailableError(error)) {
      const store = getMemoryStore();
      const row = store.correctionRequests.find((c) => c.id === correctionId);
      if (!row) {
        throw new ApiError("Pengajuan pembetulan nilai tidak ditemukan.", 404);
      }
      if (!row.evidenceData || !row.evidenceMimeType) {
        throw new ApiError(
          "Pengajuan ini tidak memiliki lampiran bukti scan rapor.",
          404
        );
      }
      return {
        studentId: row.studentId,
        fileName: row.evidenceFileName || "bukti-rapor",
        mimeType: row.evidenceMimeType,
        dataBase64: row.evidenceData,
      };
    }
    handlePrismaKnownError(error);
  }
}


export async function revertApprovedCorrectionRequest(
  correctionId: string,
  reviewNote: string | undefined,
  reviewedBy: string
): Promise<{
  correction: GradeCorrectionRequestDto;
  dashboard: DashboardPayload;
}> {
  const cleanNote =
    reviewNote?.trim() ||
    "Persetujuan dibatalkan — mohon ajukan ulang dengan melampirkan bukti scan rapor (PDF/JPG).";

  try {
    const existing = await prisma.gradeCorrectionRequest.findUnique({
      where: { id: correctionId },
      include: {
        student: { select: { id: true, schoolId: true } },
      },
    });
    if (!existing) {
      throw new ApiError("Pengajuan pembetulan nilai tidak ditemukan.", 404);
    }
    if (existing.status !== "APPROVED") {
      throw new ApiError(
        "Hanya pengajuan yang berstatus Disetujui (APPROVED) yang dapat dibatalkan.",
        400
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.subjectGrade.upsert({
        where: {
          studentId_semester_subjectName: {
            studentId: existing.studentId,
            semester: existing.semester,
            subjectName: existing.subjectName,
          },
        },
        update: { score: existing.currentScore },
        create: {
          studentId: existing.studentId,
          semester: existing.semester,
          subjectName: existing.subjectName,
          score: existing.currentScore,
        },
      });

      return tx.gradeCorrectionRequest.update({
        where: { id: correctionId },
        data: {
          status: "REJECTED",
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
        hasEvidence: Boolean(updated.evidenceData),
        evidenceFileName: updated.evidenceFileName ?? null,
        evidenceMimeType: updated.evidenceMimeType ?? null,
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
    if (error instanceof ApiError) throw error;
    if (isDatabaseUnavailableError(error)) {
      const store = getMemoryStore();
      const item = store.correctionRequests.find((c) => c.id === correctionId);
      if (!item) {
        throw new ApiError("Pengajuan pembetulan nilai tidak ditemukan.", 404);
      }
      if (item.status !== "APPROVED") {
        throw new ApiError(
          "Hanya pengajuan yang berstatus Disetujui (APPROVED) yang dapat dibatalkan.",
          400
        );
      }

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
            score: item.currentScore,
          };
        }
      }

      const nowIso = new Date().toISOString();
      item.status = "REJECTED";
      item.reviewNote = cleanNote;
      item.reviewedBy = reviewedBy;
      item.reviewedAt = nowIso;
      item.updatedAt = nowIso;

      return {
        correction: mapMemoryCorrectionDto(store, item),
        dashboard: buildMemoryDashboard(),
      };
    }
    handlePrismaKnownError(error);
  }
}


export async function bulkReviewCorrectionRequests(
  correctionIds: string[],
  status: "APPROVED" | "REJECTED",
  reviewNote: string | undefined,
  reviewedBy: string
): Promise<{
  processedCount: number;
  dashboard: DashboardPayload;
}> {
  const uniqueIds = Array.from(new Set(correctionIds.filter(Boolean)));
  if (uniqueIds.length === 0) {
    throw new ApiError("Pilih minimal 1 pengajuan terlebih dahulu.", 400);
  }
  const cleanNote = reviewNote?.trim() ? reviewNote.trim() : null;

  try {
    const school = await ensureDefaultDataInDb();
    const pendingItems = await prisma.gradeCorrectionRequest.findMany({
      where: {
        id: { in: uniqueIds },
        status: "PENDING",
      },
    });

    if (pendingItems.length === 0) {
      throw new ApiError(
        "Tidak ada pengajuan berstatus Menunggu (PENDING) yang dapat diproses.",
        400
      );
    }

    const now = new Date();
    await prisma.$transaction(
      async (tx) => {
        if (status === "APPROVED") {
          for (const item of pendingItems) {
            await tx.subjectGrade.upsert({
              where: {
                studentId_semester_subjectName: {
                  studentId: item.studentId,
                  semester: item.semester,
                  subjectName: item.subjectName,
                },
              },
              update: { score: item.requestedScore },
              create: {
                studentId: item.studentId,
                semester: item.semester,
                subjectName: item.subjectName,
                score: item.requestedScore,
              },
            });
          }
        }

        await tx.gradeCorrectionRequest.updateMany({
          where: { id: { in: pendingItems.map((i) => i.id) } },
          data: {
            status,
            reviewNote: cleanNote,
            reviewedBy,
            reviewedAt: now,
          },
        });
      },
      { timeout: 30000 }
    );

    const dashboard = await recalculateAndSyncSchool(school.id);
    return {
      processedCount: pendingItems.length,
      dashboard,
    };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (isDatabaseUnavailableError(error)) {
      const store = getMemoryStore();
      const nowIso = new Date().toISOString();
      let processedCount = 0;

      for (const item of store.correctionRequests) {
        if (!uniqueIds.includes(item.id) || item.status !== "PENDING") continue;
        processedCount += 1;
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
      }

      if (processedCount === 0) {
        throw new ApiError(
          "Tidak ada pengajuan berstatus Menunggu (PENDING) yang dapat diproses.",
          400
        );
      }

      return {
        processedCount,
        dashboard: buildMemoryDashboard(),
      };
    }
    handlePrismaKnownError(error);
  }
}

export async function updateStudentCorrectionRequest(
  correctionId: string,
  studentId: string,
  input: {
    requestedScore: number;
    reason: string;
    evidenceFileName?: string | null;
    evidenceMimeType?: string | null;
    evidenceData?: string | null;
  }
): Promise<{
  correction: GradeCorrectionRequestDto;
  storageMode: StorageMode;
}> {
  const cleanReason = input.reason.trim();

  try {
    const existing = await prisma.gradeCorrectionRequest.findUnique({
      where: { id: correctionId },
      include: {
        student: { select: { id: true, name: true, nisn: true, major: true, gradesFinalized: true } },
      },
    });
    if (!existing) {
      throw new ApiError("Pengajuan pembetulan nilai tidak ditemukan.", 404);
    }
    if (existing.studentId !== studentId) {
      throw new ApiError("Anda tidak memiliki izin mengubah pengajuan ini.", 403);
    }
    if (existing.student.gradesFinalized) {
      throw new ApiError(
        "Nilai rapor Anda sudah difinalisasi dan dikunci. Hubungi Admin/Panitia jika perlu membuka kunci.",
        400
      );
    }
    if (existing.status === "APPROVED") {
      throw new ApiError(
        "Pengajuan yang sudah disetujui tidak dapat diubah lagi.",
        400
      );
    }

    const hasNewEvidence = Boolean(input.evidenceData && input.evidenceMimeType);
    if (!hasNewEvidence && !existing.evidenceData) {
      throw new ApiError(
        "Lampiran bukti scan rapor (PDF / JPG / PNG) wajib diunggah.",
        400
      );
    }

    const updated = await prisma.gradeCorrectionRequest.update({
      where: { id: correctionId },
      data: {
        requestedScore: input.requestedScore,
        reason: cleanReason,
        ...(hasNewEvidence
          ? {
              evidenceFileName: input.evidenceFileName ?? null,
              evidenceMimeType: input.evidenceMimeType ?? null,
              evidenceData: input.evidenceData ?? null,
            }
          : {}),
        status: "PENDING",
        reviewNote: null,
        reviewedBy: null,
        reviewedAt: null,
      },
      include: {
        student: { select: { name: true, nisn: true, major: true } },
      },
    });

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
        hasEvidence: Boolean(updated.evidenceData),
        evidenceFileName: updated.evidenceFileName ?? null,
        evidenceMimeType: updated.evidenceMimeType ?? null,
        status: updated.status as CorrectionStatus,
        reviewNote: updated.reviewNote,
        reviewedBy: updated.reviewedBy,
        reviewedAt: updated.reviewedAt ? updated.reviewedAt.toISOString() : null,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
      storageMode: "postgres",
    };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (isDatabaseUnavailableError(error)) {
      const store = getMemoryStore();
      const item = store.correctionRequests.find((c) => c.id === correctionId);
      if (!item) {
        throw new ApiError("Pengajuan pembetulan nilai tidak ditemukan.", 404);
      }
      if (item.studentId !== studentId) {
        throw new ApiError("Anda tidak memiliki izin mengubah pengajuan ini.", 403);
      }
      if (item.status === "APPROVED") {
        throw new ApiError(
          "Pengajuan yang sudah disetujui tidak dapat diubah lagi.",
          400
        );
      }
      const hasNewEvidence = Boolean(input.evidenceData && input.evidenceMimeType);
      if (!hasNewEvidence && !item.evidenceData) {
        throw new ApiError(
          "Lampiran bukti scan rapor (PDF / JPG / PNG) wajib diunggah.",
          400
        );
      }

      item.requestedScore = input.requestedScore;
      item.reason = cleanReason;
      if (hasNewEvidence) {
        item.evidenceFileName = input.evidenceFileName ?? null;
        item.evidenceMimeType = input.evidenceMimeType ?? null;
        item.evidenceData = input.evidenceData ?? null;
      }
      item.status = "PENDING";
      item.reviewNote = null;
      item.reviewedBy = null;
      item.reviewedAt = null;
      item.updatedAt = new Date().toISOString();

      return {
        correction: mapMemoryCorrectionDto(store, item),
        storageMode: "memory",
      };
    }
    handlePrismaKnownError(error);
  }
}


export async function reopenCorrectionRequestToPending(
  correctionId: string
): Promise<{
  correction: GradeCorrectionRequestDto;
  dashboard: DashboardPayload;
}> {
  try {
    const existing = await prisma.gradeCorrectionRequest.findUnique({
      where: { id: correctionId },
      include: {
        student: { select: { id: true, schoolId: true } },
      },
    });
    if (!existing) {
      throw new ApiError("Pengajuan pembetulan nilai tidak ditemukan.", 404);
    }
    if (existing.status === "PENDING") {
      throw new ApiError("Pengajuan ini sudah berstatus Menunggu.", 400);
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (existing.status === "APPROVED") {
        await tx.subjectGrade.upsert({
          where: {
            studentId_semester_subjectName: {
              studentId: existing.studentId,
              semester: existing.semester,
              subjectName: existing.subjectName,
            },
          },
          update: { score: existing.currentScore },
          create: {
            studentId: existing.studentId,
            semester: existing.semester,
            subjectName: existing.subjectName,
            score: existing.currentScore,
          },
        });
      }

      return tx.gradeCorrectionRequest.update({
        where: { id: correctionId },
        data: {
          status: "PENDING",
          reviewNote: null,
          reviewedBy: null,
          reviewedAt: null,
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
        hasEvidence: Boolean(updated.evidenceData),
        evidenceFileName: updated.evidenceFileName ?? null,
        evidenceMimeType: updated.evidenceMimeType ?? null,
        status: updated.status as CorrectionStatus,
        reviewNote: updated.reviewNote,
        reviewedBy: updated.reviewedBy,
        reviewedAt: null,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
      dashboard,
    };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (isDatabaseUnavailableError(error)) {
      const store = getMemoryStore();
      const item = store.correctionRequests.find((c) => c.id === correctionId);
      if (!item) {
        throw new ApiError("Pengajuan pembetulan nilai tidak ditemukan.", 404);
      }
      if (item.status === "PENDING") {
        throw new ApiError("Pengajuan ini sudah berstatus Menunggu.", 400);
      }
      if (item.status === "APPROVED") {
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
              score: item.currentScore,
            };
          }
        }
      }
      item.status = "PENDING";
      item.reviewNote = null;
      item.reviewedBy = null;
      item.reviewedAt = null;
      item.updatedAt = new Date().toISOString();

      return {
        correction: mapMemoryCorrectionDto(store, item),
        dashboard: buildMemoryDashboard(),
      };
    }
    handlePrismaKnownError(error);
  }
}


export type SnpmbAccountStatusValue =
  | "BELUM_DAFTAR"
  | "SUDAH_REGISTRASI"
  | "SIMPAN_PERMANEN";

export interface StudentSnpmbAccountDto {
  studentId: string;
  studentName: string;
  studentNisn: string;
  className: string | null;
  major: string;
  email: string;
  username: string;
  password: string;
  accountStatus: SnpmbAccountStatusValue;
  note: string;
  updatedAt: string | null;
}

export interface UpsertStudentSnpmbAccountInput {
  email: string;
  username?: string;
  password?: string;
  accountStatus: SnpmbAccountStatusValue;
  note?: string;
}

function normalizeSnpmbAccountStatus(
  raw: string | null | undefined
): SnpmbAccountStatusValue {
  if (raw === "SIMPAN_PERMANEN") return "SIMPAN_PERMANEN";
  if (raw === "SUDAH_REGISTRASI") return "SUDAH_REGISTRASI";
  return "BELUM_DAFTAR";
}

export async function getStudentSnpmbAccount(
  studentId: string
): Promise<StudentSnpmbAccountDto> {
  try {
    const student = await prisma.student.findUnique({
      where: { id: studentId },
      select: {
        id: true,
        name: true,
        nisn: true,
        className: true,
        major: true,
        snpmbEmail: true,
        snpmbUsername: true,
        snpmbPasswordEnc: true,
        snpmbAccountStatus: true,
        snpmbAccountNote: true,
        snpmbAccountUpdatedAt: true,
      },
    });
    if (!student) {
      throw new ApiError("Data siswa tidak ditemukan.", 404);
    }

    return {
      studentId: student.id,
      studentName: student.name,
      studentNisn: student.nisn,
      className: student.className,
      major: student.major,
      email: student.snpmbEmail ?? "",
      username: student.snpmbUsername ?? "",
      password: decryptVaultSecret(student.snpmbPasswordEnc) ?? "",
      accountStatus: normalizeSnpmbAccountStatus(student.snpmbAccountStatus),
      note: student.snpmbAccountNote ?? "",
      updatedAt: student.snpmbAccountUpdatedAt
        ? student.snpmbAccountUpdatedAt.toISOString()
        : null,
    };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (isDatabaseUnavailableError(error)) {
      const store = getMemoryStore();
      const student = store.students.find((s) => s.id === studentId);
      if (!student) {
        throw new ApiError("Data siswa tidak ditemukan.", 404);
      }
      return {
        studentId: student.id,
        studentName: student.name,
        studentNisn: student.nisn,
        className: student.className,
        major: student.major,
        email: student.snpmbEmail ?? "",
        username: student.snpmbUsername ?? "",
        password: decryptVaultSecret(student.snpmbPasswordEnc) ?? "",
        accountStatus: normalizeSnpmbAccountStatus(student.snpmbAccountStatus),
        note: student.snpmbAccountNote ?? "",
        updatedAt: student.snpmbAccountUpdatedAt ?? null,
      };
    }
    handlePrismaKnownError(error);
  }
}

export async function upsertStudentSnpmbAccount(
  studentId: string,
  input: UpsertStudentSnpmbAccountInput
): Promise<StudentSnpmbAccountDto> {
  const cleanEmail = input.email.trim();
  const cleanUsername = (input.username ?? "").trim();
  const cleanNote = (input.note ?? "").trim();
  const rawPassword = input.password ?? "";
  const now = new Date();

  try {
    const existing = await prisma.student.findUnique({
      where: { id: studentId },
      select: { id: true, snpmbPasswordEnc: true },
    });
    if (!existing) {
      throw new ApiError("Data siswa tidak ditemukan.", 404);
    }

    const nextPasswordEnc =
      rawPassword.length > 0
        ? encryptVaultSecret(rawPassword)
        : existing.snpmbPasswordEnc;

    const updated = await prisma.student.update({
      where: { id: studentId },
      data: {
        snpmbEmail: cleanEmail || null,
        snpmbUsername: cleanUsername || null,
        snpmbPasswordEnc: nextPasswordEnc ?? null,
        snpmbAccountStatus: input.accountStatus,
        snpmbAccountNote: cleanNote || null,
        snpmbAccountUpdatedAt: now,
      },
      select: {
        id: true,
        name: true,
        nisn: true,
        className: true,
        major: true,
        snpmbEmail: true,
        snpmbUsername: true,
        snpmbPasswordEnc: true,
        snpmbAccountStatus: true,
        snpmbAccountNote: true,
        snpmbAccountUpdatedAt: true,
      },
    });

    return {
      studentId: updated.id,
      studentName: updated.name,
      studentNisn: updated.nisn,
      className: updated.className,
      major: updated.major,
      email: updated.snpmbEmail ?? "",
      username: updated.snpmbUsername ?? "",
      password: decryptVaultSecret(updated.snpmbPasswordEnc) ?? "",
      accountStatus: normalizeSnpmbAccountStatus(updated.snpmbAccountStatus),
      note: updated.snpmbAccountNote ?? "",
      updatedAt: updated.snpmbAccountUpdatedAt
        ? updated.snpmbAccountUpdatedAt.toISOString()
        : null,
    };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (isDatabaseUnavailableError(error)) {
      const store = getMemoryStore();
      const student = store.students.find((s) => s.id === studentId);
      if (!student) {
        throw new ApiError("Data siswa tidak ditemukan.", 404);
      }
      student.snpmbEmail = cleanEmail || null;
      student.snpmbUsername = cleanUsername || null;
      if (rawPassword.length > 0) {
        student.snpmbPasswordEnc = encryptVaultSecret(rawPassword);
      }
      student.snpmbAccountStatus = input.accountStatus;
      student.snpmbAccountNote = cleanNote || null;
      student.snpmbAccountUpdatedAt = now.toISOString();

      return {
        studentId: student.id,
        studentName: student.name,
        studentNisn: student.nisn,
        className: student.className,
        major: student.major,
        email: student.snpmbEmail ?? "",
        username: student.snpmbUsername ?? "",
        password: decryptVaultSecret(student.snpmbPasswordEnc) ?? "",
        accountStatus: normalizeSnpmbAccountStatus(student.snpmbAccountStatus),
        note: student.snpmbAccountNote ?? "",
        updatedAt: student.snpmbAccountUpdatedAt ?? null,
      };
    }
    handlePrismaKnownError(error);
  }
}
