import type { Logbook, LogbookPage, SyncMutation, SyncResponse, UtcTimestampString } from "@aerobitacora/shared";

export interface StoredPageRecord {
  data: LogbookPage;
  serverRevision: number;
  updatedAt: UtcTimestampString;
  deletedAt: UtcTimestampString | null;
}

export interface StoredLogbookRecord {
  data: Logbook;
  updatedAt: UtcTimestampString;
}

export interface ISyncStore {
  getPage(pageId: string, pilotId: string): Promise<StoredPageRecord | null>;
  applyPageUpsert(page: LogbookPage, occurredAt: UtcTimestampString, pilotId: string): Promise<number>;
  applyPageDelete(pageId: string, deletedAt: UtcTimestampString, pilotId: string): Promise<number>;
  getLogbook(logbookId: string, pilotId: string): Promise<StoredLogbookRecord | null>;
  applyLogbookUpsert(logbook: Logbook, occurredAt: UtcTimestampString, pilotId: string): Promise<number>;
  applyLogbookDelete(logbookId: string, pilotId: string): Promise<number>;
  getLogbooksForPilot(pilotId: string): Promise<Logbook[]>;
  getServerRevision(pilotId?: string): Promise<number>;
  getChangesSinceCursor(pullCursor: string | null, pilotId: string): Promise<SyncResponse["changes"]>;
  validateBaseRevision(mutation: SyncMutation, pilotId: string): Promise<boolean>;
}

export const SYNC_STORE = Symbol("SYNC_STORE");
