import { NextResponse } from "next/server";
import { getDashboardData } from "@/lib/db-service";
import { sortSubjectGradesByErapor } from "@/lib/subject-order";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const dashboard = await getDashboardData();
    const { searchParams } = new URL(req.url);
    const studentId = searchParams.get("studentId")?.trim() || null;

    const schoolSummary = {
      name: dashboard.school.name,
      npsn: dashboard.school.npsn,
      academicYear: dashboard.school.academicYear,
      activeSemesters: dashboard.school.activeSemesters,
    };

    if (studentId) {
      const student = dashboard.students.find((s) => s.id === studentId);
      if (!student) {
        return NextResponse.json(
          { error: "Data siswa tidak ditemukan." },
          { status: 404 }
        );
      }

      const sortedSubjectGrades = sortSubjectGradesByErapor(
        student.subjectGrades.filter(
          (g) => g.semester >= 1 && g.semester <= dashboard.school.activeSemesters
        )
      ).map((g) => ({
        semester: g.semester,
        subjectName: g.subjectName,
        score: g.score,
      }));

      return NextResponse.json(
        {
          school: schoolSummary,
          student: {
            id: student.id,
            name: student.name,
            nisn: student.nisn,
            nis: student.nis,
            className: student.className ?? "Tanpa Kelas",
            major: student.major,
            semesters: student.semesters,
            averageScore: student.averageScore,
            trendSlope: student.trendSlope,
            gradesFinalized: student.gradesFinalized,
            gradesFinalizedAt: student.gradesFinalizedAt,
            subjectGrades: sortedSubjectGrades,
          },
        },
        { status: 200 }
      );
    }

    const classSet = new Set<string>();
    const directory = dashboard.students
      .map((s) => {
        const cls = s.className?.trim() || "Tanpa Kelas";
        classSet.add(cls);
        return {
          id: s.id,
          name: s.name,
          className: cls,
          major: s.major,
          gradesFinalized: Boolean(s.gradesFinalized),
          gradesFinalizedAt: s.gradesFinalizedAt ?? null,
        };
      })
      .sort((a, b) => {
        const clsCmp = a.className.localeCompare(b.className, "id", {
          numeric: true,
          sensitivity: "base",
        });
        if (clsCmp !== 0) return clsCmp;
        return a.name.localeCompare(b.name, "id", { sensitivity: "base" });
      });

    const classes = Array.from(classSet).sort((a, b) =>
      a.localeCompare(b, "id", { numeric: true, sensitivity: "base" })
    );

    return NextResponse.json(
      {
        school: schoolSummary,
        classes,
        students: directory,
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { error: "Gagal memuat data nilai siswa." },
      { status: 500 }
    );
  }
}
