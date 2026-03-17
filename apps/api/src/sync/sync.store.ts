import {
  type Logbook,
  type LogbookPage,
  type SyncMutation,
  type SyncResponse,
  type UtcTimestampString
} from "@aerobitacora/shared";
import type { ISyncStore, StoredLogbookRecord, StoredPageRecord } from "./sync-store.interface";

interface ChangeLogRecord {
  revision: number;
  entityName: "logbookPage" | "logbook";
  entityId: string;
  changedAt: UtcTimestampString;
  deletedAt: UtcTimestampString | null;
}

interface PilotState {
  pages: Map<string, StoredPageRecord>;
  logbooks: Map<string, StoredLogbookRecord>;
  changeLog: ChangeLogRecord[];
}

export class InMemorySyncStore implements ISyncStore {
  private readonly pilotStates = new Map<string, PilotState>();
  private currentRevision = 0;

  private getOrCreatePilotState(pilotId: string): PilotState {
    let state = this.pilotStates.get(pilotId);
    if (!state) {
      state = { pages: new Map(), logbooks: new Map(), changeLog: [] };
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
  ): Promise<number> {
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
  ): Promise<number> {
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

  public async getLogbook(logbookId: string, pilotId: string): Promise<StoredLogbookRecord | null> {
    return this.getOrCreatePilotState(pilotId).logbooks.get(logbookId) ?? null;
  }

  public async applyLogbookUpsert(
    logbook: Logbook,
    occurredAt: UtcTimestampString,
    pilotId: string
  ): Promise<number> {
    const revision = this.nextRevision();
    const state = this.getOrCreatePilotState(pilotId);
    state.logbooks.set(logbook.id, { data: logbook, updatedAt: occurredAt });
    state.changeLog.push({
      revision,
      entityName: "logbook",
      entityId: logbook.id,
      changedAt: occurredAt,
      deletedAt: null
    });
    return revision;
  }

  public async applyLogbookDelete(logbookId: string, pilotId: string): Promise<number> {
    const revision = this.nextRevision();
    const state = this.getOrCreatePilotState(pilotId);
    state.logbooks.delete(logbookId);
    const now = new Date().toISOString() as UtcTimestampString;
    state.changeLog.push({
      revision,
      entityName: "logbook",
      entityId: logbookId,
      changedAt: now,
      deletedAt: now
    });
    return revision;
  }

  public async getLogbooksForPilot(pilotId: string): Promise<Logbook[]> {
    const state = this.getOrCreatePilotState(pilotId);
    return Array.from(state.logbooks.values()).map((r) => r.data);
  }

  public async getServerRevision(): Promise<number> {
    return this.currentRevision;
  }

  public async getChangesSinceCursor(
    pullCursor: string | null,
    pilotId: string
  ): Promise<SyncResponse["changes"]> {
    const state = this.getOrCreatePilotState(pilotId);
    const currentCursor = pullCursor === null ? null : Number(pullCursor);
    const relevantChanges = currentCursor !== null && Number.isFinite(currentCursor)
      ? state.changeLog.filter((record) => record.revision > currentCursor)
      : state.changeLog;

    const pageChanges = relevantChanges.filter((r) => r.entityName === "logbookPage");
    const logbookChanges = relevantChanges.filter((r) => r.entityName === "logbook");

    const pageRecords = pageChanges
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
      uniquePageRecords.map((record) => [record.data.id, String(record.serverRevision)])
    );
    const entries = uniquePages.flatMap((page) => page.entries);
    const deletedEntityIds = Array.from(
      new Set(
        relevantChanges
          .filter((record) => record.deletedAt !== null)
          .map((record) => record.entityId)
      )
    );

    const logbooks = logbookChanges
      .filter((r) => r.deletedAt === null)
      .map((r) => state.logbooks.get(r.entityId)?.data)
      .filter((l): l is Logbook => l !== undefined);

    return {
      pages: uniquePages,
      pageServerRevisions,
      entries,
      deletedEntityIds,
      logbooks: Array.from(new Map(logbooks.map((l) => [l.id, l])).values())
    };
  }

  public async validateBaseRevision(mutation: SyncMutation, pilotId: string): Promise<boolean> {
    if (mutation.entityName === "logbook") {
      return true;
    }

    const existing = this.getOrCreatePilotState(pilotId).pages.get(mutation.entityId);

    if (mutation.operation === "upsert" && mutation.baseServerRevision === null) {
      return existing === undefined;
    }

    if (!existing) {
      return false;
    }

    return mutation.baseServerRevision === String(existing.serverRevision);
  }

  private nextRevision(): number {
    this.currentRevision += 1;
    return this.currentRevision;
  }
}
