import { describe, expect, it } from "vitest";
import { sortSubjectGradesByErapor } from "../subject-order";

describe("sortSubjectGradesByErapor", () => {
  it("sorts Semester 1 & 2 subjects according to Kelas X e-Rapor mapping", () => {
    const input = [
      { semester: 1, subjectName: "Seni dan Budaya", score: 85 },
      { semester: 1, subjectName: "Bahasa Indonesia", score: 90 },
      { semester: 1, subjectName: "Informatika", score: 88 },
      { semester: 1, subjectName: "Pendidikan Agama Islam dan Budi Pekerti", score: 92 },
      { semester: 1, subjectName: "Ilmu Pengetahuan Alam (Terpadu)", score: 89 },
      { semester: 1, subjectName: "Pendidikan Pancasila", score: 91 },
      { semester: 1, subjectName: "Muatan Lokal Bahasa Daerah", score: 86 },
      { semester: 1, subjectName: "Matematika Umum", score: 87 },
      { semester: 1, subjectName: "Ilmu Pengetahuan Sosial (Terpadu)", score: 88 },
      { semester: 1, subjectName: "Bahasa Inggris", score: 90 },
      { semester: 1, subjectName: "Pendidikan Jasmani, Olahraga, dan Kesehatan", score: 89 },
    ];

    const sorted = sortSubjectGradesByErapor(input).map((g) => g.subjectName);
    expect(sorted).toEqual([
      "Pendidikan Agama Islam dan Budi Pekerti",
      "Pendidikan Pancasila",
      "Bahasa Indonesia",
      "Bahasa Inggris",
      "Matematika Umum",
      "Ilmu Pengetahuan Alam (Terpadu)",
      "Ilmu Pengetahuan Sosial (Terpadu)",
      "Pendidikan Jasmani, Olahraga, dan Kesehatan",
      "Muatan Lokal Bahasa Daerah",
      "Informatika",
      "Seni dan Budaya",
    ]);
  });

  it("sorts Semester 3 & 4 subjects according to Kelas XI e-Rapor mapping (Wajib -> Pilihan)", () => {
    const input = [
      { semester: 3, subjectName: "Prakarya dan Kewirausahaan", score: 88 },
      { semester: 3, subjectName: "Kimia", score: 85 },
      { semester: 3, subjectName: "Biologi", score: 87 },
      { semester: 3, subjectName: "Fisika", score: 86 },
      { semester: 3, subjectName: "Matematika Tingkat Lanjut", score: 90 },
      { semester: 3, subjectName: "Sejarah", score: 89 },
      { semester: 3, subjectName: "Pendidikan Agama Islam dan Budi Pekerti", score: 92 },
      { semester: 3, subjectName: "Muatan Lokal Bahasa Daerah", score: 84 },
    ];

    const sorted = sortSubjectGradesByErapor(input).map((g) => g.subjectName);
    expect(sorted).toEqual([
      "Pendidikan Agama Islam dan Budi Pekerti",
      "Sejarah",
      "Muatan Lokal Bahasa Daerah",
      "Matematika Tingkat Lanjut",
      "Biologi",
      "Fisika",
      "Kimia",
      "Prakarya dan Kewirausahaan",
    ]);
  });

  it("sorts Semester 5 subjects according to Kelas XII e-Rapor mapping", () => {
    const input = [
      { semester: 5, subjectName: "Prakarya dan Kewirausahaan", score: 88 },
      { semester: 5, subjectName: "Biologi", score: 87 },
      { semester: 5, subjectName: "Kimia", score: 85 },
      { semester: 5, subjectName: "Fisika", score: 86 },
      { semester: 5, subjectName: "Matematika Tingkat Lanjut", score: 90 },
      { semester: 5, subjectName: "Sejarah", score: 89 },
      { semester: 5, subjectName: "Seni dan Budaya", score: 88 },
      { semester: 5, subjectName: "Muatan Lokal Bahasa Daerah", score: 84 },
    ];

    const sorted = sortSubjectGradesByErapor(input).map((g) => g.subjectName);
    expect(sorted).toEqual([
      "Seni dan Budaya",
      "Muatan Lokal Bahasa Daerah",
      "Sejarah",
      "Matematika Tingkat Lanjut",
      "Fisika",
      "Kimia",
      "Biologi",
      "Prakarya dan Kewirausahaan",
    ]);
  });

  it("sorts Kelas XII 10 Semester 5 Pilihan subjects as Sosiologi -> Geografi -> Ekonomi -> Sejarah TL -> Prakarya", () => {
    const input = [
      { semester: 5, subjectName: "Prakarya dan Kewirausahaan", score: 88 },
      { semester: 5, subjectName: "Sejarah Tingkat Lanjut", score: 92 },
      { semester: 5, subjectName: "Ekonomi", score: 91 },
      { semester: 5, subjectName: "Geografi", score: 88 },
      { semester: 5, subjectName: "Sosiologi", score: 93 },
    ];
    const sorted = sortSubjectGradesByErapor(input).map((g) => g.subjectName);
    expect(sorted).toEqual([
      "Sosiologi",
      "Geografi",
      "Ekonomi",
      "Sejarah Tingkat Lanjut",
      "Prakarya dan Kewirausahaan",
    ]);
  });
});
