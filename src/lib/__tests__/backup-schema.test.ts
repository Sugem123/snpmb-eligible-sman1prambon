import { describe, expect, it } from "vitest";
import { systemBackupSchema } from "../backup-schema";

describe("systemBackupSchema", () => {
  it("accepts a valid SNPMB backup payload", () => {
    const sample = {
      format: "snpmb-eligible-backup",
      version: 1,
      exportedAt: "2026-12-25T03:00:00.000Z",
      exportedBy: "Admin Sekolah",
      counts: {
        students: 1,
        subjectGrades: 1,
        achievements: 0,
        correctionRequests: 0,
        declineRequests: 0,
        users: 1,
      },
      data: {
        school: {
          id: "sch-1",
          npsn: "20538321",
          name: "SMAN 1 Prambon",
          accreditation: "A",
          usesERapor: true,
          totalGrade12: 350,
          academicYear: "2025/2026",
          useAchievementTieBreaker: true,
          quotaMode: "PER_MAJOR",
          activeSemesters: 5,
          subjectMapping: { BIN: "Bahasa Indonesia" },
          classPeminatanMapping: { "XII 1": "Peminatan 1" },
        },
        students: [
          {
            id: "stu-1",
            nisn: "0086820475",
            nis: "12345",
            name: "Budi Santoso",
            parentName: null,
            className: "XII 1",
            major: "Peminatan 1",
            hasValidNisn: true,
            hasTkaScore: true,
          },
        ],
        subjectGrades: [
          {
            id: "sg-1",
            studentId: "stu-1",
            semester: 1,
            subjectName: "Matematika",
            score: 90,
          },
        ],
        achievements: [],
        correctionRequests: [],
        declineRequests: [],
        users: [
          {
            id: "usr-1",
            username: "admin",
            passwordHash: "scrypt$abc$def",
            name: "Admin Sekolah",
            role: "ADMIN",
            isActive: true,
            studentId: null,
          },
        ],
      },
    };

    const parsed = systemBackupSchema.safeParse(sample);
    expect(parsed.success).toBe(true);
  });

  it("rejects invalid format or version", () => {
    const parsed = systemBackupSchema.safeParse({
      format: "other-app",
      version: 99,
      data: {},
    });
    expect(parsed.success).toBe(false);
  });
});
