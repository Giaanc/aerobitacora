import {
  type LogbookPage,
  type SyncMutation,
  type SyncResponse,
  type UtcTimestampString
} from "@aerobitacora/shared";
import type { ISyncStore, StoredPageRecord } from "./sync-store.interface";

interface ChangeLogRecord {
  revision: string;
  entityName: "logbookPage";
  entityId: string;
  changedAt: UtcTimestampString;
  deletedAt: UtcTimestampString | null;
}

export class InMemorySyncStore implements ISyncStore {
  private readonly pages = new Map<string, StoredPageRecord>();
  private readonly changeLog: ChangeLogRecord[] = [];
  private currentRevision = 0;

  public async getPage(pageId: string): Promise<StoredPageRecord | null> {
    return this.pages.get(pageId) ?? null;
  }

  public async applyPageUpsert(page: LogbookPage, occurredAt: UtcTimestampString): Promise<string> {
    const revision = this.nextRevision();

    this.pages.set(page.id, {
      data: page,
      serverRevision: revision,
      updatedAt: occurredAt,
      deletedAt: null
    });

    this.changeLog.push({
      revision,
      entityName: "logbookPage",
      entityId: page.id,
      changedAt: occurredAt,
      deletedAt: null
    });

    return revision;
  }

  public async applyPageDelete(pageId: string, deletedAt: UtcTimestampString): Promise<string> {
    const revision = this.nextRevision();
    const existing = this.pages.get(pageId);

    if (existing) {
      this.pages.set(pageId, {
        ...existing,
        deletedAt,
        updatedAt: deletedAt,
        serverRevision: revision
      });
    }

    this.changeLog.push({
      revision,
      entityName: "logbookPage",
      entityId: pageId,
      changedAt: deletedAt,
      deletedAt
    });

    return revision;
  }

  public async getServerRevision(): Promise<string> {
    return String(this.currentRevision);
  }

  public async getChangesSinceCursor(pullCursor: string | null): Promise<SyncResponse["changes"]> {
    const currentCursor = pullCursor === null ? null : Number(pullCursor);
    const relevantChanges = currentCursor !== null && Number.isFinite(currentCursor)
      ? this.changeLog.filter((record) => Number(record.revision) > currentCursor)
      : this.changeLog;

    const pageRecords = relevantChanges
      .filter((record) => record.deletedAt === null)
      .map((record) => this.pages.get(record.entityId))
      .filter((record): record is StoredPageRecord => {
        return record !== undefined && record.deletedAt === null;
      });

    const uniquePageRecords = Array.from(
      new Map(pageRecords.map((record) => [record.data.id, record])).values()
    );
    const uniquePages = uniquePageRecords.map((record) => record.data);
    const pageServerRevisions = Object.fromEntries(
      uniquePageRecords.map((record) => [record.data.id, record.serverRevision])
    );
    const entries = uniquePages.flatMap((page) => page.entries);
    const deletedEntityIds = Array.from(
      new Set(
        relevantChanges
          .filter((record) => record.deletedAt !== null)
          .map((record) => record.entityId)
      )
    );

    return {
      pages: uniquePages,
      pageServerRevisions,
      entries,
      deletedEntityIds
    };
  }

  public async validateBaseRevision(mutation: SyncMutation): Promise<boolean> {
    const existing = this.pages.get(mutation.entityId);

    if (mutation.operation === "upsert" && mutation.baseServerRevision === null) {
      return existing === undefined;
    }

    if (!existing) {
      return false;
    }

    return mutation.baseServerRevision === existing.serverRevision;
  }

  private nextRevision() {
    this.currentRevision += 1;
    return String(this.currentRevision);
  }
}
