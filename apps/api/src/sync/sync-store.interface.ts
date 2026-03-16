import type { LogbookPage, SyncMutation, SyncResponse, UtcTimestampString } from "@aerobitacora/shared";

export interface StoredPageRecord {
  data: LogbookPage;
  serverRevision: string;
  updatedAt: UtcTimestampString;
  deletedAt: UtcTimestampString | null;
}

export interface ISyncStore {
  getPage(pageId: string): Promise<StoredPageRecord | null>;
  applyPageUpsert(page: LogbookPage, occurredAt: UtcTimestampString): Promise<string>;
  applyPageDelete(pageId: string, deletedAt: UtcTimestampString): Promise<string>;
  getServerRevision(): Promise<string>;
  getChangesSinceCursor(pullCursor: string | null): Promise<SyncResponse["changes"]>;
  validateBaseRevision(mutation: SyncMutation): Promise<boolean>;
}

export const SYNC_STORE = Symbol("SYNC_STORE");
