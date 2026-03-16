import {
  type LogbookPage,
  type SyncMutation,
  type SyncResponse,
  type UtcTimestampString
} from "@aerobitacora/shared";

interface StoredPageRecord {
  data: LogbookPage;
  serverRevision: string;
  updatedAt: UtcTimestampString;
  deletedAt: UtcTimestampString | null;
}

interface ChangeLogRecord {
  revision: string;
  entityName: "logbookPage";
  entityId: string;
  changedAt: UtcTimestampString;
  deletedAt: UtcTimestampString | null;
}

export class InMemorySyncStore {
  private readonly pages = new Map<string, StoredPageRecord>();
  private readonly changeLog: ChangeLogRecord[] = [];
  private currentRevision = 0;

  public getPage(pageId: string) {
    return this.pages.get(pageId) ?? null;
  }

  public applyPageUpsert(page: LogbookPage, occurredAt: UtcTimestampString) {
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

  public applyPageDelete(pageId: string, deletedAt: UtcTimestampString) {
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

  public getServerRevision() {
    return String(this.currentRevision);
  }

  public getChangesSinceCursor(pullCursor: string | null): SyncResponse["changes"] {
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

  public validateBaseRevision(mutation: SyncMutation) {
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
