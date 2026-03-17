import { z } from "zod";
import { flightEntrySchema, logbookPageSchema, logbookSchema } from "../schemas/logbook.schema";
import type { SyncDeletePayload } from "./contracts";

const utcTimestampSchema = z.custom<`${string}Z`>(
  (value) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}T.*Z$/.test(value),
  {
    message: "Expected a UTC timestamp ending in Z."
  }
);

export const syncDeletePayloadSchema = z.object({
  deletedAt: utcTimestampSchema
}) satisfies z.ZodType<SyncDeletePayload>;

const syncMutationBaseSchema = {
  mutationId: z.string().min(1),
  entityId: z.string().min(1),
  occurredAt: utcTimestampSchema,
  baseServerRevision: z.string().nullable()
};

export const syncMutationSchema = z.union([
  z.object({
    ...syncMutationBaseSchema,
    entityName: z.literal("logbookPage"),
    operation: z.literal("upsert"),
    payload: logbookPageSchema
  }),
  z.object({
    ...syncMutationBaseSchema,
    entityName: z.literal("flightEntry"),
    operation: z.literal("upsert"),
    payload: flightEntrySchema
  }),
  z.object({
    ...syncMutationBaseSchema,
    entityName: z.literal("logbook"),
    operation: z.literal("upsert"),
    payload: logbookSchema
  }),
  z.object({
    ...syncMutationBaseSchema,
    entityName: z.literal("logbookPage"),
    operation: z.literal("delete"),
    payload: syncDeletePayloadSchema
  }),
  z.object({
    ...syncMutationBaseSchema,
    entityName: z.literal("flightEntry"),
    operation: z.literal("delete"),
    payload: syncDeletePayloadSchema
  }),
  z.object({
    ...syncMutationBaseSchema,
    entityName: z.literal("logbook"),
    operation: z.literal("delete"),
    payload: syncDeletePayloadSchema
  })
]);

export const syncRequestSchema = z.object({
  deviceId: z.string().min(1),
  pullCursor: z.string().min(1).nullable(),
  mutations: z.array(syncMutationSchema)
});

export const syncResponseSchema = z.object({
  acceptedMutationIds: z.array(z.string().min(1)),
  rejectedMutations: z.array(
    z.object({
      mutationId: z.string().min(1),
      reason: z.string().min(1)
    })
  ),
  pullCursor: z.string().min(1),
  serverRevision: z.string().min(1),
  changes: z.object({
    pages: z.array(logbookPageSchema),
    pageServerRevisions: z.record(z.string().min(1), z.string().min(1)),
    entries: z.array(flightEntrySchema),
    deletedEntityIds: z.array(z.string().min(1)),
    logbooks: z.array(logbookSchema)
  })
});
