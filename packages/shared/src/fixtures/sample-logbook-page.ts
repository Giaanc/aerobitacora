import {
  createEmptyCategoryMinutes,
  createEmptyConditionMinutes,
  createEmptyRoleMinutes,
  createEmptyTotals,
  createEmptyEntry,
  type FlightEntry,
  type LogbookPage
} from "../domain/logbook";
import type { AuditMetadata } from "../domain/common";
import { hoursTenthsToMinutes } from "../time/minutes";

const pageId = "sheet-2024-12";

const audit: AuditMetadata = {
  createdAt: "2026-03-14T00:00:00.000Z",
  updatedAt: "2026-03-14T00:00:00.000Z",
  deletedAt: null,
  syncStatus: "local"
};

const buildEntry = ({
  id,
  lineNumber,
  date,
  registration,
  from,
  to,
  tenthHours,
  dayLandings,
  ifrTenths,
  crossCountryTenths,
  remark
}: {
  id: string;
  lineNumber: number;
  date: `${number}-${number}-${number}`;
  registration: string;
  from: string;
  to: string;
  tenthHours: number;
  dayLandings: number;
  ifrTenths?: number;
  crossCountryTenths?: number;
  remark: string;
}): FlightEntry => {
  const totalMinutes = hoursTenthsToMinutes(tenthHours);
  const categoryMinutes = createEmptyCategoryMinutes();
  const conditions = createEmptyConditionMinutes();
  const roleMinutes = createEmptyRoleMinutes();

  categoryMinutes.monoMotor = totalMinutes;
  conditions.dia = totalMinutes;
  conditions.ifr = ifrTenths ? hoursTenthsToMinutes(ifrTenths) : 0;
  roleMinutes.pic = totalMinutes;
  roleMinutes.instructionReceived = totalMinutes;

  return createEmptyEntry({
    id,
    pageId,
    lineNumber,
    date,
    aircraftModel: "C172",
    aircraftRegistration: registration,
    from,
    to,
    totalMinutes,
    categoryMinutes,
    landings: {
      dia: dayLandings,
      noche: 0
    },
    conditions,
    crossCountryMinutes: crossCountryTenths ? hoursTenthsToMinutes(crossCountryTenths) : 0,
    roleMinutes,
    remarks: remark,
    audit,
    raw: {
      paperColumns: {
        duracion: tenthHours.toFixed(1),
        aterrizajesDia: String(dayLandings)
      },
      uncertainFields: []
    }
  });
};

const entries: FlightEntry[] = [
  buildEntry({
    id: "entry-1",
    lineNumber: 1,
    date: "2024-11-06",
    registration: "CAIV",
    from: "SCAN",
    to: "LOCAL",
    tenthHours: 1.3,
    dayLandings: 4,
    remark: "CPL reciente"
  }),
  buildEntry({
    id: "entry-2",
    lineNumber: 2,
    date: "2024-11-19",
    registration: "CCAE",
    from: "SCAN",
    to: "LOCAL",
    tenthHours: 1.3,
    dayLandings: 7,
    remark: "CPL MB4 dual"
  }),
  buildEntry({
    id: "entry-3",
    lineNumber: 3,
    date: "2024-11-25",
    registration: "CAIV",
    from: "SCAN",
    to: "SCAN",
    tenthHours: 1.0,
    dayLandings: 1,
    remark: "IFR ZAC canc."
  }),
  buildEntry({
    id: "entry-4",
    lineNumber: 4,
    date: "2024-12-23",
    registration: "CAAZ",
    from: "SCAN",
    to: "LOCAL",
    tenthHours: 1.3,
    dayLandings: 8,
    remark: "CPL MB1 RE"
  }),
  buildEntry({
    id: "entry-5",
    lineNumber: 5,
    date: "2024-12-27",
    registration: "CAAZ",
    from: "SCAN",
    to: "SCAN",
    tenthHours: 2.4,
    dayLandings: 2,
    ifrTenths: 2.4,
    remark: "IFR1 RE"
  }),
  buildEntry({
    id: "entry-6",
    lineNumber: 6,
    date: "2024-12-29",
    registration: "CCAK",
    from: "SCAN",
    to: "SCCH",
    tenthHours: 2.2,
    dayLandings: 1,
    crossCountryTenths: 2.2,
    remark: "CPL NAV 2 (1)"
  }),
  buildEntry({
    id: "entry-7",
    lineNumber: 7,
    date: "2024-12-28",
    registration: "CCAK",
    from: "SCCH",
    to: "SCAN",
    tenthHours: 0.5,
    dayLandings: 1,
    crossCountryTenths: 0.5,
    remark: "CPL NAV 2 (2)"
  }),
  buildEntry({
    id: "entry-8",
    lineNumber: 8,
    date: "2025-01-13",
    registration: "CCAK",
    from: "SCCH",
    to: "SCAN",
    tenthHours: 2.8,
    dayLandings: 4,
    crossCountryTenths: 2.8,
    remark: "CPL final de curso"
  })
];

const previousTotals = createEmptyTotals();
previousTotals.totalMinutes = hoursTenthsToMinutes(155.7);
previousTotals.categoryMinutes.monoMotor = hoursTenthsToMinutes(143.7);
previousTotals.landings.dia = 248;
previousTotals.conditions.dia = hoursTenthsToMinutes(151.2);
previousTotals.conditions.ifr = hoursTenthsToMinutes(47.0);
previousTotals.crossCountryMinutes = hoursTenthsToMinutes(98.1);
previousTotals.roleMinutes.pic = hoursTenthsToMinutes(155.7);
previousTotals.roleMinutes.instructionReceived = hoursTenthsToMinutes(130.5);

export const sampleLogbookPage: LogbookPage = {
  id: pageId,
  logbookId: null,
  year: 2024,
  sheetNumber: 12,
  bookNumber: null,
  referenceImagePath: "logbook-page.png",
  previousTotals,
  entries
};
