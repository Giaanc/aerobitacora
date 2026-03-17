import {
  emptyAuditMetadata,
  flightCategoryKeys,
  flightConditionKeys,
  flightRoleKeys,
  type AuditMetadata,
  type Count,
  type EntityId,
  type FlightCategoryKey,
  type FlightConditionKey,
  type FlightRoleKey,
  type ISODateString,
  type Minutes
} from "./common";

export type MinutesByCategory = Record<FlightCategoryKey, Minutes>;
export type MinutesByCondition = Record<FlightConditionKey, Minutes>;
export type MinutesByRole = Record<FlightRoleKey, Minutes>;

export interface ApproachSummary {
  count: Count;
  type: string | null;
}

export interface LandingsBreakdown {
  dia: Count;
  noche: Count;
}

export interface FlightEntry {
  id: EntityId;
  pageId: EntityId;
  lineNumber: number;
  date: ISODateString;
  aircraftModel: string;
  aircraftRegistration: string;
  from: string;
  to: string;
  totalMinutes: Minutes;
  categoryMinutes: MinutesByCategory;
  landings: LandingsBreakdown;
  conditions: MinutesByCondition;
  approaches: ApproachSummary;
  simulatorMinutes: Minutes;
  crossCountryMinutes: Minutes;
  soloMinutes: Minutes;
  roleMinutes: MinutesByRole;
  remarks: string;
  raw?: {
    paperColumns: Record<string, string>;
    uncertainFields: string[];
  };
  audit: AuditMetadata;
}

export interface NumericTotals {
  totalMinutes: Minutes;
  categoryMinutes: MinutesByCategory;
  landings: LandingsBreakdown;
  conditions: MinutesByCondition;
  approachesCount: Count;
  simulatorMinutes: Minutes;
  crossCountryMinutes: Minutes;
  soloMinutes: Minutes;
  roleMinutes: MinutesByRole;
}

export interface LogbookPage {
  id: EntityId;
  logbookId: EntityId | null;
  year: number;
  sheetNumber: number;
  bookNumber: number | null;
  referenceImagePath: string | null;
  previousTotals: NumericTotals;
  transcribedPageTotals?: NumericTotals;
  entries: FlightEntry[];
}

export interface Logbook {
  id: EntityId;
  pilotId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface PageRollups {
  page: NumericTotals;
  previous: NumericTotals;
  cumulative: NumericTotals;
}

const buildMinutesRecord = <TKey extends readonly string[]>(keys: TKey) => {
  return keys.reduce<Record<string, Minutes>>((accumulator, key) => {
    accumulator[key] = 0;
    return accumulator;
  }, {});
};

export const createEmptyCategoryMinutes = (): MinutesByCategory => {
  return buildMinutesRecord(flightCategoryKeys) as MinutesByCategory;
};

export const createEmptyConditionMinutes = (): MinutesByCondition => {
  return buildMinutesRecord(flightConditionKeys) as MinutesByCondition;
};

export const createEmptyRoleMinutes = (): MinutesByRole => {
  return buildMinutesRecord(flightRoleKeys) as MinutesByRole;
};

export const createEmptyTotals = (): NumericTotals => ({
  totalMinutes: 0,
  categoryMinutes: createEmptyCategoryMinutes(),
  landings: {
    dia: 0,
    noche: 0
  },
  conditions: createEmptyConditionMinutes(),
  approachesCount: 0,
  simulatorMinutes: 0,
  crossCountryMinutes: 0,
  soloMinutes: 0,
  roleMinutes: createEmptyRoleMinutes()
});

export const createEmptyEntry = (overrides: Partial<FlightEntry>): FlightEntry => ({
  id: "",
  pageId: "",
  lineNumber: 1,
  date: "2024-01-01",
  aircraftModel: "",
  aircraftRegistration: "",
  from: "",
  to: "",
  totalMinutes: 0,
  categoryMinutes: createEmptyCategoryMinutes(),
  landings: {
    dia: 0,
    noche: 0
  },
  conditions: createEmptyConditionMinutes(),
  approaches: {
    count: 0,
    type: null
  },
  simulatorMinutes: 0,
  crossCountryMinutes: 0,
  soloMinutes: 0,
  roleMinutes: createEmptyRoleMinutes(),
  remarks: "",
  raw: {
    paperColumns: {},
    uncertainFields: []
  },
  audit: emptyAuditMetadata(),
  ...overrides
});
