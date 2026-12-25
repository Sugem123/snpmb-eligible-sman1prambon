/**
 * Urutan resmi Mata Pelajaran sesuai Data Mapping Mapel Rapor e-Rapor SMA Negeri 1 Prambon:
 * - Semester 1 & 2 → Tingkat 10 (Kelas X)
 * - Semester 3 & 4 → Tingkat 11 (Kelas XI)
 * - Semester 5     → Tingkat 12 (Kelas XII)
 */

function normalizeSubjectKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/[().,]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isReligionSubject(norm: string): boolean {
  return norm.startsWith("pendidikan agama");
}

/**
 * Mengembalikan skor urutan (lebih kecil = tampil lebih atas) berdasarkan
 * No Urut Rapor & Kelompok (Wajib lalu Pilihan) di e-Rapor.
 */
export function getEraporSubjectOrder(
  semester: number,
  subjectName: string
): number {
  const norm = normalizeSubjectKey(subjectName);

  // Semester 1 & 2: Kelas X (X.pdf — Tanpa Kelompok, berdasarkan No Urut Rapor 1..12)
  if (semester === 1 || semester === 2) {
    if (isReligionSubject(norm)) return 10; // No Urut 1
    if (norm === "pendidikan pancasila") return 20; // No Urut 2
    if (norm === "bahasa indonesia") return 30; // No Urut 3
    if (norm === "bahasa inggris") return 40; // No Urut 4
    if (norm === "matematika umum" || norm === "matematika") return 50; // No Urut 5
    if (norm.startsWith("ilmu pengetahuan alam")) return 60; // No Urut 6
    if (norm.startsWith("ilmu pengetahuan sosial")) return 70; // No Urut 7
    if (norm.startsWith("pendidikan jasmani")) return 90; // No Urut 9
    if (norm.includes("bahasa daerah") || norm.includes("bahasa jawa")) return 100; // No Urut 10
    if (norm === "informatika") return 110; // No Urut 11
    if (norm.startsWith("seni")) return 120; // No Urut 12
    return 900;
  }

  // Semester 3 & 4: Kelas XI (XI.pdf — Wajib 1..9, lalu Pilihan 1..5)
  if (semester === 3 || semester === 4) {
    // Kelompok Mata Pelajaran Wajib
    if (isReligionSubject(norm)) return 10; // Wajib 1
    if (norm === "pendidikan pancasila") return 20; // Wajib 2
    if (norm === "bahasa indonesia") return 30; // Wajib 3
    if (norm === "bahasa inggris") return 40; // Wajib 4
    if (norm === "matematika umum" || norm === "matematika") return 50; // Wajib 5
    if (norm === "sejarah" || norm === "sejarah indonesia") return 60; // Wajib 6
    if (norm.startsWith("pendidikan jasmani")) return 70; // Wajib 7
    if (norm.startsWith("seni")) return 80; // Wajib 8
    if (norm.includes("bahasa daerah") || norm.includes("bahasa jawa")) return 90; // Wajib 9

    // Kelompok Mata Pelajaran Pilihan
    if (norm === "bahasa inggris tingkat lanjut") return 110; // Pilihan 1
    if (norm === "matematika tingkat lanjut") return 111; // Pilihan 1
    if (norm === "sejarah tingkat lanjut") return 112; // Pilihan 1
    if (norm === "informatika") return 113; // Pilihan 1
    if (norm === "biologi") return 120; // Pilihan 2
    if (norm === "geografi") return 121; // Pilihan 2
    if (norm === "fisika") return 130; // Pilihan 3
    if (norm === "sosiologi") return 131; // Pilihan 3
    if (norm === "kimia") return 140; // Pilihan 4
    if (norm === "ekonomi") return 141; // Pilihan 4
    if (norm.startsWith("prakarya")) return 150; // Pilihan 5
    return 900;
  }

  // Semester 5: Kelas XII (XII.pdf — Wajib 1..9, lalu Pilihan 1..5)
  if (semester === 5) {
    // Kelompok Mata Pelajaran Wajib
    if (isReligionSubject(norm)) return 10; // Wajib 1
    if (norm === "pendidikan pancasila") return 20; // Wajib 2
    if (norm === "bahasa indonesia") return 30; // Wajib 3
    if (norm === "bahasa inggris") return 40; // Wajib 4
    if (norm === "matematika umum" || norm === "matematika") return 50; // Wajib 5
    if (norm.startsWith("pendidikan jasmani")) return 70; // Wajib 7
    if (norm.startsWith("seni")) return 80; // Wajib 8
    if (norm.includes("bahasa daerah") || norm.includes("bahasa jawa")) return 90; // Wajib 9 (baris 7)
    if (norm === "sejarah" || norm === "sejarah indonesia") return 91; // Wajib 9 (baris 9)

    // Kelompok Mata Pelajaran Pilihan
    if (norm === "bahasa inggris tingkat lanjut") return 110; // Pilihan 1
    if (norm === "matematika tingkat lanjut") return 111; // Pilihan 1
    if (norm === "informatika") return 112; // Pilihan 1
    if (norm === "fisika") return 120; // Pilihan 2
    if (norm === "sosiologi") return 121; // Pilihan 2
    if (norm === "kimia") return 130; // Pilihan 3
    if (norm === "geografi") return 131; // Pilihan 3
    if (norm === "ekonomi") return 139; // Pilihan 3/4 (sebelum Sejarah TL di cetak e-Rapor XII 10)
    if (norm === "biologi") return 140; // Pilihan 4
    if (norm === "sejarah tingkat lanjut") return 141; // Pilihan 4
    if (norm.startsWith("prakarya")) return 150; // Pilihan 5
    return 900;
  }

  // Fallback gabungan (untuk tampilan "Semua Semester")
  if (isReligionSubject(norm)) return 10;
  if (norm === "pendidikan pancasila") return 20;
  if (norm === "bahasa indonesia") return 30;
  if (norm === "bahasa inggris") return 40;
  if (norm === "matematika umum" || norm === "matematika") return 50;
  if (norm.startsWith("ilmu pengetahuan alam")) return 55;
  if (norm.startsWith("ilmu pengetahuan sosial")) return 56;
  if (norm === "sejarah" || norm === "sejarah indonesia") return 60;
  if (norm.startsWith("pendidikan jasmani")) return 70;
  if (norm.startsWith("seni")) return 80;
  if (norm.includes("bahasa daerah") || norm.includes("bahasa jawa")) return 90;
  if (norm === "bahasa inggris tingkat lanjut") return 110;
  if (norm === "matematika tingkat lanjut") return 111;
  if (norm === "sejarah tingkat lanjut") return 112;
  if (norm === "informatika") return 113;
  if (norm === "biologi") return 120;
  if (norm === "fisika") return 121;
  if (norm === "kimia") return 122;
  if (norm === "geografi") return 123;
  if (norm === "sosiologi") return 124;
  if (norm === "ekonomi") return 125;
  if (norm.startsWith("prakarya")) return 150;
  return 900;
}

export function sortSubjectGradesByErapor<
  T extends { semester: number; subjectName: string }
>(grades: readonly T[]): T[] {
  return [...grades].sort((a, b) => {
    if (a.semester !== b.semester) return a.semester - b.semester;
    const orderA = getEraporSubjectOrder(a.semester, a.subjectName);
    const orderB = getEraporSubjectOrder(b.semester, b.subjectName);
    if (orderA !== orderB) return orderA - orderB;
    return a.subjectName.localeCompare(b.subjectName, "id");
  });
}

export type EraporSubjectGroup = "NONE" | "WAJIB" | "PILIHAN";

/**
 * Mengelompokkan mapel sesuai struktur e-Rapor:
 * - Semester 1 & 2 (Kelas X): Tanpa kelompok ("NONE")
 * - Semester 3, 4, 5 (Kelas XI & XII): "WAJIB" dan "PILIHAN"
 */
export function getEraporSubjectGroup(
  semester: number,
  subjectName: string
): EraporSubjectGroup {
  if (semester === 1 || semester === 2) return "NONE";
  const order = getEraporSubjectOrder(semester, subjectName);
  return order < 100 ? "WAJIB" : "PILIHAN";
}

export function groupSubjectGradesForSemester<
  T extends { semester: number; subjectName: string }
>(
  semester: number,
  grades: readonly T[]
): { title: string | null; items: T[] }[] {
  const sorted = sortSubjectGradesByErapor(grades);
  if (semester === 1 || semester === 2) {
    return sorted.length > 0 ? [{ title: null, items: sorted }] : [];
  }

  const wajib: T[] = [];
  const pilihan: T[] = [];
  for (const g of sorted) {
    if (getEraporSubjectGroup(semester, g.subjectName) === "WAJIB") {
      wajib.push(g);
    } else {
      pilihan.push(g);
    }
  }

  const sections: { title: string | null; items: T[] }[] = [];
  if (wajib.length > 0) {
    sections.push({ title: "Mata Pelajaran Wajib", items: wajib });
  }
  if (pilihan.length > 0) {
    sections.push({ title: "Mata Pelajaran Pilihan", items: pilihan });
  }
  return sections;
}

export function compareSubjectNamesForMatrix(a: string, b: string): number {
  const orderA = getEraporSubjectOrder(0, a);
  const orderB = getEraporSubjectOrder(0, b);
  if (orderA !== orderB) return orderA - orderB;
  return a.localeCompare(b, "id");
}
