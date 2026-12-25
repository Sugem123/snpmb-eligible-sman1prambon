import type {
  Accreditation,
  AchievementInput,
  EligibilityDecision,
  QuotaMode,
  SubjectGradeInput,
} from "./eligibility";
import type { UserRole } from "./auth";
import { findUniversityByCode } from "./universities";

export type CorrectionStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface SeedSchoolData {
  npsn: string;
  name: string;
  accreditation: Accreditation;
  usesERapor: boolean;
  totalGrade12: number;
  academicYear: string;
  useAchievementTieBreaker: boolean;
  quotaMode: QuotaMode;
  activeSemesters: 4 | 5;
  showEligibilityToStudents?: boolean;
}

export interface SeedStudentData {
  nisn: string;
  nis?: string | null;
  name: string;
  parentName?: string | null;
  className?: string | null;
  major: string;
  hasValidNisn: boolean;
  hasTkaScore: boolean;
  eligibilityDecision?: EligibilityDecision;
  decisionReason?: string | null;
  decisionUpdatedBy?: string | null;
  universityChoice1Id?: string | null;
  universityChoice1Name?: string | null;
  universityChoice1Program?: string | null;
  universityChoice2Id?: string | null;
  universityChoice2Name?: string | null;
  universityChoice2Program?: string | null;
  subjectGrades: SubjectGradeInput[];
  achievements: AchievementInput[];
}

export interface SeedStaffUserData {
  username: string;
  password: string;
  name: string;
  role: Extract<UserRole, "ADMIN" | "PANITIA">;
}

export interface SeedCorrectionRequestData {
  studentNisn: string;
  semester: number;
  subjectName: string;
  currentScore: number;
  requestedScore: number;
  reason: string;
  status: CorrectionStatus;
  reviewNote: string | null;
  reviewedBy: string | null;
}

export const DEFAULT_STUDENT_PASSWORD = "siswa123";

export const DEFAULT_STAFF_USERS_SEED: SeedStaffUserData[] = [
  {
    username: "admin",
    password: "admin123",
    name: "Administrator Sekolah",
    role: "ADMIN",
  },
  {
    username: "panitia",
    password: "panitia123",
    name: "Ketua Panitia SNBP",
    role: "PANITIA",
  },
];

export const DEFAULT_SCHOOL_SEED: SeedSchoolData = {
  npsn: "20538326",
  name: "SMA Negeri 1 Prambon Nganjuk",
  accreditation: "A",
  usesERapor: false,
  totalGrade12: 18,
  academicYear: "2025/2026",
  useAchievementTieBreaker: true,
  quotaMode: "PER_MAJOR",
  activeSemesters: 5,
  showEligibilityToStudents: false,
};

const CORE_SUBJECTS = [
  "Matematika",
  "Bahasa Indonesia",
  "Bahasa Inggris",
  "Pendidikan Pancasila",
  "Sejarah",
] as const;

const MIPA_SUBJECTS = ["Fisika", "Kimia", "Biologi"] as const;
const IPS_SUBJECTS = ["Ekonomi", "Geografi", "Sosiologi"] as const;

// Zero-sum offsets across 8 subjects so semester average equals the exact target
const SUBJECT_OFFSETS = [-2, -1, 0, 1, 2, -1, 0, 1] as const;

function buildSubjectGrades(
  major: "MIPA" | "IPS",
  semesterTargets: (number | null)[]
): SubjectGradeInput[] {
  const subjects = [
    ...CORE_SUBJECTS,
    ...(major === "MIPA" ? MIPA_SUBJECTS : IPS_SUBJECTS),
  ];
  const grades: SubjectGradeInput[] = [];

  semesterTargets.forEach((target, idx) => {
    if (target === null) return;
    const semester = idx + 1;
    subjects.forEach((subjectName, sIdx) => {
      const score = Math.min(100, Math.max(60, target + SUBJECT_OFFSETS[sIdx]));
      grades.push({
        semester,
        subjectName,
        score,
      });
    });
  });

  return grades;
}

function buildUniversityChoices(
  code1: string | null,
  program1: string | null,
  code2: string | null,
  program2: string | null
) {
  const u1 = findUniversityByCode(code1);
  const u2 = findUniversityByCode(code2);
  return {
    universityChoice1Id: u1?.id ?? null,
    universityChoice1Name: u1?.name ?? null,
    universityChoice1Program: u1 ? program1 : null,
    universityChoice2Id: u2?.id ?? null,
    universityChoice2Name: u2?.name ?? null,
    universityChoice2Program: u2 ? program2 : null,
  };
}

export const DEFAULT_STUDENTS_SEED: SeedStudentData[] = [
  // 1. Peminatan 1 - Eligible (Sudah Terima)
  {
    nisn: "0071234501",
    nis: "12401",
    name: "Alya Kirana Putri",
    parentName: "Budi Santoso",
    className: "XII 1",
    major: "Peminatan 1",
    hasValidNisn: true,
    hasTkaScore: true,
    eligibilityDecision: "ACCEPTED",
    decisionReason: "Surat pernyataan kesediaan mengikuti SNBP telah diterima.",
    decisionUpdatedBy: "Ketua Panitia SNBP",
    ...buildUniversityChoices("ITB", "Sekolah Teknik Elektro dan Informatika", "UI", "Ilmu Komputer"),
    subjectGrades: buildSubjectGrades("MIPA", [92, 93, 94, 95, 96]),
    achievements: [
      { title: "Medali Emas OSN Matematika", level: "Nasional", points: 30 },
      { title: "Juara 1 Karya Ilmiah Remaja", level: "Provinsi", points: 20 },
    ],
  },
  // 2. Peminatan 1 - Eligible (Sudah Terima)
  {
    nisn: "0071234502",
    nis: "12402",
    name: "Bagas Mahendra Kusuma",
    parentName: "Hendra Kusuma",
    className: "XII 2",
    major: "Peminatan 1",
    hasValidNisn: true,
    hasTkaScore: true,
    eligibilityDecision: "ACCEPTED",
    decisionReason: "Konfirmasi mengikuti jalur SNBP.",
    decisionUpdatedBy: "Ketua Panitia SNBP",
    ...buildUniversityChoices("UI", "Kedokteran", "UGM", "Kedokteran"),
    subjectGrades: buildSubjectGrades("MIPA", [91, 92, 93, 94, 95]),
    achievements: [
      { title: "Medali Perak OSN Fisika", level: "Nasional", points: 25 },
      { title: "Juara 2 Debat Bahasa Inggris", level: "Provinsi", points: 15 },
    ],
  },
  // 3. Peminatan 3 - Eligible (Exact tie 92.00 with #4, menang tie-breaker prestasi top 3 = 55)
  {
    nisn: "0071234503",
    nis: "12403",
    name: "Citra Dewi Lestari",
    parentName: "Slamet Widodo",
    className: "XII 7",
    major: "Peminatan 3",
    hasValidNisn: true,
    hasTkaScore: true,
    ...buildUniversityChoices("UI", "Ilmu Ekonomi", "UGM", "Akuntansi"),
    subjectGrades: buildSubjectGrades("IPS", [90, 91, 92, 93, 94]),
    achievements: [
      { title: "Juara 1 Olimpiade Ekonomi", level: "Nasional", points: 25 },
      { title: "Juara 1 Lomba Esai Kebangsaan", level: "Provinsi", points: 18 },
      { title: "Juara 2 Debat Bahasa Indonesia", level: "Provinsi", points: 12 },
      { title: "Juara 1 Cerdas Cermat", level: "Kabupaten", points: 8 },
    ],
  },
  // 4. Peminatan 1 - Eligible (Exact tie 92.00 with #3, poin prestasi = 30)
  {
    nisn: "0071234504",
    nis: "12404",
    name: "Daffa Ramadhan Pratama",
    parentName: "Agus Pratama",
    className: "XII 3",
    major: "Peminatan 1",
    hasValidNisn: true,
    hasTkaScore: true,
    ...buildUniversityChoices("ITS", "Teknik Informatika", "UNDIP", "Teknik Sipil"),
    subjectGrades: buildSubjectGrades("MIPA", [90, 91, 92, 93, 94]),
    achievements: [
      { title: "Juara 2 OSN Kimia", level: "Provinsi", points: 18 },
      { title: "Juara 1 Robotika Pelajar", level: "Kabupaten", points: 12 },
    ],
  },
  // 5. Peminatan 2 - Eligible
  {
    nisn: "0071234505",
    nis: "12405",
    name: "Eka Rahmawati Salsabila",
    parentName: "Sutrisno",
    className: "XII 4",
    major: "Peminatan 2",
    hasValidNisn: true,
    hasTkaScore: true,
    ...buildUniversityChoices("UGM", "Farmasi", "UNAIR", "Farmasi"),
    subjectGrades: buildSubjectGrades("MIPA", [89, 90, 91, 93, 94]),
    achievements: [
      { title: "Juara 1 OSN Biologi", level: "Provinsi", points: 20 },
    ],
  },
  // 6. Peminatan 3 - Eligible
  {
    nisn: "0071234506",
    nis: "12406",
    name: "Farhan Nugroho Wibowo",
    parentName: "Eko Wibowo",
    className: "XII 8",
    major: "Peminatan 3",
    hasValidNisn: true,
    hasTkaScore: true,
    ...buildUniversityChoices("UNPAD", "Ilmu Hukum", "UNDIP", "Hukum"),
    subjectGrades: buildSubjectGrades("IPS", [89, 90, 91, 92, 93]),
    achievements: [
      { title: "Juara 2 Olimpiade Geografi", level: "Provinsi", points: 16 },
      { title: "Juara 1 Jurnalistik Pelajar", level: "Kabupaten", points: 10 },
    ],
  },
  // 7. Peminatan 2 - Eligible
  {
    nisn: "0071234507",
    nis: "12407",
    name: "Gita Savitri Handayani",
    parentName: "Bambang Handoyo",
    className: "XII 5",
    major: "Peminatan 2",
    hasValidNisn: true,
    hasTkaScore: true,
    ...buildUniversityChoices("IPB", "Statistika dan Sains Data", "UB", "Statistika"),
    subjectGrades: buildSubjectGrades("MIPA", [88, 89, 90, 91, 92]),
    achievements: [
      { title: "Juara 1 Lomba Penelitian Remaja", level: "Kabupaten", points: 12 },
    ],
  },
  // 8. Peminatan 2 - Eligible (Exact tie 89.00 & 15 pts with #9, menang tren +4.00 vs +2.00)
  {
    nisn: "0071234508",
    nis: "12408",
    name: "Hafidz Akbar Maulana",
    parentName: "Ahmad Maulana",
    className: "XII 6",
    major: "Peminatan 2",
    hasValidNisn: true,
    hasTkaScore: true,
    ...buildUniversityChoices("ITS", "Sistem Informasi", "UB", "Teknik Informatika"),
    subjectGrades: buildSubjectGrades("MIPA", [87, 88, 89, 90, 91]),
    achievements: [
      { title: "Juara 2 OSN Informatika", level: "Provinsi", points: 15 },
    ],
  },
  // 9. Peminatan 4 - Eligible
  {
    nisn: "0071234509",
    nis: "12409",
    name: "Intan Permata Sari",
    parentName: "Darmawan",
    className: "XII 9",
    major: "Peminatan 4",
    hasValidNisn: true,
    hasTkaScore: true,
    ...buildUniversityChoices("UNPAD", "Manajemen", "UPI", "Manajemen"),
    subjectGrades: buildSubjectGrades("IPS", [88, 88.5, 89, 89.5, 90]),
    achievements: [
      { title: "Juara 2 Festival Seni Tari", level: "Provinsi", points: 15 },
    ],
  },
  // 10. Peminatan 1 - Cadangan
  {
    nisn: "0071234510",
    nis: "12410",
    name: "Joko Santoso Putra",
    parentName: "Suparman",
    className: "XII 1",
    major: "Peminatan 1",
    hasValidNisn: true,
    hasTkaScore: true,
    ...buildUniversityChoices("UNDIP", "Teknik Mesin", "UNNES", "Teknik Mesin"),
    subjectGrades: buildSubjectGrades("MIPA", [86, 87, 88, 89, 90]),
    achievements: [
      { title: "Juara 3 OSN Matematika", level: "Kabupaten", points: 10 },
    ],
  },
  // 11. Peminatan 4 - Eligible / Cadangan
  {
    nisn: "0071234511",
    nis: "12411",
    name: "Kayla Azzahra Putri",
    parentName: "Suryanto",
    className: "XII 10",
    major: "Peminatan 4",
    hasValidNisn: true,
    hasTkaScore: true,
    ...buildUniversityChoices("UNAIR", "Ilmu Komunikasi", "UNJ", "Ilmu Komunikasi"),
    subjectGrades: buildSubjectGrades("IPS", [86, 86.5, 87, 88, 89]),
    achievements: [
      { title: "Juara 2 Lomba Pidato", level: "Kabupaten", points: 8 },
    ],
  },
  // 12. Peminatan 2 - Cadangan
  {
    nisn: "0071234512",
    nis: "12412",
    name: "Lutfi Hakim Firmansyah",
    parentName: "Firmansyah",
    className: "XII 4",
    major: "Peminatan 2",
    hasValidNisn: true,
    hasTkaScore: true,
    ...buildUniversityChoices("UB", "Teknik Sipil", "UNHAS", "Teknik Sipil"),
    subjectGrades: buildSubjectGrades("MIPA", [85, 86, 86.5, 87, 88]),
    achievements: [],
  },
  // 13. Peminatan 3 - Cadangan
  {
    nisn: "0071234513",
    nis: "12413",
    name: "Mutiara Nabila Khairunnisa",
    parentName: "M. Khairul",
    className: "XII 7",
    major: "Peminatan 3",
    hasValidNisn: true,
    hasTkaScore: true,
    ...buildUniversityChoices("UPI", "Psikologi", "UNJ", "Psikologi"),
    subjectGrades: buildSubjectGrades("IPS", [84, 85, 86, 86.5, 87.5]),
    achievements: [
      { title: "Juara 3 Lomba Karya Tulis", level: "Kabupaten", points: 6 },
    ],
  },
  // 14. Peminatan 1 - Cadangan
  {
    nisn: "0071234514",
    nis: "12414",
    name: "Naufal Rizky Ramadhan",
    parentName: "Wahyu Hidayat",
    className: "XII 2",
    major: "Peminatan 1",
    hasValidNisn: true,
    hasTkaScore: true,
    ...buildUniversityChoices("IPB", "Agronomi dan Hortikultura", null, null),
    subjectGrades: buildSubjectGrades("MIPA", [83, 84, 85, 85.5, 86.5]),
    achievements: [],
  },
  // 15. Peminatan 4 - Cadangan
  {
    nisn: "0071234515",
    nis: "12415",
    name: "Olivia Prameswari Dewi",
    parentName: "Sugiarto",
    className: "XII 9",
    major: "Peminatan 4",
    hasValidNisn: true,
    hasTkaScore: true,
    ...buildUniversityChoices("UNHAS", "Akuntansi", null, null),
    subjectGrades: buildSubjectGrades("IPS", [82, 83, 84, 84.5, 85.5]),
    achievements: [],
  },
  // 16. Perlu Verifikasi (INCOMPLETE_DATA) - Nilai TKA belum ada
  {
    nisn: "0071234516",
    nis: "12416",
    name: "Pandu Wijaya Kusuma",
    parentName: "Joko Wijaya",
    className: "XII 3",
    major: "Peminatan 1",
    hasValidNisn: true,
    hasTkaScore: false,
    subjectGrades: buildSubjectGrades("MIPA", [91, 91.5, 92, 92.5, 93]),
    achievements: [
      { title: "Juara 1 OSN Astronomi", level: "Provinsi", points: 20 },
    ],
  },
  // 17. Perlu Verifikasi (INCOMPLETE_DATA) - Nilai Semester 5 belum diinput
  {
    nisn: "0071234517",
    nis: "12417",
    name: "Qori Aulia Rahman",
    parentName: "Abdul Rahman",
    className: "XII 8",
    major: "Peminatan 3",
    hasValidNisn: true,
    hasTkaScore: true,
    subjectGrades: buildSubjectGrades("IPS", [88, 89, 90, 91, null]),
    achievements: [
      { title: "Juara 2 Olimpiade Sosiologi", level: "Kabupaten", points: 10 },
    ],
  },
  // 18. Perlu Verifikasi (INCOMPLETE_DATA) - NISN tidak valid (kurang dari 8 digit)
  {
    nisn: "007912",
    nis: "12418",
    name: "Reza Mahendra Saputra",
    parentName: "Taufik Saputra",
    className: "XII 10",
    major: "Peminatan 4",
    hasValidNisn: false,
    hasTkaScore: true,
    subjectGrades: buildSubjectGrades("MIPA", [87, 88, 89, 90, 91]),
    achievements: [],
  },
];

export const DEFAULT_CORRECTION_REQUESTS_SEED: SeedCorrectionRequestData[] = [
  {
    studentNisn: "0071234510",
    semester: 5,
    subjectName: "Matematika",
    currentScore: 88,
    requestedScore: 95,
    reason:
      "Pada rapor fisik Semester 5 nilai Matematika tertulis 95, mohon pembetulan karena salah ketik saat rekap e-Rapor.",
    status: "PENDING",
    reviewNote: null,
    reviewedBy: null,
  },
  {
    studentNisn: "0071234501",
    semester: 4,
    subjectName: "Fisika",
    currentScore: 92,
    requestedScore: 94,
    reason:
      "Nilai Fisika Semester 4 pada leger wali kelas adalah 94 setelah perbaikan praktikum.",
    status: "APPROVED",
    reviewNote: "Terverifikasi sesuai leger rapor asli Semester 4.",
    reviewedBy: "Ketua Panitia SNBP",
  },
];
