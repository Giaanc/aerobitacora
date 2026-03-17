import type { FlightEntry, Logbook, LogbookPage } from "../domain/logbook";
import type { EntityId, UtcTimestampString } from "../domain/common";

export type SyncEntityName = "logbookPage" | "flightEntry" | "logbook";
export type SyncOperation = "upsert" | "delete";
export interface SyncDeletePayload {
  deletedAt: UtcTimestampString;
}

export interface SyncMutation {
  mutationId: EntityId;
  entityName: SyncEntityName;
  entityId: EntityId;
  operation: SyncOperation;
  occurredAt: UtcTimestampString;
  baseServerRevision: string | null;
  payload: LogbookPage | FlightEntry | Logbook | SyncDeletePayload;
}

export interface SyncRequest {
  deviceId: string;
  pullCursor: string | null;
  mutations: SyncMutation[];
}

export interface SyncChangeSet {
  pages: LogbookPage[];
  pageServerRevisions: Record<EntityId, string>;
  entries: FlightEntry[];
  deletedEntityIds: EntityId[];
  logbooks: Logbook[];
}

export interface SyncResponse {
  acceptedMutationIds: EntityId[];
  rejectedMutations: Array<{
    mutationId: EntityId;
    reason: string;
  }>;
  pullCursor: string;
  serverRevision: string;
  changes: SyncChangeSet;
}

export const futureSyncContract = {
  endpoint: "/v1/sync",
  strategy: "push-then-pull",
  entityNames: ["logbookPage", "flightEntry", "logbook"] as const
};
