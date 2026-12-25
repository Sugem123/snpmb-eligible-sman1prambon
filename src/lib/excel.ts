import * as XLSX from "xlsx";
import { isValidNisnFormat, type SubjectGradeInput } from "./eligibility";

export const MAPEL_CODE_MAP: Readonly<Record<string, string>> = {
  // Agama
  PAI: "Pendidikan Agama Islam dan Budi Pekerti",
  PAIDBP: "Pendidikan Agama Islam dan Budi Pekerti",
  PABP: "Pendidikan Agama dan Budi Pekerti",
  PAK: "Pendidikan Agama Kristen",
  PAKT: "Pendidikan Agama Katolik",
  PAH: "Pendidikan Agama Hindu",
  PAB: "Pendidikan Agama Buddha",
  PAKH: "Pendidikan Agama Khonghucu",
  // Umum / Wajib
  PP: "Pendidikan Pancasila",
  PKN: "Pendidikan Pancasila",
  PPKN: "Pendidikan Pancasila",
  BIN: "Bahasa Indonesia",
  BIND: "Bahasa Indonesia",
  BI: "Bahasa Indonesia",
  BIG: "Bahasa Inggris",
  BING: "Bahasa Inggris",
  MU: "Matematika Umum",
  MTK: "Matematika Umum",
  MAT: "Matematika Umum",
  SEJ: "Sejarah",
  SEJI: "Sejarah Indonesia",
  PJOK: "Pendidikan Jasmani, Olahraga, dan Kesehatan",
  PENJAS: "Pendidikan Jasmani, Olahraga, dan Kesehatan",
  SDB: "Seni dan Budaya",
  SBK: "Seni dan Budaya",
  SENI: "Seni Budaya",
  SR: "Seni Rupa",
  SM: "Seni Musik",
  ST: "Seni Tari",
  STE: "Seni Teater",
  // Muatan Lokal & Bahasa Asing
  MLBD: "Muatan Lokal Bahasa Daerah",
  BD: "Bahasa Daerah",
  BJW: "Bahasa Jawa",
  BJAWA: "Bahasa Jawa",
  BAR: "Bahasa Arab",
  BJP: "Bahasa Jepang",
  BJR: "Bahasa Jerman",
  BPR: "Bahasa Perancis",
  BMN: "Bahasa Mandarin",
  // Pilihan / Peminatan
  "MTL/BITL/STL": "Matematika / Bahasa Inggris / Sejarah Tingkat Lanjut",
  MTL: "Matematika Tingkat Lanjut",
  MTKTL: "Matematika Tingkat Lanjut",
  BITL: "Bahasa Inggris Tingkat Lanjut",
  STL: "Sejarah Tingkat Lanjut",
  INF: "Informatika",
  TIK: "Informatika",
  BIO: "Biologi",
  KIM: "Kimia",
  FIS: "Fisika",
  GEO: "Geografi",
  SOS: "Sosiologi",
  EKO: "Ekonomi",
  ANT: "Antropologi",
  PDK: "Prakarya dan Kewirausahaan",
  PKWU: "Prakarya dan Kewirausahaan",
  PRK: "Prakarya dan Kewirausahaan",
  PRAKARYA: "Prakarya dan Kewirausahaan",
  // Terpadu & Lainnya
  IPA: "Ilmu Pengetahuan Alam (Terpadu)",
  IPS: "Ilmu Pengetahuan Sosial (Terpadu)",
  BK: "Bimbingan Konseling",
};

export const DEFAULT_CLASS_TO_PEMINATAN: Readonly<Record<string, string>> = {
  "XII 1": "Peminatan 1",
  "XII 2": "Peminatan 1",
  "XII 3": "Peminatan 1",
  "XII 4": "Peminatan 2",
  "XII 5": "Peminatan 2",
  "XII 6": "Peminatan 2",
  "XII 7": "Peminatan 3",
  "XII 8": "Peminatan 3",
  "XII 9": "Peminatan 4",
  "XII 10": "Peminatan 4",
};

function normalizeClassName(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[-_./]+/g, " ")
    .replace(/\s+/g, " ");
}

export function resolvePeminatanFromClass(
  className: string,
  customMapping?: Record<string, string>
): string {
  const norm = normalizeClassName(className);
  if (!norm) return "Peminatan 1";

  if (customMapping) {
    for (const [k, v] of Object.entries(customMapping)) {
      if (normalizeClassName(k) === norm && v.trim()) {
        return v.trim();
      }
    }
  }

  for (const [k, v] of Object.entries(DEFAULT_CLASS_TO_PEMINATAN)) {
    if (normalizeClassName(k) === norm) {
      return v;
    }
  }

  // Fallback pattern: extract trailing class number (e.g. "XII-1" / "12 4" / "XII MIPA 2")
  const match = norm.match(/\b(\d{1,2})\s*$/);
  if (match) {
    const num = Number(match[1]);
    if (num >= 1 && num <= 3) return "Peminatan 1";
    if (num >= 4 && num <= 6) return "Peminatan 2";
    if (num >= 7 && num <= 8) return "Peminatan 3";
    if (num >= 9 && num <= 12) return "Peminatan 4";
  }

  return "Peminatan 1";
}

function cleanIdCell(value: unknown, padNisn = false): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number" && Number.isFinite(value)) {
    const str = Math.trunc(value).toString();
    if (padNisn && str.length >= 8 && str.length < 10) {
      return str.padStart(10, "0");
    }
    return str;
  }
  const str = String(value).trim().replace(/^'+/, "");
  if (padNisn && /^\d{8,9}$/.test(str)) {
    return str.padStart(10, "0");
  }
  return str;
}

function cleanTextCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).replace(/\s+/g, " ").trim();
}

function parseNumericScore(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  const str = String(value).trim().replace(",", ".");
  if (!str) return null;
  const num = Number(str);
  return Number.isFinite(num) ? num : null;
}

function normalizeHeaderCell(value: unknown): string {
  return cleanTextCell(value).toUpperCase().replace(/\s+/g, " ");
}

export interface ParsedStudentExcelRow {
  nisn: string;
  nis: string | null;
  name: string;
  parentName: string | null;
  className: string | null;
  major: string;
  hasValidNisn: boolean;
}

export interface ParseStudentsExcelResult {
  students: ParsedStudentExcelRow[];
  errors: string[];
  rowCount: number;
}

export interface ParseStudentsExcelOptions {
  classMapping?: Record<string, string>;
}

export function parseStudentsExcel(
  buffer: ArrayBuffer | Uint8Array,
  options?: ParseStudentsExcelOptions
): ParseStudentsExcelResult {
  const wb = XLSX.read(buffer, { type: "array", raw: true });
  const errors: string[] = [];

  // Scan all non-empty sheets to find the one containing a valid NISN + NAMA header
  let rows: unknown[][] = [];
  let headerRowIdx = -1;
  let colName = -1;
  let colNisn = -1;
  let colNis = -1;
  let colParent = -1;
  let colFather = -1;
  let colMother = -1;
  let colGuardian = -1;
  let colClass = -1;
  let colMajor = -1;

  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName];
    if (!ws || !ws["!ref"]) continue;

    const sheetRows = XLSX.utils.sheet_to_json<unknown[]>(ws, {
      header: 1,
      defval: "",
      raw: true,
    });

    const scanLimit = Math.min(sheetRows.length, 15);
    for (let r = 0; r < scanLimit; r++) {
      const row = sheetRows[r];
      if (!Array.isArray(row)) continue;
      const norm = row.map(normalizeHeaderCell);

      const idxNisn = norm.findIndex((h) => h === "NISN" || h.includes("NISN"));
      const idxName = norm.findIndex(
        (h) =>
          h === "NAMA" ||
          h === "NAMA LENGKAP" ||
          h === "NAMA SISWA" ||
          h === "NAMA PESERTA DIDIK" ||
          h === "NAME"
      );

      if (idxNisn !== -1 && idxName !== -1) {
        rows = sheetRows;
        headerRowIdx = r;
        colNisn = idxNisn;
        colName = idxName;
        colNis = norm.findIndex(
          (h) =>
            h === "NIS" ||
            h === "NO INDUK" ||
            h === "NO. INDUK" ||
            h === "NOMOR INDUK"
        );
        colParent = norm.findIndex(
          (h) =>
            (h.includes("ORANG TUA") || h.includes("ORTU")) &&
            !h.includes("ALAMAT") &&
            !h.includes("TELEPON") &&
            !h.includes("TELP") &&
            !h.includes("HP") &&
            !h.includes("PEKERJAAN")
        );
        colFather = norm.findIndex(
          (h) =>
            h.includes("AYAH") &&
            !h.includes("PEKERJAAN") &&
            !h.includes("ALAMAT") &&
            !h.includes("TELEPON")
        );
        colMother = norm.findIndex(
          (h) =>
            h.includes("IBU") &&
            !h.includes("PEKERJAAN") &&
            !h.includes("ALAMAT") &&
            !h.includes("TELEPON")
        );
        colGuardian = norm.findIndex(
          (h) =>
            h.includes("WALI") &&
            !h.includes("PEKERJAAN") &&
            !h.includes("ALAMAT") &&
            !h.includes("TELEPON")
        );
        colClass = norm.findIndex(
          (h) => h === "KELAS" || h === "ROMBEL" || h === "CLASS"
        );
        colMajor = norm.findIndex(
          (h) =>
            h === "PEMINATAN" ||
            h === "JURUSAN" ||
            h === "MAJOR" ||
            h === "KELOMPOK"
        );
        break;
      }
    }

    if (headerRowIdx !== -1) break;
  }

  if (headerRowIdx === -1) {
    return {
      students: [],
      errors: [
        "Header tabel tidak dikenali. Pastikan terdapat kolom NAMA dan NISN pada 15 baris pertama.",
      ],
      rowCount: 0,
    };
  }

  // Detect if workbook contains mixed grades (X, XI, XII); if so, auto-filter to Kelas XII only
  let hasGrade12 = false;
  let hasLowerGrade = false;
  if (colClass !== -1) {
    for (let r = headerRowIdx + 1; r < rows.length; r++) {
      const row = rows[r];
      if (!Array.isArray(row)) continue;
      const cls = normalizeClassName(cleanTextCell(row[colClass]));
      if (!cls) continue;
      if (/^(XII|12)\b/.test(cls)) {
        hasGrade12 = true;
      } else if (/^(X|XI|10|11)\b/.test(cls)) {
        hasLowerGrade = true;
      }
    }
  }
  const filterToGrade12 = hasGrade12 && hasLowerGrade;

  const studentMap = new Map<string, ParsedStudentExcelRow>();
  let processedRows = 0;

  for (let r = headerRowIdx + 1; r < rows.length; r++) {
    const row = rows[r];
    if (!Array.isArray(row)) continue;

    const name = cleanTextCell(row[colName]);
    const nisn = cleanIdCell(row[colNisn], true);

    if (!name && !nisn) continue;
    if (name.toUpperCase().startsWith("KETERANGAN")) break;

    const rawClassName =
      colClass !== -1 ? cleanTextCell(row[colClass]) || null : null;
    const normalizedClass = rawClassName ? normalizeClassName(rawClassName) : null;

    if (filterToGrade12 && normalizedClass && !/^(XII|12)\b/.test(normalizedClass)) {
      continue;
    }

    processedRows += 1;

    if (!nisn || !name) {
      errors.push(`Baris ${r + 1}: Nama dan NISN wajib diisi.`);
      continue;
    }

    const nis = colNis !== -1 ? cleanIdCell(row[colNis], false) || null : null;
    const directParent =
      colParent !== -1 ? cleanTextCell(row[colParent]) : "";
    const fatherName =
      colFather !== -1 ? cleanTextCell(row[colFather]) : "";
    const motherName =
      colMother !== -1 ? cleanTextCell(row[colMother]) : "";
    const guardianName =
      colGuardian !== -1 ? cleanTextCell(row[colGuardian]) : "";
    const parentName =
      directParent || fatherName || motherName || guardianName || null;

    const className = normalizedClass;
    const explicitMajor =
      colMajor !== -1 ? cleanTextCell(row[colMajor]) : "";

    const major =
      explicitMajor ||
      (className
        ? resolvePeminatanFromClass(className, options?.classMapping)
        : "Peminatan 1");

    studentMap.set(nisn, {
      nisn,
      nis,
      name,
      parentName,
      className,
      major,
      hasValidNisn: isValidNisnFormat(nisn),
    });
  }

  return {
    students: Array.from(studentMap.values()),
    errors,
    rowCount: processedRows,
  };
}

export interface ParsedLedgerStudent {
  nisn: string;
  nis: string | null;
  name: string;
  className: string | null;
  major: string;
  hasValidNisn: boolean;
  subjectGrades: SubjectGradeInput[];
}

export interface DetectedLedgerSheet {
  sheetName: string;
  semester: number;
  studentCount: number;
  subjectCount: number;
}

export interface DetectedPeminatanGroup {
  peminatan: string;
  classes: string[];
  distinctiveSubjects: string[];
  studentCount: number;
}

export interface ParseLedgerExcelResult {
  detectedSheets: DetectedLedgerSheet[];
  detectedPeminatanGroups: DetectedPeminatanGroup[];
  detectedClassMapping: Record<string, string>;
  students: ParsedLedgerStudent[];
  errors: string[];
  totalGrades: number;
}

export interface ParseLedgerOptions {
  classMapping?: Record<string, string>;
  subjectMapping?: Record<string, string>;
  semesterOverride?: number;
  autoDetectPeminatan?: boolean;
}

function detectSemesterFromSheetName(sheetName: string): number | null {
  const norm = sheetName.trim().toUpperCase();
  if (
    norm.includes("HAPUS") ||
    norm.includes("DELETED") ||
    norm.includes("KETERANGAN")
  ) {
    return null;
  }
  const match = norm.match(/^(?:SEMESTER|SEM|SMT|S)\s*[-_.]?\s*([1-5])\b/);
  if (match) {
    return Number(match[1]);
  }
  return null;
}

function isStopColumnHeader(text: string): boolean {
  const upper = text.toUpperCase();
  return (
    upper.includes("KETIDAKHADIRAN") ||
    upper.includes("EKSTRA") ||
    upper.includes("EKSKUL") ||
    upper === "SAKIT" ||
    upper === "IZIN" ||
    upper === "ALPA" ||
    upper === "ALPHA" ||
    upper === "S" ||
    upper === "I" ||
    upper === "A" ||
    upper.includes("JUMLAH") ||
    upper.includes("RATA") ||
    upper.includes("PERINGKAT") ||
    upper.includes("RANKING")
  );
}

function resolveCombinedTlSubjectForClass(
  subjectName: string,
  className: string | null,
  semester: number
): string {
  if (
    semester < 3 ||
    subjectName !== MAPEL_CODE_MAP["MTL/BITL/STL"] ||
    !className
  ) {
    return subjectName;
  }
  const norm = normalizeClassName(className);
  const match = norm.match(/\b(\d{1,2})\s*$/);
  if (!match) return subjectName;
  const num = Number(match[1]);
  if (num >= 1 && num <= 6) return "Matematika Tingkat Lanjut";
  if (num >= 7 && num <= 8) return "Bahasa Inggris Tingkat Lanjut";
  if (num >= 9 && num <= 12) return "Sejarah Tingkat Lanjut";
  return subjectName;
}

export function mapSubjectCode(
  rawCode: string,
  customSubjectMap?: Record<string, string>
): string {
  const cleaned = rawCode.trim().toUpperCase().replace(/\s+/g, " ");
  const compactSlash = cleaned.replace(/\s*\/\s*/g, "/");

  if (customSubjectMap) {
    for (const [k, v] of Object.entries(customSubjectMap)) {
      const normKey = k.trim().toUpperCase().replace(/\s+/g, " ");
      const normKeySlash = normKey.replace(/\s*\/\s*/g, "/");
      if ((normKey === cleaned || normKeySlash === compactSlash) && v.trim()) {
        return v.trim();
      }
    }
  }

  if (MAPEL_CODE_MAP[cleaned]) {
    return MAPEL_CODE_MAP[cleaned];
  }
  if (MAPEL_CODE_MAP[compactSlash]) {
    return MAPEL_CODE_MAP[compactSlash];
  }
  return rawCode.trim();
}

function extractClassSortOrder(className: string): number {
  const match = className.match(/(\d+)\s*$/);
  return match ? Number(match[1]) : 9999;
}

export function detectClassPeminatanBySubjectPattern(
  students: ParsedLedgerStudent[]
): {
  groups: DetectedPeminatanGroup[];
  classMapping: Record<string, string>;
} {
  // Gather per-class SEM 3-5 subject counts
  const byClass = new Map<
    string,
    { studentCount: number; sem35StudentCount: number; subjectCounts: Map<string, number> }
  >();

  for (const s of students) {
    if (!s.className) continue;
    const cls = normalizeClassName(s.className);
    if (!cls) continue;

    let entry = byClass.get(cls);
    if (!entry) {
      entry = { studentCount: 0, sem35StudentCount: 0, subjectCounts: new Map() };
      byClass.set(cls, entry);
    }
    entry.studentCount += 1;

    const sem35Subjects = new Set<string>();
    for (const g of s.subjectGrades) {
      if (g.semester >= 3) {
        sem35Subjects.add(g.subjectName);
      }
    }
    if (sem35Subjects.size > 0) {
      entry.sem35StudentCount += 1;
      for (const subj of sem35Subjects) {
        entry.subjectCounts.set(subj, (entry.subjectCounts.get(subj) ?? 0) + 1);
      }
    }
  }

  // Filter classes that actually have SEM 3-5 grades
  const classActiveSubjects = new Map<string, Set<string>>();
  for (const [cls, info] of byClass.entries()) {
    if (info.sem35StudentCount === 0) continue;
    const threshold = info.sem35StudentCount * 0.5;
    const active = new Set<string>();
    for (const [subj, cnt] of info.subjectCounts.entries()) {
      if (cnt > threshold) {
        active.add(subj);
      }
    }
    if (active.size > 0) {
      classActiveSubjects.set(cls, active);
    }
  }

  if (classActiveSubjects.size === 0) {
    return { groups: [], classMapping: {} };
  }

  // Find subjects common to ALL classes (wajib/umum) so distinctiveSubjects highlights peminatan subjects
  const allClassSets = Array.from(classActiveSubjects.values());
  const commonSubjects = new Set<string>();
  for (const subj of allClassSets[0]) {
    if (allClassSets.every((set) => set.has(subj))) {
      commonSubjects.add(subj);
    }
  }

  // Group classes sharing the exact same subject signature
  const signatureBuckets = new Map<
    string,
    { classes: string[]; distinctiveSubjects: string[]; studentCount: number }
  >();

  for (const [cls, active] of classActiveSubjects.entries()) {
    const distinctive = Array.from(active)
      .filter((s) => !commonSubjects.has(s))
      .sort((a, b) => a.localeCompare(b));
    const signatureKey =
      distinctive.length > 0
        ? distinctive.join(" | ")
        : Array.from(active)
            .sort((a, b) => a.localeCompare(b))
            .join(" | ");

    let bucket = signatureBuckets.get(signatureKey);
    if (!bucket) {
      bucket = {
        classes: [],
        distinctiveSubjects: distinctive,
        studentCount: 0,
      };
      signatureBuckets.set(signatureKey, bucket);
    }
    bucket.classes.push(cls);
    bucket.studentCount += byClass.get(cls)?.studentCount ?? 0;
  }

  // Sort classes within each bucket numerically, and sort buckets by lowest class number
  const sortedBuckets = Array.from(signatureBuckets.values())
    .map((b) => ({
      ...b,
      classes: [...b.classes].sort(
        (a, bName) =>
          extractClassSortOrder(a) - extractClassSortOrder(bName) ||
          a.localeCompare(bName)
      ),
    }))
    .sort((a, b) => {
      const aMin = extractClassSortOrder(a.classes[0] ?? "");
      const bMin = extractClassSortOrder(b.classes[0] ?? "");
      return aMin - bMin || (a.classes[0] ?? "").localeCompare(b.classes[0] ?? "");
    });

  const groups: DetectedPeminatanGroup[] = [];
  const classMapping: Record<string, string> = {};

  sortedBuckets.forEach((bucket, idx) => {
    const peminatan = `Peminatan ${idx + 1}`;
    groups.push({
      peminatan,
      classes: bucket.classes,
      distinctiveSubjects: bucket.distinctiveSubjects,
      studentCount: bucket.studentCount,
    });
    for (const cls of bucket.classes) {
      classMapping[cls] = peminatan;
    }
  });

  return { groups, classMapping };
}

export function parseERaporLedgerExcel(
  buffer: ArrayBuffer | Uint8Array,
  options?: ParseLedgerOptions
): ParseLedgerExcelResult {
  const wb = XLSX.read(buffer, { type: "array", raw: true });
  const errors: string[] = [];
  const detectedSheets: DetectedLedgerSheet[] = [];
  const studentMap = new Map<string, ParsedLedgerStudent>();
  let totalGrades = 0;

  const candidateSheets: { sheetName: string; semester: number }[] = [];

  for (const sheetName of wb.SheetNames) {
    const detectedSem = detectSemesterFromSheetName(sheetName);
    if (detectedSem !== null) {
      candidateSheets.push({ sheetName, semester: detectedSem });
    }
  }

  // If no sheet matched SEM 1..5, allow explicit semesterOverride on first sheet
  if (
    candidateSheets.length === 0 &&
    options?.semesterOverride &&
    options.semesterOverride >= 1 &&
    options.semesterOverride <= 5 &&
    wb.SheetNames.length > 0
  ) {
    candidateSheets.push({
      sheetName: wb.SheetNames[0],
      semester: options.semesterOverride,
    });
  }

  if (candidateSheets.length === 0) {
    return {
      detectedSheets: [],
      detectedPeminatanGroups: [],
      detectedClassMapping: {},
      students: [],
      errors: [
        "Tidak ditemukan sheet semester (SEM 1 s.d. SEM 5) pada file Excel. Pastikan nama sheet menggunakan format SEM 1, SEM 2, SEM 3, SEM 4, atau SEM 5.",
      ],
      totalGrades: 0,
    };
  }

  for (const { sheetName, semester } of candidateSheets) {
    const ws = wb.Sheets[sheetName];
    if (!ws || !ws["!ref"]) continue;

    const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, {
      header: 1,
      defval: "",
      raw: true,
    });

    // Find header row with NISN & NAMA
    let headerRowIdx = -1;
    let colClass = -1;
    let colName = -1;
    let colNisn = -1;
    let colNis = -1;

    const scanLimit = Math.min(rows.length, 12);
    for (let r = 0; r < scanLimit; r++) {
      const row = rows[r];
      if (!Array.isArray(row)) continue;
      const norm = row.map(normalizeHeaderCell);

      const idxNisn = norm.findIndex((h) => h === "NISN" || h.includes("NISN"));
      const idxName = norm.findIndex(
        (h) =>
          h === "NAMA SISWA" ||
          h === "NAMA" ||
          h === "NAMA PESERTA DIDIK" ||
          h === "NAME"
      );

      if (idxNisn !== -1 && idxName !== -1) {
        headerRowIdx = r;
        colNisn = idxNisn;
        colName = idxName;
        colClass = norm.findIndex(
          (h) => h === "KELAS" || h === "ROMBEL" || h === "CLASS"
        );
        colNis = norm.findIndex((h) => h === "NIS" || h === "NO INDUK");
        break;
      }
    }

    if (headerRowIdx === -1) {
      errors.push(
        `Sheet "${sheetName}": Header NISN & NAMA SISWA tidak ditemukan.`
      );
      continue;
    }

    const headerRow = rows[headerRowIdx] ?? [];
    const subHeaderRow = rows[headerRowIdx + 1] ?? [];

    // Determine whether subHeaderRow contains subject codes (e.g. PAIDBP, PP, BIN, ...)
    const metaMaxCol = Math.max(colClass, colName, colNisn, colNis);
    let subjectStartCol = metaMaxCol + 1;
    // Also skip optional L/P or JK column right after NIS/NISN
    const nextHeaderNorm = normalizeHeaderCell(headerRow[subjectStartCol]);
    if (["L/P", "JK", "JENIS KELAMIN", "GENDER"].includes(nextHeaderNorm)) {
      subjectStartCol += 1;
    }

    // Check if subHeaderRow has non-empty non-numeric labels in subject area
    let subHeaderHasLabels = false;
    const maxCols = Math.max(headerRow.length, subHeaderRow.length);
    for (let c = subjectStartCol; c < maxCols; c++) {
      const subText = cleanTextCell(subHeaderRow[c]);
      if (subText && parseNumericScore(subText) === null) {
        subHeaderHasLabels = true;
        break;
      }
    }

    const dataStartRowIdx = subHeaderHasLabels
      ? headerRowIdx + 2
      : headerRowIdx + 1;

    const subjectCols: { colIndex: number; subjectName: string }[] = [];
    for (let c = subjectStartCol; c < maxCols; c++) {
      const topLabel = cleanTextCell(headerRow[c]);
      const subLabel = subHeaderHasLabels ? cleanTextCell(subHeaderRow[c]) : "";

      if (
        (topLabel && isStopColumnHeader(topLabel)) ||
        (subLabel && isStopColumnHeader(subLabel))
      ) {
        break;
      }

      const rawCode = subLabel || topLabel;
      if (!rawCode) continue;

      subjectCols.push({
        colIndex: c,
        subjectName: mapSubjectCode(rawCode, options?.subjectMapping),
      });
    }

    if (subjectCols.length === 0) {
      errors.push(
        `Sheet "${sheetName}": Tidak ditemukan kolom mata pelajaran.`
      );
      continue;
    }

    let sheetStudentCount = 0;

    for (let r = dataStartRowIdx; r < rows.length; r++) {
      const row = rows[r];
      if (!Array.isArray(row)) continue;

      const firstCellsText = [row[0], row[1], row[colName]]
        .map(cleanTextCell)
        .join(" ")
        .toUpperCase();

      if (firstCellsText.includes("KETERANGAN MAPEL")) {
        break;
      }

      const name = cleanTextCell(row[colName]);
      const nisn = cleanIdCell(row[colNisn], true);

      if (!name && !nisn) continue;
      if (!nisn || !name) {
        continue;
      }

      const nis = colNis !== -1 ? cleanIdCell(row[colNis], false) || null : null;
      const className =
        colClass !== -1 ? cleanTextCell(row[colClass]) || null : null;

      let student = studentMap.get(nisn);
      if (!student) {
        const major = className
          ? resolvePeminatanFromClass(className, options?.classMapping)
          : "Peminatan 1";
        student = {
          nisn,
          nis,
          name,
          className,
          major,
          hasValidNisn: isValidNisnFormat(nisn),
          subjectGrades: [],
        };
        studentMap.set(nisn, student);
      } else {
        if (className) {
          student.className = className;
          student.major = resolvePeminatanFromClass(
            className,
            options?.classMapping
          );
        }
        if (nis && !student.nis) {
          student.nis = nis;
        }
      }

      let foundAnyGradeInRow = false;
      for (const { colIndex, subjectName: rawSubjectName } of subjectCols) {
        const score = parseNumericScore(row[colIndex]);
        if (score === null || score <= 0 || score > 100) continue;

        const subjectName = resolveCombinedTlSubjectForClass(
          rawSubjectName,
          className,
          semester
        );

        foundAnyGradeInRow = true;
        const existingIdx = student.subjectGrades.findIndex(
          (g) =>
            g.semester === semester &&
            g.subjectName.toLowerCase() === subjectName.toLowerCase()
        );
        if (existingIdx !== -1) {
          student.subjectGrades[existingIdx] = {
            semester,
            subjectName,
            score,
          };
        } else {
          student.subjectGrades.push({
            semester,
            subjectName,
            score,
          });
          totalGrades += 1;
        }
      }

      if (foundAnyGradeInRow) {
        sheetStudentCount += 1;
      }
    }

    detectedSheets.push({
      sheetName,
      semester,
      studentCount: sheetStudentCount,
      subjectCount: subjectCols.length,
    });
  }

  const students = Array.from(studentMap.values());
  const shouldAutoDetect = options?.autoDetectPeminatan !== false;
  const { groups: detectedPeminatanGroups, classMapping: detectedClassMapping } =
    shouldAutoDetect
      ? detectClassPeminatanBySubjectPattern(students)
      : { groups: [], classMapping: {} };

  if (shouldAutoDetect && Object.keys(detectedClassMapping).length > 0) {
    // Explicit custom classMapping (if provided) takes precedence over auto-detected mapping
    const combinedMapping: Record<string, string> = {
      ...detectedClassMapping,
      ...(options?.classMapping ?? {}),
    };
    for (const student of students) {
      if (student.className) {
        student.major = resolvePeminatanFromClass(
          student.className,
          combinedMapping
        );
      }
    }
  }

  return {
    detectedSheets,
    detectedPeminatanGroups,
    detectedClassMapping,
    students,
    errors,
    totalGrades,
  };
}

export function generateStudentsTemplateXlsx(): Uint8Array {
  const rows: (string | number)[][] = [
    ["NO", "NAMA", "NISN", "NIS", "ORANG TUA", "KELAS", "PEMINATAN"],
    [
      1,
      "Alya Kirana Putri",
      "0081234501",
      "12401",
      "Budi Santoso",
      "XII 1",
      "Peminatan 1",
    ],
    [
      2,
      "Bagas Mahendra Kusuma",
      "0081234502",
      "12402",
      "Hendra Kusuma",
      "XII 4",
      "Peminatan 2",
    ],
    [
      3,
      "Citra Dewi Lestari",
      "0081234503",
      "12403",
      "Slamet Widodo",
      "XII 7",
      "Peminatan 3",
    ],
    [
      4,
      "Daffa Ramadhan Pratama",
      "0081234504",
      "12404",
      "Agus Pratama",
      "XII 9",
      "Peminatan 4",
    ],
  ];

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws["!cols"] = [
    { wch: 5 },
    { wch: 28 },
    { wch: 15 },
    { wch: 10 },
    { wch: 24 },
    { wch: 10 },
    { wch: 15 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, "DATA SISWA");
  const out = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
  return new Uint8Array(out);
}

export function generateERaporLedgerTemplateXlsx(): Uint8Array {
  const wb = XLSX.utils.book_new();

  const sem12Codes = [
    "PAIDBP",
    "PP",
    "BIN",
    "BIG",
    "MU",
    "SEJ",
    "PJOK",
    "SDB",
    "MLBD",
    "IPA",
    "IPS",
    "INF",
  ];
  const sem35Codes = [
    "PAIDBP",
    "PP",
    "BIN",
    "BIG",
    "MU",
    "SEJ",
    "PJOK",
    "SDB",
    "MLBD",
    "MTL",
    "INF",
    "BIO",
    "KIM",
    "FIS",
    "GEO",
    "SOS",
    "EKO",
    "PKWU",
  ];

  for (let sem = 1; sem <= 5; sem++) {
    const codes = sem <= 2 ? sem12Codes : sem35Codes;
    const headerRow4 = [
      "NO",
      "KELAS",
      "NAMA SISWA",
      "NISN",
      "NIS",
      "NILAI MATA PELAJARAN",
      ...new Array<string>(codes.length - 1).fill(""),
      "Ketidakhadiran",
      "",
      "",
    ];
    const headerRow5 = [
      "",
      "",
      "",
      "",
      "",
      ...codes,
      "Sakit",
      "Izin",
      "Alpa",
    ];

    const sampleRows =
      sem <= 2
        ? [
            [
              1,
              "XII 1",
              "Alya Kirana Putri",
              "0081234501",
              "12401",
              92,
              90,
              91,
              93,
              94,
              89,
              90,
              91,
              88,
              93,
              90,
              95,
              0,
              0,
              0,
            ],
            [
              2,
              "XII 4",
              "Bagas Mahendra Kusuma",
              "0081234502",
              "12402",
              90,
              89,
              88,
              91,
              92,
              88,
              89,
              90,
              87,
              91,
              89,
              92,
              1,
              0,
              0,
            ],
          ]
        : [
            [
              1,
              "XII 1",
              "Alya Kirana Putri",
              "0081234501",
              "12401",
              93,
              91,
              92,
              94,
              95,
              90,
              91,
              92,
              89,
              94,
              95,
              93,
              92,
              94,
              "",
              "",
              "",
              90,
              0,
              0,
              0,
            ],
            [
              2,
              "XII 4",
              "Bagas Mahendra Kusuma",
              "0081234502",
              "12402",
              91,
              90,
              90,
              92,
              93,
              89,
              90,
              91,
              88,
              "",
              "",
              "",
              "",
              "",
              91,
              92,
              93,
              91,
              0,
              1,
              0,
            ],
          ];

    const sheetRows: (string | number)[][] = [
      [`LEGER NILAI E-RAPOR SMA NEGERI 1 PRAMBON - SEMESTER ${sem}`],
      ["TAHUN AJARAN 2025/2026"],
      [],
      headerRow4,
      headerRow5,
      ...sampleRows,
    ];

    const ws = XLSX.utils.aoa_to_sheet(sheetRows);
    XLSX.utils.book_append_sheet(wb, ws, `SEM ${sem}`);
  }

  const out = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
  return new Uint8Array(out);
}
