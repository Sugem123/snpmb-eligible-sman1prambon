import ExcelJS from "exceljs";
import type { DashboardPayload, DashboardStudentDto } from "./db-service";

const COLORS = {
  navy: "FF0F172A",
  indigoDark: "FF1E3A8A",
  indigoSoft: "FFEEF2FF",
  slateHeader: "FF1E293B",
  slateText: "FF334155",
  slateMuted: "FF64748B",
  zebra: "FFF8FAFC",
  white: "FFFFFFFF",
  border: "FFCBD5E1",
  borderSoft: "FFE2E8F0",
  summaryBg: "FFF1F5F9",
  emeraldBg: "FFDCFCE7",
  emeraldText: "FF166534",
  roseBg: "FFFFE4E6",
  roseText: "FF9F1239",
  amberBg: "FFFEF3C7",
  amberText: "FF92400E",
  slatePillBg: "FFF1F5F9",
  slatePillText: "FF475569",
};

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: COLORS.border } },
  left: { style: "thin", color: { argb: COLORS.border } },
  bottom: { style: "thin", color: { argb: COLORS.border } },
  right: { style: "thin", color: { argb: COLORS.border } },
};

const SUMMARY_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: COLORS.slateHeader } },
  left: { style: "thin", color: { argb: COLORS.border } },
  bottom: { style: "double", color: { argb: COLORS.slateHeader } },
  right: { style: "thin", color: { argb: COLORS.border } },
};

function sanitizeSheetName(raw: string): string {
  return raw.replace(/[\\/*?:[\]]/g, " ").trim().slice(0, 31) || "Sheet";
}

function formatDateId(date: Date): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

function formatChoice(
  program: string | null | undefined,
  university: string | null | undefined
): string {
  if (!program && !university) return "—";
  if (program && university) return `${program} — ${university}`;
  return program || university || "—";
}

function formatStatusLabel(status: DashboardStudentDto["status"]): string {
  switch (status) {
    case "ELIGIBLE":
      return "ELIGIBLE";
    case "NOT_ELIGIBLE":
      return "CADANGAN";
    case "DECLINED":
      return "MENGUNDURKAN DIRI";
    case "INCOMPLETE_DATA":
      return "PERLU VERIFIKASI";
    default:
      return status;
  }
}

function formatDecisionLabel(
  decision: DashboardStudentDto["eligibilityDecision"]
): string {
  switch (decision) {
    case "ACCEPTED":
      return "DITERIMA";
    case "DECLINED":
      return "MENOLAK";
    default:
      return "MENUNGGU";
  }
}

function styleStatusCell(
  cell: ExcelJS.Cell,
  status: DashboardStudentDto["status"]
) {
  cell.alignment = { horizontal: "center", vertical: "middle" };
  if (status === "ELIGIBLE") {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: COLORS.emeraldBg },
    };
    cell.font = {
      name: "Calibri",
      size: 10,
      bold: true,
      color: { argb: COLORS.emeraldText },
    };
  } else if (status === "DECLINED") {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: COLORS.roseBg },
    };
    cell.font = {
      name: "Calibri",
      size: 10,
      bold: true,
      color: { argb: COLORS.roseText },
    };
  } else if (status === "INCOMPLETE_DATA") {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: COLORS.amberBg },
    };
    cell.font = {
      name: "Calibri",
      size: 10,
      bold: true,
      color: { argb: COLORS.amberText },
    };
  } else {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: COLORS.slatePillBg },
    };
    cell.font = {
      name: "Calibri",
      size: 10,
      bold: false,
      color: { argb: COLORS.slatePillText },
    };
  }
}

function styleDecisionCell(
  cell: ExcelJS.Cell,
  decision: DashboardStudentDto["eligibilityDecision"]
) {
  cell.alignment = { horizontal: "center", vertical: "middle" };
  if (decision === "ACCEPTED") {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: COLORS.emeraldBg },
    };
    cell.font = {
      name: "Calibri",
      size: 10,
      bold: true,
      color: { argb: COLORS.emeraldText },
    };
  } else if (decision === "DECLINED") {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: COLORS.roseBg },
    };
    cell.font = {
      name: "Calibri",
      size: 10,
      bold: true,
      color: { argb: COLORS.roseText },
    };
  } else {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: COLORS.amberBg },
    };
    cell.font = {
      name: "Calibri",
      size: 10,
      bold: false,
      color: { argb: COLORS.amberText },
    };
  }
}

function colLetter(colNum: number): string {
  let num = colNum;
  let str = "";
  while (num > 0) {
    const rem = (num - 1) % 26;
    str = String.fromCharCode(65 + rem) + str;
    num = Math.floor((num - 1) / 26);
  }
  return str;
}

function addBanner(
  ws: ExcelJS.Worksheet,
  colCount: number,
  title: string,
  subtitle: string,
  metaLine: string
) {
  const lastCol = colLetter(colCount);

  ws.mergeCells(`A1:${lastCol}1`);
  const r1 = ws.getRow(1);
  r1.height = 30;
  const c1 = ws.getCell("A1");
  c1.value = title;
  c1.font = {
    name: "Calibri",
    size: 14,
    bold: true,
    color: { argb: COLORS.white },
  };
  c1.alignment = { horizontal: "left", vertical: "middle", indent: 1 };
  c1.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: COLORS.navy },
  };

  ws.mergeCells(`A2:${lastCol}2`);
  const r2 = ws.getRow(2);
  r2.height = 22;
  const c2 = ws.getCell("A2");
  c2.value = subtitle;
  c2.font = {
    name: "Calibri",
    size: 11,
    bold: true,
    color: { argb: COLORS.white },
  };
  c2.alignment = { horizontal: "left", vertical: "middle", indent: 1 };
  c2.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: COLORS.indigoDark },
  };

  ws.mergeCells(`A3:${lastCol}3`);
  const r3 = ws.getRow(3);
  r3.height = 19;
  const c3 = ws.getCell("A3");
  c3.value = metaLine;
  c3.font = {
    name: "Calibri",
    size: 9.5,
    italic: true,
    color: { argb: COLORS.indigoDark },
  };
  c3.alignment = { horizontal: "left", vertical: "middle", indent: 1 };
  c3.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: COLORS.indigoSoft },
  };

  ws.getRow(4).height = 8;
}

function buildStudentTableSheet(
  ws: ExcelJS.Worksheet,
  dashboard: DashboardPayload,
  students: DashboardStudentDto[],
  options: {
    title: string;
    subtitle: string;
    metaLine: string;
    includeStatusCol: boolean;
    includeSignature: boolean;
    includeNotesCol?: boolean;
  }
) {
  const showSem5 = dashboard.school.activeSemesters === 5;

  interface ColDef {
    header: string;
    width: number;
    align?: "left" | "center" | "right";
    numFmt?: string;
    isScoreCol?: boolean;
  }

  const cols: ColDef[] = [
    { header: "NO", width: 6, align: "center" },
    { header: "RANK SEKOLAH", width: 11, align: "center" },
    { header: "RANK PEMINATAN", width: 12, align: "center" },
    { header: "NISN", width: 15, align: "center", numFmt: "@" },
    { header: "NIS", width: 11, align: "center", numFmt: "@" },
    { header: "NAMA LENGKAP SISWA", width: 32, align: "left" },
    { header: "KELAS", width: 10, align: "center" },
    { header: "PEMINATAN", width: 15, align: "center" },
    { header: "NAMA ORANG TUA", width: 24, align: "left" },
    { header: "SEM 1", width: 9, align: "right", numFmt: "0.00", isScoreCol: true },
    { header: "SEM 2", width: 9, align: "right", numFmt: "0.00", isScoreCol: true },
    { header: "SEM 3", width: 9, align: "right", numFmt: "0.00", isScoreCol: true },
    { header: "SEM 4", width: 9, align: "right", numFmt: "0.00", isScoreCol: true },
  ];

  if (showSem5) {
    cols.push({
      header: "SEM 5",
      width: 9,
      align: "right",
      numFmt: "0.00",
      isScoreCol: true,
    });
  }

  cols.push(
    {
      header: "RATA-RATA",
      width: 12,
      align: "right",
      numFmt: "0.00",
      isScoreCol: true,
    },
    { header: "PRESTASI", width: 10, align: "right", numFmt: "0.0" },
    { header: "TREN", width: 9, align: "right", numFmt: "+0.00;-0.00;0.00" }
  );

  if (options.includeStatusCol) {
    cols.push({ header: "STATUS ELIGIBLE", width: 20, align: "center" });
  }

  cols.push(
    { header: "KONFIRMASI", width: 14, align: "center" },
    { header: "PILIHAN 1 (PRODI — PTN)", width: 34, align: "left" },
    { header: "PILIHAN 2 (PRODI — PTN)", width: 34, align: "left" }
  );

  if (options.includeNotesCol) {
    cols.push({ header: "KETERANGAN / CATATAN", width: 36, align: "left" });
  }

  addBanner(ws, cols.length, options.title, options.subtitle, options.metaLine);

  ws.columns = cols.map((c) => ({ width: c.width }));

  // Header row (Row 5)
  const headerRowIdx = 5;
  const headerRow = ws.getRow(headerRowIdx);
  headerRow.height = 28;
  cols.forEach((col, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = col.header;
    cell.font = {
      name: "Calibri",
      size: 10,
      bold: true,
      color: { argb: COLORS.white },
    };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: COLORS.slateHeader },
    };
    cell.alignment = {
      horizontal: "center",
      vertical: "middle",
      wrapText: true,
    };
    cell.border = THIN_BORDER;
  });

  const dataStartRow = headerRowIdx + 1;

  students.forEach((s, idx) => {
    const rowIdx = dataStartRow + idx;
    const row = ws.getRow(rowIdx);
    row.height = 21;
    const isEven = idx % 2 === 1;

    const values: (string | number | null)[] = [
      idx + 1,
      s.rank ?? "—",
      s.groupRank ?? "—",
      String(s.nisn),
      s.nis ? String(s.nis) : "—",
      s.name,
      s.className ?? "—",
      s.major,
      s.parentName ?? "—",
      s.semesters[0] > 0 ? Number(s.semesters[0].toFixed(2)) : null,
      s.semesters[1] > 0 ? Number(s.semesters[1].toFixed(2)) : null,
      s.semesters[2] > 0 ? Number(s.semesters[2].toFixed(2)) : null,
      s.semesters[3] > 0 ? Number(s.semesters[3].toFixed(2)) : null,
    ];

    if (showSem5) {
      values.push(s.semesters[4] > 0 ? Number(s.semesters[4].toFixed(2)) : null);
    }

    values.push(
      s.averageScore > 0 ? Number(s.averageScore.toFixed(2)) : null,
      Number(s.achievementPoints.toFixed(1)),
      Number(s.trendSlope.toFixed(2))
    );

    if (options.includeStatusCol) {
      values.push(formatStatusLabel(s.status));
    }

    values.push(
      formatDecisionLabel(s.eligibilityDecision),
      formatChoice(s.universityChoice1Program, s.universityChoice1Name),
      formatChoice(s.universityChoice2Program, s.universityChoice2Name)
    );

    if (options.includeNotesCol) {
      const notes: string[] = [];
      if (s.status === "DECLINED" && s.decisionReason) {
        notes.push(`Mundur: ${s.decisionReason}`);
      }
      if (s.adminIssues.length > 0) {
        notes.push(s.adminIssues.join("; "));
      }
      values.push(notes.join(" | ") || "—");
    }

    const statusColPos = options.includeStatusCol
      ? cols.findIndex((c) => c.header === "STATUS ELIGIBLE") + 1
      : -1;
    const decisionColPos =
      cols.findIndex((c) => c.header === "KONFIRMASI") + 1;
    const avgColPos = cols.findIndex((c) => c.header === "RATA-RATA") + 1;

    values.forEach((val, i) => {
      const colPos = i + 1;
      const cell = row.getCell(colPos);
      cell.value = val;
      cell.border = THIN_BORDER;
      cell.font = {
        name: "Calibri",
        size: 10,
        bold: colPos === avgColPos || colPos === 6,
        color: { argb: COLORS.slateText },
      };
      cell.alignment = {
        horizontal: cols[i].align ?? "left",
        vertical: "middle",
      };
      if (cols[i].numFmt) {
        cell.numFmt = cols[i].numFmt;
      }
      if (isEven) {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: COLORS.zebra },
        };
      }
      if (colPos === statusColPos) {
        styleStatusCell(cell, s.status);
      } else if (colPos === decisionColPos) {
        styleDecisionCell(cell, s.eligibilityDecision);
      }
    });
  });

  // Summary / Average Row
  const dataEndRow = dataStartRow + students.length - 1;
  if (students.length > 0) {
    const footerRowIdx = dataEndRow + 1;
    const footerRow = ws.getRow(footerRowIdx);
    footerRow.height = 24;

    ws.mergeCells(`A${footerRowIdx}:I${footerRowIdx}`);
    const labelCell = footerRow.getCell(1);
    labelCell.value = `RATA-RATA KESELURUHAN (${students.length} SISWA)`;
    labelCell.alignment = { horizontal: "right", vertical: "middle" };

    for (let c = 1; c <= cols.length; c++) {
      const cell = footerRow.getCell(c);
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: COLORS.summaryBg },
      };
      cell.font = {
        name: "Calibri",
        size: 10,
        bold: true,
        color: { argb: COLORS.navy },
      };
      cell.border = SUMMARY_BORDER;

      if (cols[c - 1].isScoreCol) {
        const letter = colLetter(c);
        cell.value = {
          formula: `IFERROR(AVERAGE(${letter}${dataStartRow}:${letter}${dataEndRow}),0)`,
        };
        cell.numFmt = "0.00";
        cell.alignment = { horizontal: "right", vertical: "middle" };
      }
    }

    // Official Signature Block
    if (options.includeSignature) {
      const sigStart = footerRowIdx + 3;
      const dateStr = new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(new Date());

      ws.getCell(`B${sigStart}`).value = "Mengetahui,";
      ws.getCell(`B${sigStart + 1}`).value = `Kepala ${dashboard.school.name}`;
      ws.getCell(`B${sigStart + 5}`).value = "______________________________";
      ws.getCell(`B${sigStart + 6}`).value = "NIP. ........................";

      const rightCol = colLetter(Math.max(10, cols.length - 4));
      ws.getCell(`${rightCol}${sigStart}`).value = `Dicetak pada ${dateStr}`;
      ws.getCell(`${rightCol}${sigStart + 1}`).value = "Ketua Panitia SNPMB / PDSS";
      ws.getCell(`${rightCol}${sigStart + 5}`).value =
        "______________________________";
      ws.getCell(`${rightCol}${sigStart + 6}`).value =
        "NIP. ........................";

      for (const offset of [0, 1, 5, 6]) {
        ws.getCell(`B${sigStart + offset}`).font = {
          name: "Calibri",
          size: 10,
          bold: offset === 1,
          color: { argb: COLORS.slateText },
        };
        ws.getCell(`${rightCol}${sigStart + offset}`).font = {
          name: "Calibri",
          size: 10,
          bold: offset === 1,
          color: { argb: COLORS.slateText },
        };
      }
    }
  }

  // Freeze header row & enable AutoFilter
  ws.views = [{ state: "frozen", ySplit: headerRowIdx, xSplit: 0 }];
  ws.autoFilter = {
    from: { row: headerRowIdx, column: 1 },
    to: { row: Math.max(headerRowIdx, dataEndRow), column: cols.length },
  };
  ws.pageSetup = {
    orientation: "landscape",
    paperSize: 9, // A4
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
  };
}

export async function generatePdssExcelWorkbook(
  dashboard: DashboardPayload
): Promise<Uint8Array> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Sistem Penentuan Siswa Eligible SNPMB";
  wb.created = new Date();
  wb.modified = new Date();

  const exportedAt = formatDateId(new Date());
  const semLabel =
    dashboard.school.activeSemesters === 4 ? "Semester 1–4" : "Semester 1–5";
  const modeLabel =
    dashboard.school.quotaMode === "PER_MAJOR"
      ? "Per Kelompok Peminatan"
      : "Keseluruhan Sekolah";

  const metaLine = `Akreditasi ${dashboard.school.accreditation} (${dashboard.quota.totalPercent}%${dashboard.school.usesERapor ? " termasuk +5% e-Rapor" : ""}) • Mode Kuota: ${modeLabel} • Nilai Aktif: ${semLabel} • Diekspor: ${exportedAt}`;

  // =========================================================================
  // SHEET 1: Ringkasan PDSS
  // =========================================================================
  const wsSummary = wb.addWorksheet("Ringkasan PDSS", {
    properties: { tabColor: { argb: COLORS.indigoDark } },
  });
  addBanner(
    wsSummary,
    11,
    "REKAPITULASI PENENTUAN SISWA ELIGIBLE SNPMB (SNBP) — SIAP PDSS",
    `${dashboard.school.name} • NPSN ${dashboard.school.npsn} • Tahun Ajaran ${dashboard.school.academicYear}`,
    metaLine
  );

  wsSummary.columns = [
    { width: 6 },
    { width: 24 },
    { width: 14 },
    { width: 12 },
    { width: 13 },
    { width: 14 },
    { width: 15 },
    { width: 13 },
    { width: 12 },
    { width: 16 },
    { width: 14 },
  ];

  // Key Profile Cards (Rows 5-9)
  const profilePairs: [string, string | number, string, string | number][] = [
    [
      "Nama Sekolah",
      dashboard.school.name,
      "Total Siswa Kelas XII",
      dashboard.summary.totalStudents,
    ],
    [
      "NPSN",
      dashboard.school.npsn,
      "Total Kuota Eligible",
      `${dashboard.quota.quotaSeats} siswa (${dashboard.quota.totalPercent}%)`,
    ],
    [
      "Akreditasi / e-Rapor",
      `Akreditasi ${dashboard.school.accreditation} (${dashboard.quota.basePercent}%)${dashboard.school.usesERapor ? " + e-Rapor 5%" : ""}`,
      "Eligible Terisi",
      dashboard.summary.eligibleCount,
    ],
    [
      "Mode Kuota & Semester",
      `${modeLabel} • ${semLabel}`,
      "Cadangan / Mundur / Verifikasi",
      `${dashboard.summary.notEligibleCount} / ${dashboard.summary.declinedCount} / ${dashboard.summary.incompleteCount}`,
    ],
  ];

  profilePairs.forEach((pair, idx) => {
    const r = 5 + idx;
    const row = wsSummary.getRow(r);
    row.height = 22;

    wsSummary.mergeCells(`A${r}:B${r}`);
    wsSummary.mergeCells(`C${r}:E${r}`);
    wsSummary.mergeCells(`F${r}:G${r}`);
    wsSummary.mergeCells(`H${r}:K${r}`);

    const cLabel1 = wsSummary.getCell(`A${r}`);
    const cVal1 = wsSummary.getCell(`C${r}`);
    const cLabel2 = wsSummary.getCell(`F${r}`);
    const cVal2 = wsSummary.getCell(`H${r}`);

    cLabel1.value = pair[0];
    cVal1.value = pair[1];
    cLabel2.value = pair[2];
    cVal2.value = pair[3];

    for (const c of [cLabel1, cLabel2]) {
      c.font = {
        name: "Calibri",
        size: 10,
        bold: true,
        color: { argb: COLORS.indigoDark },
      };
      c.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: COLORS.indigoSoft },
      };
      c.alignment = { horizontal: "left", vertical: "middle", indent: 1 };
    }
    for (const c of [cVal1, cVal2]) {
      c.font = {
        name: "Calibri",
        size: 10.5,
        bold: true,
        color: { argb: COLORS.navy },
      };
      c.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: COLORS.white },
      };
      c.alignment = { horizontal: "left", vertical: "middle", indent: 1 };
    }

    for (let col = 1; col <= 11; col++) {
      row.getCell(col).border = THIN_BORDER;
    }
  });

  // Major Breakdown Table Title
  wsSummary.getRow(10).height = 10;
  wsSummary.mergeCells("A11:K11");
  const secTitle = wsSummary.getCell("A11");
  secTitle.value = "RINCIAN KUOTA & STATUS PER KELOMPOK PEMINATAN";
  secTitle.font = {
    name: "Calibri",
    size: 11,
    bold: true,
    color: { argb: COLORS.navy },
  };
  wsSummary.getRow(11).height = 24;
  secTitle.alignment = { horizontal: "left", vertical: "middle" };

  const sumHeaders = [
    "NO",
    "KELOMPOK PEMINATAN",
    "TOTAL SISWA",
    "VALID",
    "KUOTA (%)",
    "KUOTA KURSI",
    "TERISI ELIGIBLE",
    "CADANGAN",
    "MUNDUR",
    "PERLU VERIFIKASI",
    "NILAI CUTOFF",
  ];
  const sumHeaderRow = wsSummary.getRow(12);
  sumHeaderRow.height = 28;
  sumHeaders.forEach((h, i) => {
    const cell = sumHeaderRow.getCell(i + 1);
    cell.value = h;
    cell.font = {
      name: "Calibri",
      size: 10,
      bold: true,
      color: { argb: COLORS.white },
    };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: COLORS.slateHeader },
    };
    cell.alignment = {
      horizontal: "center",
      vertical: "middle",
      wrapText: true,
    };
    cell.border = THIN_BORDER;
  });

  const majorStartRow = 13;
  dashboard.majorBreakdown.forEach((m, idx) => {
    const rIdx = majorStartRow + idx;
    const row = wsSummary.getRow(rIdx);
    row.height = 22;
    const isEven = idx % 2 === 1;

    const vals: (string | number | null)[] = [
      idx + 1,
      m.major,
      m.totalStudents,
      m.validCount,
      dashboard.quota.totalPercent / 100,
      m.quotaSeats,
      m.eligibleCount,
      Math.max(0, m.validCount - m.eligibleCount),
      m.declinedCount,
      m.incompleteCount,
      m.cutoffScore !== null ? Number(m.cutoffScore.toFixed(2)) : null,
    ];

    vals.forEach((v, i) => {
      const cell = row.getCell(i + 1);
      cell.value = v;
      cell.border = THIN_BORDER;
      cell.font = {
        name: "Calibri",
        size: 10,
        bold: i === 1 || i === 6,
        color: {
          argb: i === 6 ? COLORS.emeraldText : COLORS.slateText,
        },
      };
      cell.alignment = {
        horizontal: i === 1 ? "left" : i === 0 ? "center" : "right",
        vertical: "middle",
      };
      if (i === 4) cell.numFmt = "0%";
      if (i === 10) cell.numFmt = "0.00";
      if (isEven) {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: COLORS.zebra },
        };
      }
      if (i === 6) {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: COLORS.emeraldBg },
        };
      }
    });
  });

  if (dashboard.majorBreakdown.length > 0) {
    const majorEndRow = majorStartRow + dashboard.majorBreakdown.length - 1;
    const totalRowIdx = majorEndRow + 1;
    const totalRow = wsSummary.getRow(totalRowIdx);
    totalRow.height = 25;

    wsSummary.mergeCells(`A${totalRowIdx}:B${totalRowIdx}`);
    totalRow.getCell(1).value = "TOTAL SEKOLAH";
    totalRow.getCell(1).alignment = { horizontal: "center", vertical: "middle" };

    const sumCols = [3, 4, 6, 7, 8, 9, 10];
    for (let c = 1; c <= 11; c++) {
      const cell = totalRow.getCell(c);
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: COLORS.summaryBg },
      };
      cell.font = {
        name: "Calibri",
        size: 10.5,
        bold: true,
        color: { argb: COLORS.navy },
      };
      cell.border = SUMMARY_BORDER;

      if (sumCols.includes(c)) {
        const l = colLetter(c);
        cell.value = { formula: `SUM(${l}${majorStartRow}:${l}${majorEndRow})` };
        cell.alignment = { horizontal: "right", vertical: "middle" };
      } else if (c === 5) {
        cell.value = dashboard.quota.totalPercent / 100;
        cell.numFmt = "0%";
        cell.alignment = { horizontal: "right", vertical: "middle" };
      } else if (c === 11) {
        cell.value =
          dashboard.cutoffScore !== null
            ? Number(dashboard.cutoffScore.toFixed(2))
            : null;
        cell.numFmt = "0.00";
        cell.alignment = { horizontal: "right", vertical: "middle" };
      }
    }
  }

  wsSummary.pageSetup = {
    orientation: "landscape",
    paperSize: 9,
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 1,
  };

  // =========================================================================
  // SHEET 2: Siswa Eligible (PDSS)
  // =========================================================================
  const eligibleStudents = dashboard.students
    .filter((s) => s.status === "ELIGIBLE")
    .sort((a, b) => {
      if (dashboard.school.quotaMode === "PER_MAJOR") {
        const majorCmp = a.major.localeCompare(b.major, "id", { numeric: true });
        if (majorCmp !== 0) return majorCmp;
        return (a.groupRank ?? 9999) - (b.groupRank ?? 9999);
      }
      return (a.rank ?? 9999) - (b.rank ?? 9999);
    });

  const wsEligible = wb.addWorksheet("Siswa Eligible (PDSS)", {
    properties: { tabColor: { argb: "FF059669" } },
  });
  buildStudentTableSheet(wsEligible, dashboard, eligibleStudents, {
    title: "DAFTAR RESMI SISWA ELIGIBLE SNPMB (SNBP) — SIAP UPLOAD PDSS",
    subtitle: `${dashboard.school.name} • NPSN ${dashboard.school.npsn} • Total Eligible: ${eligibleStudents.length} Siswa`,
    metaLine,
    includeStatusCol: false,
    includeSignature: true,
  });

  // =========================================================================
  // SHEET 3..N: Per Kelompok Peminatan (Audit Lengkap Eligible + Cadangan)
  // =========================================================================
  for (const majorInfo of dashboard.majorBreakdown) {
    const majorStudents = dashboard.students
      .filter((s) => s.major === majorInfo.major)
      .sort((a, b) => {
        const order = {
          ELIGIBLE: 0,
          NOT_ELIGIBLE: 1,
          DECLINED: 2,
          INCOMPLETE_DATA: 3,
        };
        const statusDiff = order[a.status] - order[b.status];
        if (statusDiff !== 0) return statusDiff;
        return (a.groupRank ?? 9999) - (b.groupRank ?? 9999);
      });

    const sheetName = sanitizeSheetName(majorInfo.major);
    const wsMajor = wb.addWorksheet(sheetName, {
      properties: { tabColor: { argb: "FF4F46E5" } },
    });
    buildStudentTableSheet(wsMajor, dashboard, majorStudents, {
      title: `PEMERINGKATAN LENGKAP ${majorInfo.major.toUpperCase()} — ${dashboard.school.name.toUpperCase()}`,
      subtitle: `Total: ${majorInfo.totalStudents} Siswa • Kuota Eligible: ${majorInfo.quotaSeats} Kursi (${dashboard.quota.totalPercent}%) • Terisi: ${majorInfo.eligibleCount} • Cadangan: ${Math.max(0, majorInfo.validCount - majorInfo.eligibleCount)} • Perlu Verifikasi: ${majorInfo.incompleteCount}`,
      metaLine,
      includeStatusCol: true,
      includeSignature: false,
      includeNotesCol: true,
    });
  }

  // =========================================================================
  // LAST SHEET: Cadangan, Mengundurkan Diri & Perlu Verifikasi
  // =========================================================================
  const nonEligibleStudents = dashboard.students
    .filter((s) => s.status !== "ELIGIBLE")
    .sort((a, b) => {
      const order = {
        INCOMPLETE_DATA: 0,
        DECLINED: 1,
        NOT_ELIGIBLE: 2,
        ELIGIBLE: 3,
      };
      const diff = order[a.status] - order[b.status];
      if (diff !== 0) return diff;
      const majorCmp = a.major.localeCompare(b.major, "id", { numeric: true });
      if (majorCmp !== 0) return majorCmp;
      return (a.groupRank ?? 9999) - (b.groupRank ?? 9999);
    });

  const wsAudit = wb.addWorksheet("Cadangan & Verifikasi", {
    properties: { tabColor: { argb: "FFD97706" } },
  });
  buildStudentTableSheet(wsAudit, dashboard, nonEligibleStudents, {
    title: "DAFTAR SISWA CADANGAN, MENGUNDURKAN DIRI & PERLU VERIFIKASI",
    subtitle: `${dashboard.school.name} • Cadangan: ${dashboard.summary.notEligibleCount} • Mengundurkan Diri: ${dashboard.summary.declinedCount} • Perlu Verifikasi: ${dashboard.summary.incompleteCount}`,
    metaLine,
    includeStatusCol: true,
    includeSignature: false,
    includeNotesCol: true,
  });

  const arrayBuffer = await wb.xlsx.writeBuffer();
  return new Uint8Array(arrayBuffer as ArrayBuffer);
}
