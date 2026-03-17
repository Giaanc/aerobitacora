import ExcelJS from "exceljs";
import type { FlightEntry, LogbookPage } from "@aerobitacora/shared";

// ─── Palette (ARGB — "FF" prefix = fully opaque) ─────────────────────────────
const PAL = {
  navyDark:    "FF0B2545",
  navyMid:     "FF163A5F",
  teal:        "FF1B6D7A",
  tealLight:   "FFD6EBF0",
  white:       "FFFFFFFF",
  rowOdd:      "FFF2F9FB",
  rowEven:     "FFFFFFFF",
  goldBg:      "FFFFF8DC",
  goldBorder:  "FFC8A040",
  border:      "FF8EAFC0",
  borderLight: "FFB5D2E0",
  textDark:    "FF0B2545",
  textLight:   "FFE8F4F8",
  textGold:    "FF8B6914",
} as const;

// ─── Column definitions ───────────────────────────────────────────────────────
interface ColDef {
  key: string;
  width: number;
  header: string;
  numFmt?: string;
  halign: "left" | "right" | "center";
}

const COLS: ColDef[] = [
  // General
  { key: "year",    width: 6,  header: "Año",          halign: "center" },
  { key: "sheet",   width: 6,  header: "Hoja",         halign: "center" },
  { key: "book",    width: 6,  header: "Libro",        halign: "center" },
  { key: "line",    width: 6,  header: "Línea",        halign: "center" },
  // Date
  { key: "date",    width: 11, header: "Fecha",        halign: "center" },
  // Aircraft
  { key: "model",   width: 13, header: "Modelo",       halign: "left"   },
  { key: "reg",     width: 10, header: "Matrícula",    halign: "center" },
  // Route
  { key: "from",    width: 7,  header: "Desde",        halign: "center" },
  { key: "to",      width: 7,  header: "Hasta",        halign: "center" },
  // Aircraft categories (hours)
  { key: "total",   width: 8,  header: "Total",        numFmt: "0.0", halign: "right" },
  { key: "la",      width: 7,  header: "L.A.",         numFmt: "0.0", halign: "right" },
  { key: "mono",    width: 7,  header: "Mono",         numFmt: "0.0", halign: "right" },
  { key: "multi",   width: 7,  header: "Multi",        numFmt: "0.0", halign: "right" },
  { key: "turboH",  width: 8,  header: "T.Hélice",     numFmt: "0.0", halign: "right" },
  { key: "turboJ",  width: 7,  header: "T.Jet",        numFmt: "0.0", halign: "right" },
  { key: "heli",    width: 9,  header: "Helicóptero",  numFmt: "0.0", halign: "right" },
  { key: "plane",   width: 9,  header: "Planeador",    numFmt: "0.0", halign: "right" },
  { key: "ultr",    width: 9,  header: "A.L./Ultr.",   numFmt: "0.0", halign: "right" },
  // Conditions (hours)
  { key: "conDia",   width: 7, header: "Día",          numFmt: "0.0", halign: "right" },
  { key: "conNoche", width: 7, header: "Noche",        numFmt: "0.0", halign: "right" },
  { key: "conIfr",   width: 7, header: "IFR",          numFmt: "0.0", halign: "right" },
  // Landings
  { key: "ldgDay",   width: 7, header: "Día",          numFmt: "0",   halign: "center" },
  { key: "ldgNight", width: 8, header: "Noche",        numFmt: "0",   halign: "center" },
  // Approaches
  { key: "apprCnt",  width: 7, header: "Cant.",        numFmt: "0",   halign: "center" },
  { key: "apprType", width: 9, header: "Tipo",         halign: "center" },
  // Special (hours)
  { key: "sim",      width: 7, header: "Sim.",         numFmt: "0.0", halign: "right" },
  { key: "cross",    width: 8, header: "Travesía",     numFmt: "0.0", halign: "right" },
  { key: "solo",     width: 7, header: "Solo",         numFmt: "0.0", halign: "right" },
  // Roles (hours)
  { key: "pic",      width: 7, header: "PIC",          numFmt: "0.0", halign: "right" },
  { key: "sic",      width: 7, header: "SIC",          numFmt: "0.0", halign: "right" },
  { key: "irecv",    width: 9, header: "I.Recibida",   numFmt: "0.0", halign: "right" },
  { key: "instr",    width: 9, header: "Instructor",   numFmt: "0.0", halign: "right" },
  // Remarks
  { key: "remarks",  width: 30, header: "Observaciones", halign: "left" },
];

const NC = COLS.length; // 33 columns

// ─── Column groups (1-indexed) ────────────────────────────────────────────────
const GROUPS = [
  { label: "GENERAL",                   from: 1,  to: 4  },
  { label: "FECHA",                      from: 5,  to: 5  },
  { label: "AERONAVE",                   from: 6,  to: 7  },
  { label: "RUTA",                       from: 8,  to: 9  },
  { label: "CATEGORÍAS DE AERONAVE (hrs)", from: 10, to: 18 },
  { label: "CONDICIONES (hrs)",          from: 19, to: 21 },
  { label: "ATERRIZAJES",               from: 22, to: 23 },
  { label: "APROXIMACIONES",            from: 24, to: 25 },
  { label: "ESPECIAL (hrs)",            from: 26, to: 28 },
  { label: "ROLES (hrs)",               from: 29, to: 32 },
  { label: "OBSERVACIONES",             from: 33, to: 33 },
] as const;

// ─── Style helpers ────────────────────────────────────────────────────────────
const argb = (hex: string): ExcelJS.Color => ({ argb: hex } as ExcelJS.Color);
const solidFill = (hex: string): ExcelJS.Fill => ({
  type: "pattern",
  pattern: "solid",
  fgColor: argb(hex),
});
const thinBorder = (hex: string): Partial<ExcelJS.Border> => ({
  style: "thin",
  color: argb(hex),
});
const allBorders = (
  style: ExcelJS.BorderStyle,
  hex: string
): Partial<ExcelJS.Borders> => {
  const side: Partial<ExcelJS.Border> = { style, color: argb(hex) };
  return { top: side, left: side, bottom: side, right: side };
};

// ─── Data helpers ─────────────────────────────────────────────────────────────
const toTenthHours = (minutes: number): number => Math.round(minutes / 6) / 10;

function sortedPages(pages: LogbookPage[]): LogbookPage[] {
  return [...pages].sort((a, b) => {
    if (a.year !== b.year) return a.year - b.year;
    if ((a.bookNumber ?? 0) !== (b.bookNumber ?? 0))
      return (a.bookNumber ?? 0) - (b.bookNumber ?? 0);
    return a.sheetNumber - b.sheetNumber;
  });
}

function entryToValues(
  entry: FlightEntry,
  page: LogbookPage
): (string | number)[] {
  return [
    page.year,
    page.sheetNumber,
    page.bookNumber ?? "",
    entry.lineNumber,
    entry.date,
    entry.aircraftModel,
    entry.aircraftRegistration,
    entry.from,
    entry.to,
    toTenthHours(entry.totalMinutes),
    toTenthHours(entry.categoryMinutes.la),
    toTenthHours(entry.categoryMinutes.monoMotor),
    toTenthHours(entry.categoryMinutes.multiMotor),
    toTenthHours(entry.categoryMinutes.turboHelice),
    toTenthHours(entry.categoryMinutes.turboJet),
    toTenthHours(entry.categoryMinutes.helicoptero),
    toTenthHours(entry.categoryMinutes.planeador),
    toTenthHours(entry.categoryMinutes.aeronaveLivianaUltraliviano),
    toTenthHours(entry.conditions.dia),
    toTenthHours(entry.conditions.noche),
    toTenthHours(entry.conditions.ifr),
    entry.landings.dia,
    entry.landings.noche,
    entry.approaches.count,
    entry.approaches.type ?? "",
    toTenthHours(entry.simulatorMinutes),
    toTenthHours(entry.crossCountryMinutes),
    toTenthHours(entry.soloMinutes),
    toTenthHours(entry.roleMinutes.pic),
    toTenthHours(entry.roleMinutes.sic),
    toTenthHours(entry.roleMinutes.instructionReceived),
    toTenthHours(entry.roleMinutes.instructor),
    entry.remarks,
  ];
}

// ─── Main entries sheet ───────────────────────────────────────────────────────
function buildEntriesSheet(
  workbook: ExcelJS.Workbook,
  pages: LogbookPage[],
  pilotName?: string
): void {
  const sheet = workbook.addWorksheet("Bitácora de Vuelo", {
    views: [{ state: "frozen", ySplit: 4 }],
    pageSetup: {
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      paperSize: 9, // A4
    },
  });

  // Column widths
  COLS.forEach((col, i) => {
    sheet.getColumn(i + 1).width = col.width;
  });

  // ── Row 1: Title ─────────────────────────────────────────────────────────
  sheet.getRow(1).height = 34;
  sheet.mergeCells(1, 1, 1, NC);
  const titleCell = sheet.getCell(1, 1);
  titleCell.value = "✈   AEROBITACORA  —  BITÁCORA DE VUELO";
  titleCell.font = { bold: true, size: 14, name: "Calibri", color: argb(PAL.textLight) };
  titleCell.alignment = { horizontal: "center", vertical: "middle" };
  titleCell.fill = solidFill(PAL.navyDark);

  // ── Row 2: Pilot / export date ────────────────────────────────────────────
  sheet.getRow(2).height = 18;
  const mid = Math.ceil(NC / 2);
  sheet.mergeCells(2, 1, 2, mid);
  sheet.mergeCells(2, mid + 1, 2, NC);

  const subLeft = sheet.getCell(2, 1);
  subLeft.value = `Piloto: ${pilotName ?? "—"}`;
  subLeft.font = { size: 10, name: "Calibri", color: argb(PAL.textLight) };
  subLeft.alignment = { horizontal: "left", vertical: "middle", indent: 2 };
  subLeft.fill = solidFill(PAL.navyMid);

  const subRight = sheet.getCell(2, mid + 1);
  subRight.value = `Exportado: ${new Date().toLocaleDateString("es-CO", {
    year: "numeric",
    month: "long",
    day: "numeric",
  })}`;
  subRight.font = { size: 10, name: "Calibri", color: argb(PAL.textLight) };
  subRight.alignment = { horizontal: "right", vertical: "middle", indent: 2 };
  subRight.fill = solidFill(PAL.navyMid);

  // ── Row 3: Group headers ──────────────────────────────────────────────────
  sheet.getRow(3).height = 22;
  for (const g of GROUPS) {
    if (g.from < g.to) sheet.mergeCells(3, g.from, 3, g.to);
    const cell = sheet.getCell(3, g.from);
    cell.value = g.label;
    cell.font = { bold: true, size: 8, name: "Calibri", color: argb(PAL.white) };
    cell.alignment = { horizontal: "center", vertical: "middle" };
    cell.fill = solidFill(PAL.teal);
    cell.border = allBorders("thin", PAL.border);
  }

  // ── Row 4: Column headers ─────────────────────────────────────────────────
  sheet.getRow(4).height = 28;
  COLS.forEach((col, i) => {
    const cell = sheet.getCell(4, i + 1);
    cell.value = col.header;
    cell.font = { bold: true, size: 8, name: "Calibri", color: argb(PAL.textDark) };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.fill = solidFill(PAL.tealLight);
    cell.border = allBorders("thin", PAL.border);
  });

  // ── Data rows ─────────────────────────────────────────────────────────────
  const sorted = sortedPages(pages);
  let rowIdx = 5;
  const totals = new Array<number>(NC).fill(0);

  for (const page of sorted) {
    for (const entry of page.entries) {
      const values = entryToValues(entry, page);
      const isOdd = rowIdx % 2 === 1;
      const rowFill = solidFill(isOdd ? PAL.rowOdd : PAL.rowEven);

      sheet.getRow(rowIdx).height = 15;
      values.forEach((val, i) => {
        const col = COLS[i]!;
        const cell = sheet.getCell(rowIdx, i + 1);
        cell.value = val as ExcelJS.CellValue;
        cell.font = { size: 9, name: "Calibri", color: argb(PAL.textDark) };
        cell.alignment = { horizontal: col.halign, vertical: "middle" };
        cell.fill = rowFill;
        cell.border = {
          top: thinBorder(PAL.borderLight),
          bottom: thinBorder(PAL.borderLight),
          left: thinBorder(PAL.borderLight),
          right: thinBorder(PAL.border),
        };
        if (col.numFmt) {
          cell.numFmt = col.numFmt;
          if (typeof val === "number") totals[i] = (totals[i] ?? 0) + val;
        }
      });
      rowIdx++;
    }
  }

  // ── Totals row ────────────────────────────────────────────────────────────
  sheet.getRow(rowIdx).height = 18;
  // Numeric cells first (to avoid merge conflict on label columns)
  COLS.forEach((col, i) => {
    if (i >= 9 && col.numFmt) {
      const cell = sheet.getCell(rowIdx, i + 1);
      cell.value = Math.round((totals[i] ?? 0) * 10) / 10;
      cell.numFmt = col.numFmt;
      cell.font = { bold: true, size: 9, name: "Calibri", color: argb(PAL.textGold) };
      cell.alignment = { horizontal: "right", vertical: "middle" };
      cell.fill = solidFill(PAL.goldBg);
      cell.border = allBorders("medium", PAL.goldBorder);
    } else if (i < 9) {
      const cell = sheet.getCell(rowIdx, i + 1);
      cell.fill = solidFill(PAL.goldBg);
      cell.border = allBorders("medium", PAL.goldBorder);
    } else {
      // non-numeric non-leading cells (approach type, remarks)
      const cell = sheet.getCell(rowIdx, i + 1);
      cell.fill = solidFill(PAL.goldBg);
      cell.border = allBorders("medium", PAL.goldBorder);
    }
  });
  // Merge label across first 9 columns
  sheet.mergeCells(rowIdx, 1, rowIdx, 9);
  const totalsLabel = sheet.getCell(rowIdx, 1);
  totalsLabel.value = `TOTALES  (${rowIdx - 5} entradas)`;
  totalsLabel.font = { bold: true, size: 9, name: "Calibri", color: argb(PAL.textGold) };
  totalsLabel.alignment = { horizontal: "center", vertical: "middle" };
  totalsLabel.fill = solidFill(PAL.goldBg);
  totalsLabel.border = allBorders("medium", PAL.goldBorder);
}

// ─── Summary by year sheet ────────────────────────────────────────────────────
interface YearRow {
  year: number;
  pages: number;
  entries: number;
  total: number;
  la: number;
  mono: number;
  multi: number;
  conDia: number;
  conNoche: number;
  conIfr: number;
  sim: number;
  cross: number;
  solo: number;
  pic: number;
  sic: number;
  irecv: number;
  instr: number;
}

const SUM_COLS: Array<{ key: keyof YearRow; header: string; width: number }> = [
  { key: "year",     header: "Año",        width: 7  },
  { key: "pages",    header: "Hojas",      width: 7  },
  { key: "entries",  header: "Entradas",   width: 9  },
  { key: "total",    header: "Total (hrs)", width: 10 },
  { key: "la",       header: "L.A.",       width: 8  },
  { key: "mono",     header: "Mono Motor", width: 10 },
  { key: "multi",    header: "Multi Motor",width: 10 },
  { key: "conDia",   header: "Día",        width: 8  },
  { key: "conNoche", header: "Noche",      width: 8  },
  { key: "conIfr",   header: "IFR",        width: 8  },
  { key: "sim",      header: "Simulador",  width: 9  },
  { key: "cross",    header: "Travesía",   width: 9  },
  { key: "solo",     header: "Solo",       width: 8  },
  { key: "pic",      header: "PIC",        width: 8  },
  { key: "sic",      header: "SIC",        width: 8  },
  { key: "irecv",    header: "I.Recibida", width: 10 },
  { key: "instr",    header: "Instructor", width: 10 },
];

function buildSummarySheet(workbook: ExcelJS.Workbook, pages: LogbookPage[]): void {
  const sheet = workbook.addWorksheet("Resumen por Año", {
    views: [{ state: "frozen", ySplit: 3 }],
  });

  const SC = SUM_COLS.length;

  SUM_COLS.forEach((col, i) => {
    sheet.getColumn(i + 1).width = col.width;
  });

  // Row 1: Title
  sheet.getRow(1).height = 30;
  sheet.mergeCells(1, 1, 1, SC);
  const title = sheet.getCell(1, 1);
  title.value = "✈   AEROBITACORA  —  RESUMEN DE HORAS POR AÑO";
  title.font = { bold: true, size: 13, name: "Calibri", color: argb(PAL.textLight) };
  title.alignment = { horizontal: "center", vertical: "middle" };
  title.fill = solidFill(PAL.navyDark);

  // Row 2: Subtitle
  sheet.getRow(2).height = 16;
  sheet.mergeCells(2, 1, 2, SC);
  const subtitle = sheet.getCell(2, 1);
  subtitle.value = `Exportado: ${new Date().toLocaleDateString("es-CO", {
    year: "numeric",
    month: "long",
    day: "numeric",
  })}`;
  subtitle.font = { size: 9, name: "Calibri", color: argb(PAL.textLight) };
  subtitle.alignment = { horizontal: "right", vertical: "middle", indent: 2 };
  subtitle.fill = solidFill(PAL.navyMid);

  // Row 3: Column headers
  sheet.getRow(3).height = 22;
  SUM_COLS.forEach((col, i) => {
    const cell = sheet.getCell(3, i + 1);
    cell.value = col.header;
    cell.font = { bold: true, size: 9, name: "Calibri", color: argb(PAL.textDark) };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.fill = solidFill(PAL.tealLight);
    cell.border = allBorders("thin", PAL.border);
  });

  // Aggregate by year
  const byYear = new Map<number, YearRow>();
  for (const page of sortedPages(pages)) {
    if (!byYear.has(page.year)) {
      byYear.set(page.year, {
        year: page.year,
        pages: 0, entries: 0,
        total: 0, la: 0, mono: 0, multi: 0,
        conDia: 0, conNoche: 0, conIfr: 0,
        sim: 0, cross: 0, solo: 0,
        pic: 0, sic: 0, irecv: 0, instr: 0,
      });
    }
    const yr = byYear.get(page.year)!;
    yr.pages++;
    for (const e of page.entries) {
      yr.entries++;
      yr.total  += e.totalMinutes;
      yr.la     += e.categoryMinutes.la;
      yr.mono   += e.categoryMinutes.monoMotor;
      yr.multi  += e.categoryMinutes.multiMotor;
      yr.conDia   += e.conditions.dia;
      yr.conNoche += e.conditions.noche;
      yr.conIfr   += e.conditions.ifr;
      yr.sim    += e.simulatorMinutes;
      yr.cross  += e.crossCountryMinutes;
      yr.solo   += e.soloMinutes;
      yr.pic    += e.roleMinutes.pic;
      yr.sic    += e.roleMinutes.sic;
      yr.irecv  += e.roleMinutes.instructionReceived;
      yr.instr  += e.roleMinutes.instructor;
    }
  }

  // Data rows (one per year)
  const numericKeys: Array<keyof YearRow> = [
    "total","la","mono","multi","conDia","conNoche","conIfr",
    "sim","cross","solo","pic","sic","irecv","instr",
  ];
  let dataRowIdx = 4;
  const grandTotals: Partial<Record<keyof YearRow, number>> = {};

  Array.from(byYear.values()).forEach((yr, yi) => {
    const isOdd = yi % 2 === 0;
    sheet.getRow(dataRowIdx).height = 16;
    SUM_COLS.forEach((col, i) => {
      const cell = sheet.getCell(dataRowIdx, i + 1);
      const raw = yr[col.key];
      const isNum = numericKeys.includes(col.key);
      cell.value = isNum ? toTenthHours(raw as number) : (raw as string | number);
      cell.font = { size: 9, name: "Calibri", color: argb(PAL.textDark) };
      cell.alignment = {
        horizontal: isNum || col.key === "year" || col.key === "pages" || col.key === "entries"
          ? (isNum ? "right" : "center")
          : "center",
        vertical: "middle",
      };
      cell.fill = solidFill(isOdd ? PAL.rowOdd : PAL.rowEven);
      cell.border = allBorders("thin", PAL.borderLight);
      if (isNum) {
        cell.numFmt = "0.0";
        grandTotals[col.key] = (grandTotals[col.key] ?? 0) + (raw as number);
      }
    });
    dataRowIdx++;
  });

  // Grand total row
  sheet.getRow(dataRowIdx).height = 18;
  SUM_COLS.forEach((col, i) => {
    const isNum = numericKeys.includes(col.key);
    const cell = sheet.getCell(dataRowIdx, i + 1);
    if (i === 0) {
      cell.value = "TOTAL";
    } else if (col.key === "pages" || col.key === "entries") {
      cell.value = Array.from(byYear.values()).reduce<number>(
        (sum, yr) => sum + (yr[col.key] as number), 0
      );
    } else if (isNum) {
      cell.value = toTenthHours((grandTotals[col.key] ?? 0));
      cell.numFmt = "0.0";
    } else {
      cell.value = "";
    }
    cell.font = { bold: true, size: 9, name: "Calibri", color: argb(PAL.textGold) };
    cell.alignment = {
      horizontal: isNum || col.key === "pages" || col.key === "entries" ? "right" : "center",
      vertical: "middle",
    };
    cell.fill = solidFill(PAL.goldBg);
    cell.border = allBorders("medium", PAL.goldBorder);
  });
}

// ─── Public API ───────────────────────────────────────────────────────────────
export async function generateXlsxBuffer(
  pages: LogbookPage[],
  pilotName?: string
): Promise<Uint8Array> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "AeroBitacora";
  workbook.created = new Date();
  workbook.modified = new Date();

  buildEntriesSheet(workbook, pages, pilotName);
  buildSummarySheet(workbook, pages);

  const buf = await workbook.xlsx.writeBuffer();
  return new Uint8Array(buf as ArrayBuffer);
}
