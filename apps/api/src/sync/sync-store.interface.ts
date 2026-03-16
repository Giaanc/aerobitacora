import type { LogbookPage, SyncMutation, SyncResponse, UtcTimestampString } from "@aerobitacora/shared";

export interface StoredPageRecord {
  data: LogbookPage;
  serverRevision: string;
  updatedAt: UtcTimestampString;
  deletedAt: UtcTimestampString | null;
}

export interface ISyncStore {
  getPage(pageId: string, pilotId: string): Promise<StoredPageRecord | null>;
  applyPageUpsert(page: LogbookPage, occurredAt: UtcTimestampString, pilotId: string): Promise<string>;
  applyPageDelete(pageId: string, deletedAt: UtcTimestampString, pilotId: string): Promise<string>;
  getServerRevision(): Promise<string>;
  getChangesSinceCursor(pullCursor: string | null, pilotId: string): Promise<SyncResponse["changes"]>;
  validateBaseRevision(mutation: SyncMutation, pilotId: string): Promise<boolean>;
}

export const SYNC_STORE = Symbol("SYNC_STORE");
