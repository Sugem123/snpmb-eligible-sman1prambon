import {
  isValidNisnFormat,
  type RankedStudent,
  type SubjectGradeInput,
} from "./eligibility";

export type CsvFormat = "LONG" | "WIDE" | "SUMMARY" | "UNKNOWN";

export interface ParsedCsvStudent {
  nisn: string;
  name: string;
  major: string;
  hasValidNisn: boolean;
  hasTkaScore: boolean;
  subjectGrades: SubjectGradeInput[];
  achievementPoints?: number;
}

export interface CsvParseResult {
  format: CsvFormat;
  students: ParsedCsvStudent[];
  errors: string[];
  rowCount: number;
}

function normalizeHeader(header: string): string {
  return header
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}

function detectDelimiter(headerLine: string): "," | ";" {
  let commaCount = 0;
  let semiCount = 0;
  let inQuotes = false;

  for (let i = 0; i < headerLine.length; i++) {
    const ch = headerLine[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes) {
      if (ch === ",") commaCount++;
      if (ch === ";") semiCount++;
    }
  }

  return semiCount > commaCount ? ";" : ",";
}

/**
 * RFC-4180 compliant CSV tokenizer supporting quoted fields, escaped quotes,
 * CRLF/LF line endings, and comma or semicolon delimiters.
 */
export function parseCsvRows(csvText: string): string[][] {
  const cleaned = csvText.replace(/^\uFEFF/, "").trim();
  if (!cleaned) return [];

  const firstNewline = cleaned.search(/\r?\n/);
  const firstLine = firstNewline === -1 ? cleaned : cleaned.slice(0, firstNewline);
  const delimiter = detectDelimiter(firstLine);

  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = "";
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        currentRow.push(currentField.trim());
        currentField = "";
      } else if (ch === "\r" && next === "\n") {
        currentRow.push(currentField.trim());
        if (currentRow.some((cell) => cell.length > 0)) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentField = "";
        i++;
      } else if (ch === "\n" || ch === "\r") {
        currentRow.push(currentField.trim());
        if (currentRow.some((cell) => cell.length > 0)) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentField = "";
      } else {
        currentField += ch;
      }
    }
  }

  currentRow.push(currentField.trim());
  if (currentRow.some((cell) => cell.length > 0)) {
    rows.push(currentRow);
  }

  return rows;
}

const META_COLUMNS = new Set([
  "nisn",
  "nama",
  "nama_siswa",
  "name",
  "peminatan",
  "jurusan",
  "major",
  "semester",
  "sem",
  "tka",
  "has_tka",
  "status_tka",
  "prestasi",
  "poin_prestasi",
  "achievement_points",
  "nisn_valid",
  "has_valid_nisn",
]);

function findHeaderIndex(normalized: string[], aliases: string[]): number {
  return normalized.findIndex((h) => aliases.includes(h));
}

export function detectCsvFormat(headers: string[]): CsvFormat {
  const norm = headers.map(normalizeHeader);

  const hasNisn = findHeaderIndex(norm, ["nisn"]) !== -1;
  const hasName = findHeaderIndex(norm, ["nama", "nama_siswa", "name"]) !== -1;
  if (!hasNisn || !hasName) {
    return "UNKNOWN";
  }

  const hasSemester = findHeaderIndex(norm, ["semester", "sem"]) !== -1;
  const hasSubject =
    findHeaderIndex(norm, ["mata_pelajaran", "mapel", "subject", "subject_name"]) !==
    -1;
  const hasScore = findHeaderIndex(norm, ["nilai", "score", "angka"]) !== -1;

  if (hasSemester && hasSubject && hasScore) {
    return "LONG";
  }

  const hasSummaryCols =
    findHeaderIndex(norm, ["s1", "sem1", "semester_1"]) !== -1 &&
    findHeaderIndex(norm, ["s2", "sem2", "semester_2"]) !== -1 &&
    findHeaderIndex(norm, ["s3", "sem3", "semester_3"]) !== -1 &&
    findHeaderIndex(norm, ["s4", "sem4", "semester_4"]) !== -1 &&
    findHeaderIndex(norm, ["s5", "sem5", "semester_5"]) !== -1;

  if (hasSummaryCols) {
    return "SUMMARY";
  }

  if (hasSemester) {
    const subjectColumns = norm.filter((col) => col.length > 0 && !META_COLUMNS.has(col));
    if (subjectColumns.length > 0) {
      return "WIDE";
    }
  }

  return "UNKNOWN";
}

function parseNumberCell(raw: string | undefined): number | null {
  if (!raw) return null;
  const normalized = raw.trim().replace(",", ".");
  if (!normalized) return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseBooleanCell(raw: string | undefined, defaultValue = true): boolean {
  if (!raw || !raw.trim()) return defaultValue;
  const v = raw.trim().toLowerCase();
  if (["0", "false", "tidak", "no", "n", "belum", "invalid"].includes(v)) {
    return false;
  }
  if (["1", "true", "ya", "yes", "y", "ada", "valid", "lengkap"].includes(v)) {
    return true;
  }
  return defaultValue;
}

function parseSemesterCell(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/^s(em(ester)?)?\s*/i, "");
  const num = Number(cleaned);
  if (Number.isInteger(num) && num >= 1 && num <= 5) {
    return num;
  }
  return null;
}

export function parseGradesCsv(csvText: string): CsvParseResult {
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) {
    return {
      format: "UNKNOWN",
      students: [],
      errors: [
        "File CSV kosong atau hanya berisi baris header tanpa data siswa.",
      ],
      rowCount: 0,
    };
  }

  const rawHeaders = rows[0];
  const normHeaders = rawHeaders.map(normalizeHeader);
  const format = detectCsvFormat(rawHeaders);

  if (format === "UNKNOWN") {
    return {
      format: "UNKNOWN",
      students: [],
      errors: [
        "Format CSV tidak dikenali. Gunakan salah satu format resmi: Long (nisn,nama,peminatan,semester,mata_pelajaran,nilai), Wide (nisn,nama,peminatan,semester,Matematika,...), atau Summary (nisn,nama,peminatan,s1,s2,s3,s4,s5,prestasi,tka).",
      ],
      rowCount: rows.length - 1,
    };
  }

  const errors: string[] = [];
  const studentMap = new Map<string, ParsedCsvStudent>();

  const idxNisn = findHeaderIndex(normHeaders, ["nisn"]);
  const idxName = findHeaderIndex(normHeaders, ["nama", "nama_siswa", "name"]);
  const idxMajor = findHeaderIndex(normHeaders, ["peminatan", "jurusan", "major"]);
  const idxTka = findHeaderIndex(normHeaders, ["tka", "has_tka", "status_tka"]);
  const idxValidNisn = findHeaderIndex(normHeaders, ["nisn_valid", "has_valid_nisn"]);
  const idxPrestasi = findHeaderIndex(normHeaders, [
    "prestasi",
    "poin_prestasi",
    "achievement_points",
  ]);

  const ensureStudent = (row: string[], lineNum: number): ParsedCsvStudent | null => {
    const nisn = (row[idxNisn] ?? "").trim();
    const name = (row[idxName] ?? "").trim();
    const major = (idxMajor !== -1 ? row[idxMajor] : "")?.trim() || "MIPA";

    if (!nisn || !name) {
      errors.push(`Baris ${lineNum}: NISN dan Nama siswa wajib diisi.`);
      return null;
    }

    const existing = studentMap.get(nisn);
    if (existing) {
      if (idxTka !== -1 && row[idxTka]) {
        existing.hasTkaScore = parseBooleanCell(row[idxTka], existing.hasTkaScore);
      }
      if (idxValidNisn !== -1 && row[idxValidNisn]) {
        existing.hasValidNisn = parseBooleanCell(
          row[idxValidNisn],
          existing.hasValidNisn
        );
      }
      return existing;
    }

    const hasValidNisn =
      idxValidNisn !== -1 && row[idxValidNisn]
        ? parseBooleanCell(row[idxValidNisn], isValidNisnFormat(nisn))
        : isValidNisnFormat(nisn);

    const hasTkaScore =
      idxTka !== -1 ? parseBooleanCell(row[idxTka], true) : true;

    const student: ParsedCsvStudent = {
      nisn,
      name,
      major,
      hasValidNisn,
      hasTkaScore,
      subjectGrades: [],
    };

    if (idxPrestasi !== -1 && row[idxPrestasi]) {
      const pts = parseNumberCell(row[idxPrestasi]);
      if (pts !== null && pts >= 0) {
        student.achievementPoints = pts;
      }
    }

    studentMap.set(nisn, student);
    return student;
  };

  if (format === "LONG") {
    const idxSemester = findHeaderIndex(normHeaders, ["semester", "sem"]);
    const idxSubject = findHeaderIndex(normHeaders, [
      "mata_pelajaran",
      "mapel",
      "subject",
      "subject_name",
    ]);
    const idxScore = findHeaderIndex(normHeaders, ["nilai", "score", "angka"]);

    for (let r = 1; r < rows.length; r++) {
      const row = rows[r];
      const lineNum = r + 1;
      const student = ensureStudent(row, lineNum);
      if (!student) continue;

      const semester = parseSemesterCell(row[idxSemester]);
      const subjectName = (row[idxSubject] ?? "").trim();
      const score = parseNumberCell(row[idxScore]);

      if (semester === null) {
        errors.push(`Baris ${lineNum}: Semester harus berupa angka 1 s.d. 5.`);
        continue;
      }
      if (!subjectName) {
        errors.push(`Baris ${lineNum}: Nama mata pelajaran wajib diisi.`);
        continue;
      }
      if (score === null || score < 0 || score > 100) {
        errors.push(
          `Baris ${lineNum}: Nilai mata pelajaran "${subjectName}" harus di antara 0-100.`
        );
        continue;
      }

      upsertStudentGrade(student.subjectGrades, { semester, subjectName, score });
    }
  } else if (format === "WIDE") {
    const idxSemester = findHeaderIndex(normHeaders, ["semester", "sem"]);
    const subjectIndices: { index: number; subjectName: string }[] = [];

    for (let c = 0; c < rawHeaders.length; c++) {
      const norm = normHeaders[c];
      if (norm && !META_COLUMNS.has(norm)) {
        subjectIndices.push({ index: c, subjectName: rawHeaders[c].trim() });
      }
    }

    for (let r = 1; r < rows.length; r++) {
      const row = rows[r];
      const lineNum = r + 1;
      const student = ensureStudent(row, lineNum);
      if (!student) continue;

      const semester = parseSemesterCell(row[idxSemester]);
      if (semester === null) {
        errors.push(`Baris ${lineNum}: Semester harus berupa angka 1 s.d. 5.`);
        continue;
      }

      for (const { index, subjectName } of subjectIndices) {
        const rawVal = row[index];
        if (!rawVal || !rawVal.trim()) continue;
        const score = parseNumberCell(rawVal);
        if (score === null || score < 0 || score > 100) {
          errors.push(
            `Baris ${lineNum}: Nilai "${subjectName}" tidak valid (harus 0-100).`
          );
          continue;
        }
        upsertStudentGrade(student.subjectGrades, {
          semester,
          subjectName,
          score,
        });
      }
    }
  } else if (format === "SUMMARY") {
    const semIndices = [
      findHeaderIndex(normHeaders, ["s1", "sem1", "semester_1"]),
      findHeaderIndex(normHeaders, ["s2", "sem2", "semester_2"]),
      findHeaderIndex(normHeaders, ["s3", "sem3", "semester_3"]),
      findHeaderIndex(normHeaders, ["s4", "sem4", "semester_4"]),
      findHeaderIndex(normHeaders, ["s5", "sem5", "semester_5"]),
    ];

    for (let r = 1; r < rows.length; r++) {
      const row = rows[r];
      const lineNum = r + 1;
      const student = ensureStudent(row, lineNum);
      if (!student) continue;

      for (let sem = 1; sem <= 5; sem++) {
        const rawVal = row[semIndices[sem - 1]];
        if (!rawVal || !rawVal.trim()) continue;
        const score = parseNumberCell(rawVal);
        if (score === null || score < 0 || score > 100) {
          errors.push(
            `Baris ${lineNum}: Nilai rata-rata Semester ${sem} harus di antara 0-100.`
          );
          continue;
        }
        if (score > 0) {
          upsertStudentGrade(student.subjectGrades, {
            semester: sem,
            subjectName: "Rata-rata Rapor",
            score,
          });
        }
      }
    }
  }

  return {
    format,
    students: Array.from(studentMap.values()),
    errors,
    rowCount: rows.length - 1,
  };
}

function upsertStudentGrade(
  grades: SubjectGradeInput[],
  incoming: SubjectGradeInput
): void {
  const existingIdx = grades.findIndex(
    (g) =>
      g.semester === incoming.semester &&
      g.subjectName.toLowerCase() === incoming.subjectName.toLowerCase()
  );
  if (existingIdx !== -1) {
    grades[existingIdx] = incoming;
  } else {
    grades.push(incoming);
  }
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateTemplateCsv(format: "LONG" | "WIDE" | "SUMMARY"): string {
  if (format === "LONG") {
    return [
      "nisn,nama,peminatan,semester,mata_pelajaran,nilai",
      "0081234561,Raka Pradipta Wijaya,MIPA,1,Matematika,92",
      "0081234561,Raka Pradipta Wijaya,MIPA,1,Bahasa Indonesia,89",
      "0081234561,Raka Pradipta Wijaya,MIPA,1,Bahasa Inggris,91",
      "0081234561,Raka Pradipta Wijaya,MIPA,2,Matematika,93",
      "0081234561,Raka Pradipta Wijaya,MIPA,3,Matematika,94",
      "0081234561,Raka Pradipta Wijaya,MIPA,4,Matematika,95",
      "0081234561,Raka Pradipta Wijaya,MIPA,5,Matematika,96",
    ].join("\n");
  }

  if (format === "WIDE") {
    return [
      "nisn,nama,peminatan,semester,Matematika,Bahasa Indonesia,Bahasa Inggris,Fisika,Kimia,Biologi",
      "0081234562,Nabila Putri Rahmawati,MIPA,1,90,88,91,89,87,90",
      "0081234562,Nabila Putri Rahmawati,MIPA,2,91,89,92,90,88,91",
      "0081234562,Nabila Putri Rahmawati,MIPA,3,92,90,92,91,89,92",
      "0081234562,Nabila Putri Rahmawati,MIPA,4,93,91,93,92,90,93",
      "0081234562,Nabila Putri Rahmawati,MIPA,5,94,92,94,93,91,94",
    ].join("\n");
  }

  return [
    "nisn,nama,peminatan,s1,s2,s3,s4,s5,prestasi,tka",
    "0081234563,Dimas Aditya Pratama,IPS,88.5,89.2,90.1,91.0,92.4,25,Ya",
    "0081234564,Siti Aisyah Kartika,MIPA,90.0,90.5,91.2,91.8,92.5,15,Ya",
  ].join("\n");
}

export type EligibleCsvStudent = RankedStudent & {
  universityChoice1Name?: string | null;
  universityChoice1Program?: string | null;
  universityChoice2Name?: string | null;
  universityChoice2Program?: string | null;
};

export function generateEligiblePdssCsv(
  students: EligibleCsvStudent[],
  schoolName: string,
  npsn: string
): string {
  const headers = [
    "Peringkat",
    "NISN",
    "Nama Siswa",
    "Peminatan",
    "Rerata S1",
    "Rerata S2",
    "Rerata S3",
    "Rerata S4",
    "Rerata S5",
    "Rerata Total",
    "Poin Prestasi",
    "Tren Nilai",
    "Status",
    "NPSN",
    "Sekolah",
    "Pilihan PTN 1",
    "Prodi Pilihan 1",
    "Pilihan PTN 2",
    "Prodi Pilihan 2",
  ];

  const eligibleOnly = students
    .filter((s) => s.status === "ELIGIBLE")
    .sort((a, b) => (a.rank ?? 9999) - (b.rank ?? 9999));

  const lines = [headers.join(",")];

  for (const s of eligibleOnly) {
    lines.push(
      [
        s.rank ?? "",
        s.nisn,
        s.name,
        s.major,
        s.semesters[0].toFixed(2),
        s.semesters[1].toFixed(2),
        s.semesters[2].toFixed(2),
        s.semesters[3].toFixed(2),
        s.semesters[4].toFixed(2),
        s.averageScore.toFixed(2),
        s.achievementPoints.toFixed(2),
        (s.trendSlope >= 0 ? "+" : "") + s.trendSlope.toFixed(2),
        "ELIGIBLE",
        npsn,
        schoolName,
        s.universityChoice1Name ?? "",
        s.universityChoice1Program ?? "",
        s.universityChoice2Name ?? "",
        s.universityChoice2Program ?? "",
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }

  return lines.join("\n");
}
