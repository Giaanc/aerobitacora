import type { EntityId, RepositorySyncState } from "../domain/common";
import type { LogbookPage } from "../domain/logbook";

export interface LogbookPageSummary {
  id: EntityId;
  year: number;
  sheetNumber: number;
  bookNumber: number | null;
  referenceImagePath: string | null;
  updatedAt: string;
  syncState?: RepositorySyncState;
  serverRevision?: string | null;
}

export type LogbookPageConflictResolution =
  | "server_wins"
  | "keep_local_and_resync"
  | "keep_page"
  | "delete_locally_again"
  | "accept_remote_delete";

export interface StaleLocalPageConflict {
  type: "stale-local-page";
  pageId: EntityId;
  localPage: LogbookPage;
  remotePage: LogbookPage;
  localServerRevision: string | null;
  remoteServerRevision: string | null;
  resolutionOptions: readonly ["server_wins", "keep_local_and_resync"];
}

export interface StaleLocalDeleteConflict {
  type: "stale-local-delete";
  pageId: EntityId;
  remotePage: LogbookPage;
  deletedAt: string;
  previousServerRevision: string | null;
  remoteServerRevision: string | null;
  resolutionOptions: readonly ["keep_page", "delete_locally_again"];
}

export interface RemoteDeleteConflict {
  type: "remote-delete";
  pageId: EntityId;
  localPage: LogbookPage;
  localServerRevision: string | null;
  resolutionOptions: readonly ["keep_local_and_resync", "accept_remote_delete"];
}

export type LogbookPageConflict =
  | StaleLocalPageConflict
  | StaleLocalDeleteConflict
  | RemoteDeleteConflict;

export interface LocalLogbookRepository {
  savePage(page: LogbookPage): Promise<void>;
  getPage(pageId: EntityId): Promise<LogbookPage | null>;
  listPages(): Promise<LogbookPageSummary[]>;
  deletePage(pageId: EntityId): Promise<void>;
  clearPages(): Promise<void>;
  getPageConflict?(pageId: EntityId): Promise<LogbookPageConflict | null>;
  resolvePageConflict?(
    pageId: EntityId,
    resolution: LogbookPageConflictResolution
  ): Promise<void>;
}

export const buildLogbookPageSummary = (
  page: LogbookPage,
  updatedAt: string,
  syncMetadata?: {
    syncState?: RepositorySyncState;
    serverRevision?: string | null;
  }
): LogbookPageSummary => ({
  id: page.id,
  year: page.year,
  sheetNumber: page.sheetNumber,
  bookNumber: page.bookNumber,
  referenceImagePath: page.referenceImagePath,
  updatedAt,
  syncState: syncMetadata?.syncState,
  serverRevision: syncMetadata?.serverRevision ?? null
});

export const sortLogbookPageSummaries = (
  summaries: readonly LogbookPageSummary[]
): LogbookPageSummary[] => {
  return [...summaries].sort((left, right) => {
    if (left.year !== right.year) {
      return right.year - left.year;
    }

    if (left.sheetNumber !== right.sheetNumber) {
      return right.sheetNumber - left.sheetNumber;
    }

    return right.updatedAt.localeCompare(left.updatedAt);
  });
};
