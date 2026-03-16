import type { FlightEntry, LogbookPage } from "../domain/logbook";
import { formatMinutesAsTenths } from "../time/minutes";

const csvCell = (value: string | number | null | undefined): string => {
  const str = value == null ? "" : String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

const minutesToHours = (minutes: number): string =>
  formatMinutesAsTenths(minutes);

const CSV_HEADERS = [
  "Año",
  "Hoja",
  "Libro",
  "Linea",
  "Fecha",
  "Modelo Aeronave",
  "Matricula",
  "Desde",
  "Hasta",
  "Total (hrs)",
  "Noche (hrs)",
  "Travesia (hrs)",
  "IFR (hrs)",
  "Aterr. Dia",
  "Aterr. Noche",
  "Aprox.",
  "Tipo Aprox.",
  "Simulador (hrs)",
  "Solo (hrs)",
  "PIC (hrs)",
  "SIC (hrs)",
  "Instrucción Recibida (hrs)",
  "Instructor (hrs)",
  "Mono Motor (hrs)",
  "Multi Motor (hrs)",
  "Observaciones"
];

const entryToCsvRow = (entry: FlightEntry, page: LogbookPage): string[] => [
  csvCell(page.year),
  csvCell(page.sheetNumber),
  csvCell(page.bookNumber),
  csvCell(entry.lineNumber),
  csvCell(entry.date),
  csvCell(entry.aircraftModel),
  csvCell(entry.aircraftRegistration),
  csvCell(entry.from),
  csvCell(entry.to),
  csvCell(minutesToHours(entry.totalMinutes)),
  csvCell(minutesToHours(entry.conditions.noche)),
  csvCell(minutesToHours(entry.crossCountryMinutes)),
  csvCell(minutesToHours(entry.conditions.ifr)),
  csvCell(entry.landings.dia),
  csvCell(entry.landings.noche),
  csvCell(entry.approaches.count),
  csvCell(entry.approaches.type),
  csvCell(minutesToHours(entry.simulatorMinutes)),
  csvCell(minutesToHours(entry.soloMinutes)),
  csvCell(minutesToHours(entry.roleMinutes.pic)),
  csvCell(minutesToHours(entry.roleMinutes.sic)),
  csvCell(minutesToHours(entry.roleMinutes.instructionReceived)),
  csvCell(minutesToHours(entry.roleMinutes.instructor)),
  csvCell(minutesToHours(entry.categoryMinutes.monoMotor)),
  csvCell(minutesToHours(entry.categoryMinutes.multiMotor)),
  csvCell(entry.remarks)
];

export const pagesToCsv = (pages: LogbookPage[]): string => {
  const headerRow = CSV_HEADERS.map(csvCell).join(",");
  const rows: string[] = [headerRow];

  const sorted = [...pages].sort((a, b) => {
    if (a.year !== b.year) return a.year - b.year;
    if ((a.bookNumber ?? 0) !== (b.bookNumber ?? 0)) return (a.bookNumber ?? 0) - (b.bookNumber ?? 0);
    return a.sheetNumber - b.sheetNumber;
  });

  for (const page of sorted) {
    for (const entry of page.entries) {
      rows.push(entryToCsvRow(entry, page).join(","));
    }
  }

  return rows.join("\r\n");
};

export const pagesToJson = (pages: LogbookPage[]): string =>
  JSON.stringify({ exportedAt: new Date().toISOString(), pages }, null, 2);
