import * as XLSX from "xlsx";
import { describe, expect, it } from "vitest";
import {
  generateERaporLedgerTemplateXlsx,
  generateStudentsTemplateXlsx,
  parseERaporLedgerExcel,
  parseStudentsExcel,
  resolvePeminatanFromClass,
} from "../excel";

describe("resolvePeminatanFromClass", () => {
  it("maps XII 1-10 to Peminatan 1-4 using default SMA Negeri 1 Prambon mapping", () => {
    expect(resolvePeminatanFromClass("XII 1")).toBe("Peminatan 1");
    expect(resolvePeminatanFromClass("XII 3")).toBe("Peminatan 1");
    expect(resolvePeminatanFromClass("XII 4")).toBe("Peminatan 2");
    expect(resolvePeminatanFromClass("XII 6")).toBe("Peminatan 2");
    expect(resolvePeminatanFromClass("XII 7")).toBe("Peminatan 3");
    expect(resolvePeminatanFromClass("XII 8")).toBe("Peminatan 3");
    expect(resolvePeminatanFromClass("XII 9")).toBe("Peminatan 4");
    expect(resolvePeminatanFromClass("XII 10")).toBe("Peminatan 4");
    // Normalizes separators and casing
    expect(resolvePeminatanFromClass("xii-5")).toBe("Peminatan 2");
    expect(resolvePeminatanFromClass("XII_9")).toBe("Peminatan 4");
  });

  it("respects custom classMapping override", () => {
    const customMapping = {
      "XII 1": "Peminatan Khusus STEM",
      "XII-4": "Peminatan Bahasa",
    };

    expect(resolvePeminatanFromClass("XII 1", customMapping)).toBe(
      "Peminatan Khusus STEM"
    );
    expect(resolvePeminatanFromClass("xii 4", customMapping)).toBe(
      "Peminatan Bahasa"
    );
    // Non-overridden classes fall back to default mapping
    expect(resolvePeminatanFromClass("XII 7", customMapping)).toBe(
      "Peminatan 3"
    );
  });
});

describe("parseStudentsExcel & generateStudentsTemplateXlsx", () => {
  it("round-trips generateStudentsTemplateXlsx cleanly through parseStudentsExcel", () => {
    const buffer = generateStudentsTemplateXlsx();
    const result = parseStudentsExcel(buffer);

    expect(result.errors).toEqual([]);
    expect(result.rowCount).toBe(4);
    expect(result.students).toHaveLength(4);

    expect(result.students[0]).toEqual({
      nisn: "0081234501",
      nis: "12401",
      name: "Alya Kirana Putri",
      parentName: "Budi Santoso",
      className: "XII 1",
      major: "Peminatan 1",
      hasValidNisn: true,
    });

    expect(result.students[1]).toEqual({
      nisn: "0081234502",
      nis: "12402",
      name: "Bagas Mahendra Kusuma",
      parentName: "Hendra Kusuma",
      className: "XII 4",
      major: "Peminatan 2",
      hasValidNisn: true,
    });

    expect(result.students[2].major).toBe("Peminatan 3");
    expect(result.students[3].major).toBe("Peminatan 4");
  });

  it("parses multi-sheet school Data Siswa workbook (Petunjuk + Data Siswa), filters mixed X/XI/XII to Kelas XII only, and resolves parentName from Ayah/Ibu/Wali", () => {
    const wb = XLSX.utils.book_new();
    const wsPetunjuk = XLSX.utils.aoa_to_sheet([
      ["PETUNJUK PENGISIAN"],
      ["Isi data pada sheet Data Siswa"],
    ]);
    const wsData = XLSX.utils.aoa_to_sheet([
      ["Nama Lengkap", "Nomor Induk", "NISN", "Nama Ayah", "Nama Ibu", "Alamat Orang Tua", "Kelas"],
      ["Siswa Kelas X", "7001", "0101234567", "Ayah X", "Ibu X", "Jl X", "X-1"],
      ["Siswa Kelas XI", "6801", "0091234567", "Ayah XI", "Ibu XI", "Jl XI", "XI-2"],
      ["Siswa XII Satu", "6501", "0081234561", "Budi Ayah", "Siti Ibu", "Jl XII", "XII-1"],
      ["Siswa XII Empat", "6502", "0081234562", "", "Dewi Ibu", "Jl XII", "XII-4"],
    ]);
    XLSX.utils.book_append_sheet(wb, wsPetunjuk, "Petunjuk");
    XLSX.utils.book_append_sheet(wb, wsData, "Data Siswa");
    const buf = new Uint8Array(
      XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer
    );

    const parsed = parseStudentsExcel(buf);
    expect(parsed.errors).toEqual([]);
    expect(parsed.students).toHaveLength(2);
    expect(parsed.students[0]).toEqual({
      nisn: "0081234561",
      nis: "6501",
      name: "Siswa XII Satu",
      parentName: "Budi Ayah",
      className: "XII 1",
      major: "Peminatan 1",
      hasValidNisn: true,
    });
    expect(parsed.students[1]).toEqual({
      nisn: "0081234562",
      nis: "6502",
      name: "Siswa XII Empat",
      parentName: "Dewi Ibu",
      className: "XII 4",
      major: "Peminatan 2",
      hasValidNisn: true,
    });
  });
});

describe("parseERaporLedgerExcel & generateERaporLedgerTemplateXlsx", () => {
  it("round-trips generateERaporLedgerTemplateXlsx cleanly across SEM 1-5, mapping IPA/IPS in S1-S2, Peminatan subjects in S3-S5, ignoring Ketidakhadiran, and mapping classes to Peminatan", () => {
    const buffer = generateERaporLedgerTemplateXlsx();
    const result = parseERaporLedgerExcel(buffer);

    expect(result.errors).toEqual([]);
    expect(result.detectedSheets).toHaveLength(5);
    expect(result.detectedSheets.map((s) => s.semester)).toEqual([1, 2, 3, 4, 5]);
    expect(result.detectedSheets.map((s) => s.sheetName)).toEqual([
      "SEM 1",
      "SEM 2",
      "SEM 3",
      "SEM 4",
      "SEM 5",
    ]);

    expect(result.students).toHaveLength(2);

    const alya = result.students.find((s) => s.nisn === "0081234501");
    const bagas = result.students.find((s) => s.nisn === "0081234502");

    expect(alya).toBeDefined();
    expect(alya?.className).toBe("XII 1");
    expect(alya?.major).toBe("Peminatan 1");

    expect(bagas).toBeDefined();
    expect(bagas?.className).toBe("XII 4");
    expect(bagas?.major).toBe("Peminatan 2");

    // S1-S2 should include combined IPA and IPS subjects
    const alyaSem1Subjects = alya!.subjectGrades
      .filter((g) => g.semester === 1)
      .map((g) => g.subjectName);
    expect(alyaSem1Subjects).toContain("Ilmu Pengetahuan Alam (Terpadu)");
    expect(alyaSem1Subjects).toContain("Ilmu Pengetahuan Sosial (Terpadu)");
    expect(alyaSem1Subjects).not.toContain("Sakit");
    expect(alyaSem1Subjects).not.toContain("Izin");
    expect(alyaSem1Subjects).not.toContain("Alpa");

    // S3-S5 should map Peminatan subjects accurately
    const alyaSem3Subjects = alya!.subjectGrades
      .filter((g) => g.semester === 3)
      .map((g) => g.subjectName);
    expect(alyaSem3Subjects).toContain("Matematika Tingkat Lanjut");
    expect(alyaSem3Subjects).toContain("Biologi");
    expect(alyaSem3Subjects).toContain("Kimia");
    expect(alyaSem3Subjects).toContain("Fisika");
    expect(alyaSem3Subjects).not.toContain("Geografi");

    const bagasSem3Subjects = bagas!.subjectGrades
      .filter((g) => g.semester === 3)
      .map((g) => g.subjectName);
    expect(bagasSem3Subjects).toContain("Geografi");
    expect(bagasSem3Subjects).toContain("Sosiologi");
    expect(bagasSem3Subjects).toContain("Ekonomi");
    expect(bagasSem3Subjects).not.toContain("Fisika");
  });

  it("ignores Ekskul/Ketidakhadiran columns and stops at KETERANGAN MAPEL footer rows", () => {
    const wb = XLSX.utils.book_new();
    const rows: (string | number)[][] = [
      ["LEGER NILAI SEMESTER 1"],
      [],
      [
        "NO",
        "KELAS",
        "NAMA SISWA",
        "NISN",
        "NIS",
        "NILAI MATA PELAJARAN",
        "",
        "Ekstrakurikuler",
        "Ketidakhadiran",
      ],
      ["", "", "", "", "", "BIN", "MU", "Pramuka", "Alpa"],
      [1, "XII 7", "Citra Dewi", "0081234503", "12403", 91, 93, 95, 2],
      ["KETERANGAN MAPEL:", "BIN = Bahasa Indonesia"],
      [2, "XII 8", "Baris Setelah Keterangan", "0081234599", "12499", 80, 80, 80, 0],
    ];
    const ws = XLSX.utils.aoa_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, "SEM 1");
    const buf = new Uint8Array(
      XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer
    );

    const parsed = parseERaporLedgerExcel(buf);
    expect(parsed.errors).toEqual([]);
    expect(parsed.students).toHaveLength(1);
    expect(parsed.students[0].nisn).toBe("0081234503");
    expect(parsed.students[0].major).toBe("Peminatan 3");
    expect(parsed.students[0].subjectGrades).toEqual([
      { semester: 1, subjectName: "Bahasa Indonesia", score: 91 },
      { semester: 1, subjectName: "Matematika Umum", score: 93 },
    ]);
  });

  it("applies custom classMapping override in parseERaporLedgerExcel", () => {
    const buffer = generateERaporLedgerTemplateXlsx();
    const result = parseERaporLedgerExcel(buffer, {
      classMapping: {
        "XII 1": "Peminatan Sains Lanjut",
        "XII 4": "Peminatan Sosial Ekonomi",
      },
    });

    expect(result.errors).toEqual([]);
    const alya = result.students.find((s) => s.nisn === "0081234501");
    const bagas = result.students.find((s) => s.nisn === "0081234502");

    expect(alya?.major).toBe("Peminatan Sains Lanjut");
    expect(bagas?.major).toBe("Peminatan Sosial Ekonomi");
  });

  it("auto-detects Peminatan groups by matching SEM 3-5 subject patterns across classes", () => {
    const wb = XLSX.utils.book_new();
    const rows: (string | number)[][] = [
      ["LEGER NILAI SEMESTER 3"],
      [],
      [],
      ["KELAS", "NO", "NAMA SISWA", "NISN", "NIS", "MATA PELAJARAN", "", "", "", "", ""],
      ["", "", "", "", "", "BIN", "BIO", "KIM", "FIS", "GEO", "EKO"],
      ["XII 1", 1, "Siswa A", "0081000001", "101", 90, 91, 92, "", "", ""],
      ["XII 2", 2, "Siswa B", "0081000002", "102", 89, 90, 91, "", "", ""],
      ["XII 4", 3, "Siswa C", "0081000003", "103", 88, "", 90, 93, "", ""],
      ["XII 7", 4, "Siswa D", "0081000004", "104", 87, "", "", "", 91, 92],
      ["XII 9", 5, "Siswa E", "0081000005", "105", 86, "", "", "", 89, 90],
    ];
    const ws = XLSX.utils.aoa_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, "SEM 3");
    const buf = new Uint8Array(
      XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer
    );

    const parsed = parseERaporLedgerExcel(buf);
    expect(parsed.detectedPeminatanGroups).toHaveLength(3);
    expect(parsed.detectedPeminatanGroups[0].classes).toEqual(["XII 1", "XII 2"]);
    expect(parsed.detectedPeminatanGroups[0].distinctiveSubjects).toEqual([
      "Biologi",
      "Kimia",
    ]);
    expect(parsed.detectedPeminatanGroups[1].classes).toEqual(["XII 4"]);
    expect(parsed.detectedPeminatanGroups[1].distinctiveSubjects).toEqual([
      "Fisika",
      "Kimia",
    ]);
    expect(parsed.detectedPeminatanGroups[2].classes).toEqual(["XII 7", "XII 9"]);
    expect(parsed.detectedPeminatanGroups[2].distinctiveSubjects).toEqual([
      "Ekonomi",
      "Geografi",
    ]);
    expect(parsed.students.find((s) => s.nisn === "0081000005")?.major).toBe(
      "Peminatan 3"
    );
  });

  it("splits combined MTL/BITL/STL column by class into MTL (XII 1-6), BITL (XII 7-8), and STL (XII 9-10) yielding 4 distinct Peminatan groups", () => {
    const wb = XLSX.utils.book_new();
    const rows: (string | number)[][] = [
      ["LEGER NILAI SEMESTER 3"],
      [],
      [],
      ["KELAS", "NO", "NAMA SISWA", "NISN", "NIS", "MATA PELAJARAN", "", "", "", "", "", "", ""],
      ["", "", "", "", "", "BIN", "MTL/BITL/STL", "INF", "BIO", "KIM", "FIS", "GEO", "EKO"],
      ["XII 1", 1, "Siswa 1", "0082000001", "201", 90, 91, 92, 90, 89, "", "", ""],
      ["XII 4", 2, "Siswa 2", "0082000002", "202", 89, 90, 91, "", 88, 92, "", ""],
      ["XII 7", 3, "Siswa 3", "0082000003", "203", 88, 93, "", "", "", "", 91, 90],
      ["XII 9", 4, "Siswa 4", "0082000004", "204", 87, 94, "", "", "", "", 89, 92],
    ];
    const ws = XLSX.utils.aoa_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, "SEM 3");
    const buf = new Uint8Array(
      XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer
    );

    const parsed = parseERaporLedgerExcel(buf);
    expect(parsed.detectedPeminatanGroups).toHaveLength(4);
    expect(parsed.detectedPeminatanGroups.map((g) => g.peminatan)).toEqual([
      "Peminatan 1",
      "Peminatan 2",
      "Peminatan 3",
      "Peminatan 4",
    ]);
    expect(parsed.detectedPeminatanGroups[2].classes).toEqual(["XII 7"]);
    expect(parsed.detectedPeminatanGroups[2].distinctiveSubjects).toContain(
      "Bahasa Inggris Tingkat Lanjut"
    );
    expect(parsed.detectedPeminatanGroups[3].classes).toEqual(["XII 9"]);
    expect(parsed.detectedPeminatanGroups[3].distinctiveSubjects).toContain(
      "Sejarah Tingkat Lanjut"
    );
  });
});
