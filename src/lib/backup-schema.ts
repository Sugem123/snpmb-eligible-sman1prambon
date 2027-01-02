import { z } from "zod";

const isoDateString = z.string().min(1);
const nullableIsoDateString = z.string().nullable().optional();

export const backupSchoolSchema = z.object({
  id: z.string().min(1),
  npsn: z.string().min(1),
  name: z.string().min(1),
  accreditation: z.enum(["A", "B", "C"]),
  usesERapor: z.boolean(),
  totalGrade12: z.number().int().min(0),
  academicYear: z.string().min(1),
  useAchievementTieBreaker: z.boolean(),
  quotaMode: z.enum(["SCHOOL_WIDE", "PER_MAJOR"]),
  activeSemesters: z.union([z.literal(4), z.literal(5)]),
  showEligibilityToStudents: z.boolean().optional().default(false),
  subjectMapping: z.record(z.string(), z.string()).nullable().optional(),
  classPeminatanMapping: z.record(z.string(), z.string()).nullable().optional(),
});

export const backupStudentSchema = z.object({
  id: z.string().min(1),
  nisn: z.string().min(1),
  nis: z.string().nullable().optional(),
  name: z.string().min(1),
  parentName: z.string().nullable().optional(),
  className: z.string().nullable().optional(),
  major: z.string().min(1),
  hasValidNisn: z.boolean(),
  hasTkaScore: z.boolean(),
  sem1Avg: z.number().optional().default(0),
  sem2Avg: z.number().optional().default(0),
  sem3Avg: z.number().optional().default(0),
  sem4Avg: z.number().optional().default(0),
  sem5Avg: z.number().optional().default(0),
  overallAvg: z.number().optional().default(0),
  achievementPts: z.number().optional().default(0),
  rank: z.number().int().nullable().optional(),
  groupRank: z.number().int().nullable().optional(),
  status: z
    .enum(["ELIGIBLE", "NOT_ELIGIBLE", "INCOMPLETE_DATA", "DECLINED"])
    .optional()
    .default("INCOMPLETE_DATA"),
  eligibilityDecision: z
    .enum(["PENDING", "ACCEPTED", "DECLINED"])
    .optional()
    .default("PENDING"),
  decisionReason: z.string().nullable().optional(),
  decisionUpdatedAt: nullableIsoDateString,
  decisionUpdatedBy: z.string().nullable().optional(),
  manualEligibleOverride: z.boolean().optional().default(false),
  manualOverrideReason: z.string().nullable().optional(),
  manualOverrideBy: z.string().nullable().optional(),
  gradesFinalized: z.boolean().optional().default(false),
  gradesFinalizedAt: nullableIsoDateString,
  gradesFinalizedBy: z.string().nullable().optional(),
  universityChoice1Id: z.string().nullable().optional(),
  universityChoice1Name: z.string().nullable().optional(),
  universityChoice1Program: z.string().nullable().optional(),
  universityChoice2Id: z.string().nullable().optional(),
  universityChoice2Name: z.string().nullable().optional(),
  universityChoice2Program: z.string().nullable().optional(),
  snpmbEmail: z.string().nullable().optional(),
  snpmbUsername: z.string().nullable().optional(),
  snpmbPasswordEnc: z.string().nullable().optional(),
  snpmbAccountStatus: z.string().nullable().optional(),
  snpmbAccountNote: z.string().nullable().optional(),
  snpmbAccountUpdatedAt: nullableIsoDateString,
  createdAt: nullableIsoDateString,
  updatedAt: nullableIsoDateString,
});

export const backupSubjectGradeSchema = z.object({
  id: z.string().min(1),
  studentId: z.string().min(1),
  semester: z.number().int().min(1).max(6),
  subjectName: z.string().min(1),
  score: z.number().min(0).max(100),
});

export const backupAchievementSchema = z.object({
  id: z.string().min(1),
  studentId: z.string().min(1),
  title: z.string().min(1),
  level: z.string().min(1),
  points: z.number().min(0),
});

export const backupCorrectionRequestSchema = z.object({
  id: z.string().min(1),
  studentId: z.string().min(1),
  semester: z.number().int().min(1).max(6),
  subjectName: z.string().min(1),
  currentScore: z.number().min(0).max(100),
  requestedScore: z.number().min(0).max(100),
  reason: z.string(),
  evidenceFileName: z.string().nullable().optional(),
  evidenceMimeType: z.string().nullable().optional(),
  evidenceData: z.string().nullable().optional(),
  status: z.enum(["PENDING", "APPROVED", "REJECTED"]),
  reviewNote: z.string().nullable().optional(),
  reviewedBy: z.string().nullable().optional(),
  reviewedAt: nullableIsoDateString,
  createdAt: nullableIsoDateString,
  updatedAt: nullableIsoDateString,
});

export const backupDeclineRequestSchema = z.object({
  id: z.string().min(1),
  studentId: z.string().min(1),
  reason: z.string(),
  status: z.enum(["PENDING", "APPROVED", "REJECTED"]),
  reviewNote: z.string().nullable().optional(),
  reviewedBy: z.string().nullable().optional(),
  reviewedAt: nullableIsoDateString,
  createdAt: nullableIsoDateString,
  updatedAt: nullableIsoDateString,
});

export const backupUserSchema = z.object({
  id: z.string().min(1),
  username: z.string().min(1),
  passwordHash: z.string().min(1),
  name: z.string().min(1),
  role: z.enum(["ADMIN", "PANITIA", "SISWA"]),
  isActive: z.boolean(),
  studentId: z.string().nullable().optional(),
  createdAt: nullableIsoDateString,
  updatedAt: nullableIsoDateString,
});

export const systemBackupSchema = z.object({
  format: z.literal("snpmb-eligible-backup"),
  version: z.literal(1),
  exportedAt: isoDateString,
  exportedBy: z.string().min(1),
  counts: z
    .object({
      students: z.number().int().min(0),
      subjectGrades: z.number().int().min(0),
      achievements: z.number().int().min(0),
      correctionRequests: z.number().int().min(0),
      declineRequests: z.number().int().min(0),
      users: z.number().int().min(0),
    })
    .optional(),
  data: z.object({
    school: backupSchoolSchema,
    students: z.array(backupStudentSchema),
    subjectGrades: z.array(backupSubjectGradeSchema),
    achievements: z.array(backupAchievementSchema),
    correctionRequests: z.array(backupCorrectionRequestSchema),
    declineRequests: z.array(backupDeclineRequestSchema),
    users: z.array(backupUserSchema),
  }),
});

export type ValidatedSystemBackup = z.infer<typeof systemBackupSchema>;
