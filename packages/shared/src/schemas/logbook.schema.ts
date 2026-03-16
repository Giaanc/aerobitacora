import { z } from "zod";
import type { ISODateString, UtcTimestampString } from "../domain/common";

const minuteSchema = z.number().int().nonnegative();
const countSchema = z.number().int().nonnegative();
const isoDateSchema = z.custom<ISODateString>(
  (value) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value),
  {
    message: "Expected a date in YYYY-MM-DD format."
  }
);
const utcTimestampSchema = z.custom<UtcTimestampString>(
  (value) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}T.*Z$/.test(value),
  {
    message: "Expected a UTC timestamp ending in Z."
  }
);

export const auditMetadataSchema = z.object({
  createdAt: utcTimestampSchema,
  updatedAt: utcTimestampSchema,
  deletedAt: utcTimestampSchema.nullable(),
  syncStatus: z.enum(["local", "synced", "conflict"])
});

export const categoryMinutesSchema = z.object({
  la: minuteSchema,
  monoMotor: minuteSchema,
  multiMotor: minuteSchema,
  turboHelice: minuteSchema,
  turboJet: minuteSchema,
  helicoptero: minuteSchema,
  planeador: minuteSchema,
  aeronaveLivianaUltraliviano: minuteSchema
});

export const conditionsSchema = z.object({
  dia: minuteSchema,
  noche: minuteSchema,
  ifr: minuteSchema
});

export const roleMinutesSchema = z.object({
  pic: minuteSchema,
  sic: minuteSchema,
  instructionReceived: minuteSchema,
  instructor: minuteSchema
});

export const numericTotalsSchema = z.object({
  totalMinutes: minuteSchema,
  categoryMinutes: categoryMinutesSchema,
  landings: z.object({
    dia: countSchema,
    noche: countSchema
  }),
  conditions: conditionsSchema,
  approachesCount: countSchema,
  simulatorMinutes: minuteSchema,
  crossCountryMinutes: minuteSchema,
  soloMinutes: minuteSchema,
  roleMinutes: roleMinutesSchema
});

export const flightEntrySchema = z.object({
  id: z.string().min(1),
  pageId: z.string().min(1),
  lineNumber: z.number().int().positive(),
  date: isoDateSchema,
  aircraftModel: z.string().min(1),
  aircraftRegistration: z.string().min(1),
  from: z.string().min(1),
  to: z.string().min(1),
  totalMinutes: minuteSchema,
  categoryMinutes: categoryMinutesSchema,
  landings: z.object({
    dia: countSchema,
    noche: countSchema
  }),
  conditions: conditionsSchema,
  approaches: z.object({
    count: countSchema,
    type: z.string().nullable()
  }),
  simulatorMinutes: minuteSchema,
  crossCountryMinutes: minuteSchema,
  soloMinutes: minuteSchema,
  roleMinutes: roleMinutesSchema,
  remarks: z.string(),
  raw: z
    .object({
      paperColumns: z.record(z.string(), z.string()),
      uncertainFields: z.array(z.string())
    })
    .optional(),
  audit: auditMetadataSchema
});

export const logbookPageSchema = z.object({
  id: z.string().min(1),
  logbookId: z.string().nullable().default(null),
  year: z.number().int().min(1900).max(2100),
  sheetNumber: z.number().int().positive(),
  bookNumber: z.number().int().positive().nullable(),
  referenceImagePath: z.string().nullable(),
  previousTotals: numericTotalsSchema,
  transcribedPageTotals: numericTotalsSchema.optional(),
  entries: z.array(flightEntrySchema)
});

export const logbookSchema = z.object({
  id: z.string().min(1),
  pilotId: z.string().min(1),
  title: z.string().min(1).max(100),
  createdAt: z.string(),
  updatedAt: z.string()
});
