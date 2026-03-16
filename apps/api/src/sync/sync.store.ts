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

interface PilotState {
  pages: Map<string, StoredPageRecord>;
  changeLog: ChangeLogRecord[];
}

export class InMemorySyncStore implements ISyncStore {
  private readonly pilotStates = new Map<string, PilotState>();
  private currentRevision = 0;

  private getOrCreatePilotState(pilotId: string): PilotState {
    let state = this.pilotStates.get(pilotId);
    if (!state) {
      state = { pages: new Map(), changeLog: [] };
      this.pilotStates.set(pilotId, state);
    }
    return state;
  }

  public async getPage(pageId: string, pilotId: string): Promise<StoredPageRecord | null> {
    return this.getOrCreatePilotState(pilotId).pages.get(pageId) ?? null;
  }

  public async applyPageUpsert(
    page: LogbookPage,
    occurredAt: UtcTimestampString,
    pilotId: string
  ): Promise<string> {
    const revision = this.nextRevision();
    const state = this.getOrCreatePilotState(pilotId);

    state.pages.set(page.id, {
      data: page,
      serverRevision: revision,
      updatedAt: occurredAt,
      deletedAt: null
    });

    state.changeLog.push({
      revision,
      entityName: "logbookPage",
      entityId: page.id,
      changedAt: occurredAt,
      deletedAt: null
    });

    return revision;
  }

  public async applyPageDelete(
    pageId: string,
    deletedAt: UtcTimestampString,
    pilotId: string
  ): Promise<string> {
    const revision = this.nextRevision();
    const state = this.getOrCreatePilotState(pilotId);
    const existing = state.pages.get(pageId);

    if (existing) {
      state.pages.set(pageId, {
        ...existing,
        deletedAt,
        updatedAt: deletedAt,
        serverRevision: revision
      });
    }

    state.changeLog.push({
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

  public async getChangesSinceCursor(
    pullCursor: string | null,
    pilotId: string
  ): Promise<SyncResponse["changes"]> {
    const state = this.getOrCreatePilotState(pilotId);
    const currentCursor = pullCursor === null ? null : Number(pullCursor);
    const relevantChanges = currentCursor !== null && Number.isFinite(currentCursor)
      ? state.changeLog.filter((record) => Number(record.revision) > currentCursor)
      : state.changeLog;

    const pageRecords = relevantChanges
      .filter((record) => record.deletedAt === null)
      .map((record) => state.pages.get(record.entityId))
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

  public async validateBaseRevision(mutation: SyncMutation, pilotId: string): Promise<boolean> {
    const existing = this.getOrCreatePilotState(pilotId).pages.get(mutation.entityId);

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
