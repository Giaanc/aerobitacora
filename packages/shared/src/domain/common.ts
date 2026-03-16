export type Minutes = number;
export type Count = number;
export type EntityId = string;
export type ISODateString = `${number}-${number}-${number}`;
export type UtcTimestampString = `${string}Z`;

export type SyncStatus = "local" | "synced" | "conflict";
export type RepositorySyncState = SyncStatus | "error";

export interface AuditMetadata {
  createdAt: UtcTimestampString;
  updatedAt: UtcTimestampString;
  deletedAt: UtcTimestampString | null;
  syncStatus: SyncStatus;
}

export const flightCategoryKeys = [
  "la",
  "monoMotor",
  "multiMotor",
  "turboHelice",
  "turboJet",
  "helicoptero",
  "planeador",
  "aeronaveLivianaUltraliviano"
] as const;

export type FlightCategoryKey = (typeof flightCategoryKeys)[number];

export const flightConditionKeys = ["dia", "noche", "ifr"] as const;

export type FlightConditionKey = (typeof flightConditionKeys)[number];

export const flightRoleKeys = ["pic", "sic", "instructionReceived", "instructor"] as const;

export type FlightRoleKey = (typeof flightRoleKeys)[number];

export const flightCategoryLabels: Record<FlightCategoryKey, string> = {
  la: "L.A.",
  monoMotor: "Mono motor",
  multiMotor: "Multi motor",
  turboHelice: "Turbo helice",
  turboJet: "Turbo jet",
  helicoptero: "Helicoptero",
  planeador: "Planeador",
  aeronaveLivianaUltraliviano: "Aer. liviana / ultraliviano"
};

export const flightConditionLabels: Record<FlightConditionKey, string> = {
  dia: "Dia",
  noche: "Noche",
  ifr: "IFR"
};

export const flightRoleLabels: Record<FlightRoleKey, string> = {
  pic: "Piloto al mando (PIC)",
  sic: "Copiloto (SIC)",
  instructionReceived: "Instruccion recibida",
  instructor: "Como instructor"
};

export const emptyAuditMetadata = (): AuditMetadata => ({
  createdAt: new Date(0).toISOString() as UtcTimestampString,
  updatedAt: new Date(0).toISOString() as UtcTimestampString,
  deletedAt: null,
  syncStatus: "local"
});

export const createUtcTimestamp = (value: Date = new Date()): UtcTimestampString => {
  return value.toISOString() as UtcTimestampString;
};

export const createEntityId = (prefix: string = "entity"): EntityId => {
  const randomPart = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${randomPart}`;
};
