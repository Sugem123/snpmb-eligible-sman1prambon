import { describe, expect, it } from "vitest";
import {
  detectCsvFormat,
  generateEligiblePdssCsv,
  generateTemplateCsv,
  parseCsvRows,
  parseGradesCsv,
} from "../csv";
import { evaluateEligibility, type StudentRecord } from "../eligibility";

describe("detectCsvFormat", () => {
  it("detects LONG format headers", () => {
    expect(
      detectCsvFormat([
        "nisn",
        "nama",
        "peminatan",
        "semester",
        "mata_pelajaran",
        "nilai",
      ])
    ).toBe("LONG");

    // Header aliases & whitespace/case variations
    expect(
      detectCsvFormat(["NISN", "Nama Siswa", "Sem", "Mapel", "Score"])
    ).toBe("LONG");
  });

  it("detects WIDE format headers", () => {
    expect(
      detectCsvFormat([
        "nisn",
        "nama",
        "peminatan",
        "semester",
        "Matematika",
        "B. Indonesia",
        "B. Inggris",
      ])
    ).toBe("WIDE");
  });

  it("detects SUMMARY format headers", () => {
    expect(
      detectCsvFormat([
        "nisn",
        "nama",
        "peminatan",
        "s1",
        "s2",
        "s3",
        "s4",
        "s5",
        "prestasi",
        "tka",
      ])
    ).toBe("SUMMARY");

    expect(
      detectCsvFormat([
        "NISN",
        "Name",
        "Semester 1",
        "Semester 2",
        "Semester 3",
        "Semester 4",
        "Semester 5",
      ])
    ).toBe("SUMMARY");
  });

  it("returns UNKNOWN when required columns are missing", () => {
    expect(detectCsvFormat(["nama", "semester", "nilai"])).toBe("UNKNOWN");
    expect(detectCsvFormat(["nisn", "nama", "semester"])).toBe("UNKNOWN");
    expect(detectCsvFormat(["foo", "bar"])).toBe("UNKNOWN");
  });
});

describe("parseGradesCsv — 3 official formats", () => {
  it("parses LONG format cleanly and aggregates multiple rows per student", () => {
    const csv = [
      "nisn,nama,peminatan,semester,mata_pelajaran,nilai",
      "0081234561,Raka Pradipta,MIPA,1,Matematika,92",
      "0081234561,Raka Pradipta,MIPA,1,Bahasa Indonesia,88.5",
      "0081234561,Raka Pradipta,MIPA,2,Matematika,94",
      "0081234562,Siti Rahma,IPS,S1,Ekonomi,91",
    ].join("\n");

    const result = parseGradesCsv(csv);

    expect(result.format).toBe("LONG");
    expect(result.errors).toEqual([]);
    expect(result.rowCount).toBe(4);
    expect(result.students).toHaveLength(2);

    const raka = result.students[0];
    expect(raka.nisn).toBe("0081234561");
    expect(raka.name).toBe("Raka Pradipta");
    expect(raka.major).toBe("MIPA");
    expect(raka.hasValidNisn).toBe(true);
    expect(raka.hasTkaScore).toBe(true);
    expect(raka.subjectGrades).toEqual([
      { semester: 1, subjectName: "Matematika", score: 92 },
      { semester: 1, subjectName: "Bahasa Indonesia", score: 88.5 },
      { semester: 2, subjectName: "Matematika", score: 94 },
    ]);

    const siti = result.students[1];
    expect(siti.nisn).toBe("0081234562");
    expect(siti.subjectGrades).toEqual([
      { semester: 1, subjectName: "Ekonomi", score: 91 },
    ]);
  });

  it("parses WIDE format cleanly across multiple subject columns", () => {
    const csv = [
      "nisn,nama,peminatan,semester,Matematika,B. Indonesia,B. Inggris",
      "0081234562,Nabila Putri,MIPA,1,90,88,91",
      "0081234562,Nabila Putri,MIPA,2,92,,93",
    ].join("\n");

    const result = parseGradesCsv(csv);

    expect(result.format).toBe("WIDE");
    expect(result.errors).toEqual([]);
    expect(result.rowCount).toBe(2);
    expect(result.students).toHaveLength(1);
    expect(result.students[0].subjectGrades).toEqual([
      { semester: 1, subjectName: "Matematika", score: 90 },
      { semester: 1, subjectName: "B. Indonesia", score: 88 },
      { semester: 1, subjectName: "B. Inggris", score: 91 },
      { semester: 2, subjectName: "Matematika", score: 92 },
      { semester: 2, subjectName: "B. Inggris", score: 93 },
    ]);
  });

  it("parses SUMMARY format with s1-s5, prestasi, and tka flags", () => {
    const csv = [
      "nisn,nama,peminatan,s1,s2,s3,s4,s5,prestasi,tka",
      "0081234563,Dimas Aditya,IPS,88.5,89.2,90.1,91.0,92.4,25,Ya",
      "0081234564,Budi Santoso,MIPA,85,86,87,88,0,10,Tidak",
    ].join("\n");

    const result = parseGradesCsv(csv);

    expect(result.format).toBe("SUMMARY");
    expect(result.errors).toEqual([]);
    expect(result.rowCount).toBe(2);
    expect(result.students).toHaveLength(2);

    const dimas = result.students[0];
    expect(dimas.achievementPoints).toBe(25);
    expect(dimas.hasTkaScore).toBe(true);
    expect(dimas.subjectGrades).toHaveLength(5);
    expect(dimas.subjectGrades[0]).toEqual({
      semester: 1,
      subjectName: "Rata-rata Rapor",
      score: 88.5,
    });
    expect(dimas.subjectGrades[4]).toEqual({
      semester: 5,
      subjectName: "Rata-rata Rapor",
      score: 92.4,
    });

    const budi = result.students[1];
    expect(budi.achievementPoints).toBe(10);
    expect(budi.hasTkaScore).toBe(false);
    // Score 0 for S5 is not inserted as a valid grade
    expect(budi.subjectGrades).toHaveLength(4);
  });

  it("handles semicolon delimiter (;), quoted fields with embedded delimiters/escaped quotes, CRLF, and UTF-8 BOM", () => {
    const csv = [
      '\uFEFFnisn;nama;peminatan;semester;Matematika;"Bahasa; Inggris"',
      '0081234565;"Pratama, ""Aji""";MIPA;1;90,5;88,75',
      '0081234565;"Pratama, ""Aji""";MIPA;2;91,0;89,25',
    ].join("\r\n");

    const rows = parseCsvRows(csv);
    expect(rows).toHaveLength(3);
    expect(rows[1][1]).toBe('Pratama, "Aji"');

    const result = parseGradesCsv(csv);
    expect(result.format).toBe("WIDE");
    expect(result.errors).toEqual([]);
    expect(result.students).toHaveLength(1);
    expect(result.students[0].name).toBe('Pratama, "Aji"');
    expect(result.students[0].subjectGrades).toEqual([
      { semester: 1, subjectName: "Matematika", score: 90.5 },
      { semester: 1, subjectName: "Bahasa; Inggris", score: 88.75 },
      { semester: 2, subjectName: "Matematika", score: 91 },
      { semester: 2, subjectName: "Bahasa; Inggris", score: 89.25 },
    ]);
  });

  it("reports validation errors for empty/unknown CSV and invalid rows", () => {
    expect(parseGradesCsv("").format).toBe("UNKNOWN");
    expect(parseGradesCsv("").errors.length).toBeGreaterThan(0);

    const unknown = parseGradesCsv("col1,col2\nval1,val2");
    expect(unknown.format).toBe("UNKNOWN");
    expect(unknown.errors.length).toBeGreaterThan(0);

    const invalidLong = [
      "nisn,nama,peminatan,semester,mata_pelajaran,nilai",
      "0081234561,Raka,MIPA,6,Matematika,90", // invalid semester
      "0081234561,Raka,MIPA,1,,90", // missing subject
      "0081234561,Raka,MIPA,1,Matematika,150", // out-of-range score
    ].join("\n");

    const parsed = parseGradesCsv(invalidLong);
    expect(parsed.format).toBe("LONG");
    expect(parsed.errors).toHaveLength(3);
    expect(parsed.students[0].subjectGrades).toHaveLength(0);
  });
});

describe("generateTemplateCsv round-trip", () => {
  it.each(["LONG", "WIDE", "SUMMARY"] as const)(
    "round-trips %s template cleanly through parseGradesCsv with zero errors",
    (format) => {
      const template = generateTemplateCsv(format);
      const parsed = parseGradesCsv(template);

      expect(parsed.format).toBe(format);
      expect(parsed.errors).toEqual([]);
      expect(parsed.students.length).toBeGreaterThan(0);
      for (const student of parsed.students) {
        expect(student.subjectGrades.length).toBeGreaterThan(0);
        expect(student.hasValidNisn).toBe(true);
      }
    }
  );
});

describe("generateEligiblePdssCsv", () => {
  it("exports ONLY ELIGIBLE students sorted by rank and escapes special CSV characters", () => {
    const records: StudentRecord[] = [
      {
        id: "1",
        nisn: "0081000001",
        name: "Budi, Santoso",
        major: "MIPA",
        hasValidNisn: true,
        hasTkaScore: true,
        semesters: [92, 93, 94, 95, 96],
        achievementPoints: 20,
      },
      {
        id: "2",
        nisn: "0081000002",
        name: "Siti Aminah",
        major: "IPS",
        hasValidNisn: true,
        hasTkaScore: true,
        semesters: [90, 90, 91, 91, 92],
        achievementPoints: 10,
      },
      {
        id: "3",
        nisn: "0081000003",
        name: "Andi Not Eligible",
        major: "MIPA",
        hasValidNisn: true,
        hasTkaScore: true,
        semesters: [80, 80, 80, 80, 80],
        achievementPoints: 0,
      },
      {
        id: "4",
        nisn: "0081000004",
        name: "Rina Incomplete",
        major: "MIPA",
        hasValidNisn: true,
        hasTkaScore: false,
        semesters: [99, 99, 99, 99, 99],
        achievementPoints: 50,
      },
    ];

    // 4 students * 40% = 1.6 -> 2 eligible seats
    const evaluation = evaluateEligibility(records, {
      accreditation: "A",
      usesERapor: false,
      totalStudents: 4,
    });

    const csv = generateEligiblePdssCsv(
      evaluation.ranked,
      'SMA Negeri 1 "Nusantara", Jakarta',
      "20100101"
    );

    const rows = parseCsvRows(csv);
    // Header + 2 eligible students only
    expect(rows).toHaveLength(3);
    expect(rows[0][0]).toBe("Peringkat");
    expect(rows[0][12]).toBe("Status");

    // Rank 1
    expect(rows[1][0]).toBe("1");
    expect(rows[1][1]).toBe("0081000001");
    expect(rows[1][2]).toBe("Budi, Santoso");
    expect(rows[1][9]).toBe("94.00");
    expect(rows[1][11]).toBe("+4.00");
    expect(rows[1][12]).toBe("ELIGIBLE");
    expect(rows[1][13]).toBe("20100101");
    expect(rows[1][14]).toBe('SMA Negeri 1 "Nusantara", Jakarta');

    // Rank 2
    expect(rows[2][0]).toBe("2");
    expect(rows[2][1]).toBe("0081000002");
    expect(rows[2][2]).toBe("Siti Aminah");
    expect(rows[2][12]).toBe("ELIGIBLE");

    // Ensure non-eligible and incomplete students are excluded
    expect(csv).not.toContain("Andi Not Eligible");
    expect(csv).not.toContain("Rina Incomplete");
  });
});
