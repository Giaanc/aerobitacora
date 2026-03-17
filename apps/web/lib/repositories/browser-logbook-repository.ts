import Dexie, { type Table } from "dexie";
import {
  buildLogbookPageSummary,
  cloneLogbookPage,
  createEntityId,
  createLogbook,
  createUtcTimestamp,
  sortLogbookPageSummaries,
  syncResponseSchema,
  type LocalLogbookRepository,
  type Logbook,
  type LogbookPageConflict,
  type LogbookPageConflictResolution,
  type LogbookPage,
  type LogbookPageSummary,
  type SyncStatus,
  type SyncMutation,
  type SyncResponse,
  type UtcTimestampString
} from "@aerobitacora/shared";

type RepositorySyncState = SyncStatus | "error";

export type BrowserLogbookPageConflictResolution = LogbookPageConflictResolution;
export type BrowserLogbookPageConflict = LogbookPageConflict;

type StoredPageConflict =
  | {
      type: "stale-local-page";
      remotePage: LogbookPage;
      localServerRevision: string | null;
      remoteServerRevision: string | null;
    }
  | {
      type: "stale-local-delete";
      remotePage: LogbookPage;
      deletedAt: UtcTimestampString;
      previousServerRevision: string | null;
      remoteServerRevision: string | null;
    }
  | {
      type: "remote-delete";
      localServerRevision: string | null;
    };

interface StoredLogbook {
  id: string;
  title: string;
  pilotId: string;
  createdAt: string;
  updatedAt: string;
}

interface StoredLogbookPage {
  id: string;
  year: number;
  sheetNumber: number;
  bookNumber: number | null;
  referenceImagePath: string | null;
  updatedAt: string;
  payload: LogbookPage;
  syncState: RepositorySyncState;
  serverRevision: string | null;
  conflict?: StoredPageConflict | null;
}

interface StoredDeleteTombstone {
  entityId: string;
  entityName: "logbookPage";
  deletedAt: UtcTimestampString;
  syncState: RepositorySyncState;
  baseServerRevision: string | null;
}

interface StoredRepositorySetting {
  key: string;
  value: string;
}

export type BrowserRepositorySyncStatus = "idle" | "syncing" | "synced" | "error";

export interface BrowserRepositorySyncOverview {
  deviceId: string;
  pullCursor: string | null;
  lastSyncAt: string | null;
  lastSyncError: string | null;
  status: BrowserRepositorySyncStatus;
  pendingMutationCount: number;
  conflictCount: number;
}

const SETTINGS_KEYS = {
  deviceId: "deviceId",
  pullCursor: "pullCursor",
  lastSyncAt: "lastSyncAt",
  lastSyncError: "lastSyncError",
  status: "status",
  activeLogbookId: "activeLogbookId"
} as const;

const DEFAULT_SYNC_STATUS: BrowserRepositorySyncStatus = "idle";

class AeroBitacoraDexieDatabase extends Dexie {
  public pages!: Table<StoredLogbookPage, string>;
  public deleteTombstones!: Table<StoredDeleteTombstone, string>;
  public settings!: Table<StoredRepositorySetting, string>;
  public logbooks!: Table<StoredLogbook, string>;

  public constructor(dbName: string) {
    super(dbName);

    this.version(1).stores({
      pages: "id, year, sheetNumber, updatedAt"
    });

    this.version(2).stores({
      pages: "id, year, sheetNumber, updatedAt, syncState",
      deleteTombstones: "entityId, deletedAt, syncState",
      settings: "key"
    });

    this.version(3).stores({
      pages: "id, year, sheetNumber, updatedAt, syncState",
      deleteTombstones: "entityId, deletedAt, syncState",
      settings: "key",
      logbooks: "id, pilotId, updatedAt"
    });
  }
}

const formatSyncError = (error: unknown) => {
  return error instanceof Error ? error.message : "No se pudo sincronizar con el servidor.";
};

const derivePageUpdatedAt = (page: LogbookPage, fallback: UtcTimestampString) => {
  const entryTimestamps = page.entries.map((entry) => entry.audit.updatedAt);
  return entryTimestamps.sort((left, right) => right.localeCompare(left))[0] ?? fallback;
};

export class BrowserLogbookRepository implements LocalLogbookRepository {
  private readonly database: AeroBitacoraDexieDatabase;

  public constructor(pilotId: string) {
    this.database = new AeroBitacoraDexieDatabase(`aerobitacora-${pilotId}`);
  }

  public async savePage(page: LogbookPage): Promise<void> {
    const existing = await this.database.pages.get(page.id);

    await this.database.pages.put({
      id: page.id,
      year: page.year,
      sheetNumber: page.sheetNumber,
      bookNumber: page.bookNumber,
      referenceImagePath: page.referenceImagePath,
      updatedAt: createUtcTimestamp(),
      payload: page,
      syncState: "local",
      serverRevision: existing?.serverRevision ?? null,
      conflict: null
    });
  }

  public async getPage(pageId: string): Promise<LogbookPage | null> {
    const record = await this.database.pages.get(pageId);
    return record?.payload ?? null;
  }

  public async listPages(): Promise<LogbookPageSummary[]> {
    const pages = await this.database.pages.toArray();

    return sortLogbookPageSummaries(
      pages.map((page) =>
        buildLogbookPageSummary(page.payload, page.updatedAt, {
          syncState: page.syncState,
          serverRevision: page.serverRevision
        })
      )
    );
  }

  public async getPageConflict(pageId: string): Promise<LogbookPageConflict | null> {
    const record = await this.database.pages.get(pageId);

    if (!record || record.syncState !== "conflict" || record.conflict == null) {
      return null;
    }

    return this.toPageConflict(record);
  }

  public async resolvePageConflict(
    pageId: string,
    resolution: LogbookPageConflictResolution
  ): Promise<void> {
    await this.database.transaction("rw", this.database.pages, this.database.deleteTombstones, this.database.settings, async () => {
      const record = await this.database.pages.get(pageId);

      if (!record || record.syncState !== "conflict" || record.conflict == null) {
        throw new Error(`No hay un conflicto activo para la pagina ${pageId}.`);
      }

      const now = createUtcTimestamp();

      switch (record.conflict.type) {
        case "stale-local-page": {
          if (resolution === "server_wins") {
            const remotePage = cloneLogbookPage(record.conflict.remotePage);

            await this.database.pages.put({
              id: record.id,
              year: remotePage.year,
              sheetNumber: remotePage.sheetNumber,
              bookNumber: remotePage.bookNumber,
              referenceImagePath: remotePage.referenceImagePath,
              updatedAt: derivePageUpdatedAt(remotePage, now),
              payload: remotePage,
              syncState: "synced",
              serverRevision: record.conflict.remoteServerRevision,
              conflict: null
            });
            break;
          }

          if (resolution === "keep_local_and_resync") {
            await this.database.pages.put({
              ...record,
              updatedAt: now,
              syncState: "local",
              serverRevision: record.conflict.remoteServerRevision,
              conflict: null
            });
            break;
          }

          throw new Error(`La resolucion ${resolution} no aplica a este conflicto.`);
        }

        case "stale-local-delete": {
          if (resolution === "keep_page") {
            const remotePage = cloneLogbookPage(record.conflict.remotePage);

            await this.database.pages.put({
              id: record.id,
              year: remotePage.year,
              sheetNumber: remotePage.sheetNumber,
              bookNumber: remotePage.bookNumber,
              referenceImagePath: remotePage.referenceImagePath,
              updatedAt: derivePageUpdatedAt(remotePage, now),
              payload: remotePage,
              syncState: "synced",
              serverRevision: record.conflict.remoteServerRevision,
              conflict: null
            });
            break;
          }

          if (resolution === "delete_locally_again") {
            await this.database.pages.delete(pageId);
            await this.database.deleteTombstones.put({
              entityId: pageId,
              entityName: "logbookPage",
              deletedAt: now,
              syncState: "local",
              baseServerRevision: record.conflict.remoteServerRevision
            });
            break;
          }

          throw new Error(`La resolucion ${resolution} no aplica a este conflicto.`);
        }

        case "remote-delete": {
          if (resolution === "accept_remote_delete") {
            await this.database.pages.delete(pageId);
            await this.database.deleteTombstones.delete(pageId);
            break;
          }

          if (resolution === "keep_local_and_resync") {
            await this.database.pages.put({
              ...record,
              updatedAt: now,
              syncState: "local",
              serverRevision: null,
              conflict: null
            });
            break;
          }

          throw new Error(`La resolucion ${resolution} no aplica a este conflicto.`);
        }
      }

      await this.recomputeSyncSettings();
    });
  }

  public async deletePage(pageId: string): Promise<void> {
    const existing = await this.database.pages.get(pageId);

    await this.database.transaction("rw", this.database.pages, this.database.deleteTombstones, async () => {
      await this.database.pages.delete(pageId);

      if (existing?.serverRevision) {
        await this.database.deleteTombstones.put({
          entityId: pageId,
          entityName: "logbookPage",
          deletedAt: createUtcTimestamp(),
          syncState: "local",
          baseServerRevision: existing.serverRevision
        });
      } else {
        await this.database.deleteTombstones.delete(pageId);
      }
    });
  }

  public async clearPages(): Promise<void> {
    const existingPages = await this.database.pages.toArray();
    const tombstones = existingPages
      .filter((page) => page.serverRevision !== null)
      .map<StoredDeleteTombstone>((page) => ({
        entityId: page.id,
        entityName: "logbookPage",
        deletedAt: createUtcTimestamp(),
        syncState: "local",
        baseServerRevision: page.serverRevision
      }));

    await this.database.transaction("rw", this.database.pages, this.database.deleteTombstones, async () => {
      await this.database.pages.clear();

      if (tombstones.length > 0) {
        await this.database.deleteTombstones.bulkPut(tombstones);
      }
    });
  }

  public async getSyncOverview(): Promise<BrowserRepositorySyncOverview> {
    const [deviceId, pullCursor, lastSyncAt, lastSyncError, status, pendingMutationCount, conflictCount] =
      await Promise.all([
        this.getOrCreateDeviceId(),
        this.getSetting(SETTINGS_KEYS.pullCursor),
        this.getSetting(SETTINGS_KEYS.lastSyncAt),
        this.getSetting(SETTINGS_KEYS.lastSyncError),
        this.getSetting(SETTINGS_KEYS.status),
        this.getPendingMutationCount(),
        this.getConflictCount()
      ]);

    return {
      deviceId,
      pullCursor,
      lastSyncAt,
      lastSyncError,
      status: this.parseSyncStatus(status),
      pendingMutationCount,
      conflictCount
    };
  }

  public async listLogbooks(): Promise<Logbook[]> {
    const rows = await this.database.logbooks.toArray();
    return rows.map((r) => ({ id: r.id, pilotId: r.pilotId, title: r.title, createdAt: r.createdAt, updatedAt: r.updatedAt }));
  }

  public async getActiveLogbookId(): Promise<string | null> {
    return this.getSetting(SETTINGS_KEYS.activeLogbookId);
  }

  public async setActiveLogbookId(logbookId: string): Promise<void> {
    await this.writeSettings({ [SETTINGS_KEYS.activeLogbookId]: logbookId });
  }

  public async ensureDefaultLogbook(pilotId: string): Promise<Logbook> {
    const existing = await this.database.logbooks.toArray();
    if (existing.length > 0) {

      const first = existing[0]!;
      return { id: first.id, pilotId: first.pilotId, title: first.title, createdAt: first.createdAt, updatedAt: first.updatedAt };
    }
    const now = createUtcTimestamp();
    const logbook = createLogbook({ title: "Mi Bitácora", pilotId, now });
    await this.database.logbooks.put(logbook);
    await this.writeSettings({ [SETTINGS_KEYS.activeLogbookId]: logbook.id });
    return logbook;
  }

  public async saveLogbook(logbook: Logbook): Promise<void> {
    await this.database.logbooks.put({ ...logbook });
  }

  // apiBaseUrl kept for interface compatibility but unused — sync goes through
  // the Next.js BFF proxy at /api/sync which injects the httpOnly JWT server-side.
  public async syncWithServer(_apiBaseUrl?: string): Promise<BrowserRepositorySyncOverview> {
    await this.writeSettings({
      [SETTINGS_KEYS.status]: "syncing",
      [SETTINGS_KEYS.lastSyncError]: ""
    });

    try {
      const deviceId = await this.getOrCreateDeviceId();
      const pullCursor = await this.getSetting(SETTINGS_KEYS.pullCursor);
      const outgoingMutations = await this.buildOutgoingMutations();
      const response = await fetch("/api/sync", {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({
          deviceId,
          pullCursor,
          mutations: outgoingMutations.map(({ mutation }) => mutation)
        })
      });

      if (!response.ok) {
        throw new Error(`Sync respondio con estado ${response.status}.`);
      }

      const parsedResponse = syncResponseSchema.parse((await response.json()) as unknown) as SyncResponse;
      await this.applySyncResponse(outgoingMutations, parsedResponse);

      return this.getSyncOverview();
    } catch (error) {
      await this.markPendingRecordsAsError();
      await this.writeSettings({
        [SETTINGS_KEYS.status]: "error",
        [SETTINGS_KEYS.lastSyncError]: formatSyncError(error)
      });

      return this.getSyncOverview();
    }
  }

  private async buildOutgoingMutations() {
    const [pages, deleteTombstones] = await Promise.all([
      this.database.pages.where("syncState").anyOf(["local", "error"]).sortBy("updatedAt"),
      this.database.deleteTombstones.where("syncState").anyOf(["local", "error"]).sortBy("deletedAt")
    ]);

    return [
      ...pages.map((page) => ({
        entityId: page.id,
        operation: "upsert" as const,
        mutation: {
          mutationId: createEntityId("sync-mutation"),
          entityName: "logbookPage" as const,
          entityId: page.id,
          operation: "upsert" as const,
          occurredAt: page.updatedAt as UtcTimestampString,
          baseServerRevision: page.serverRevision,
          payload: page.payload
        } satisfies SyncMutation
      })),
      ...deleteTombstones.map((tombstone) => ({
        entityId: tombstone.entityId,
        operation: "delete" as const,
        mutation: {
          mutationId: createEntityId("sync-mutation"),
          entityName: "logbookPage" as const,
          entityId: tombstone.entityId,
          operation: "delete" as const,
          occurredAt: tombstone.deletedAt,
          baseServerRevision: tombstone.baseServerRevision,
          payload: {
            deletedAt: tombstone.deletedAt
          }
        } satisfies SyncMutation
      }))
    ];
  }

  private async applySyncResponse(
    outgoingMutations: Array<{
      entityId: string;
      operation: "upsert" | "delete";
      mutation: SyncMutation;
    }>,
    response: SyncResponse
  ) {
    const acceptedMutationIds = new Set(response.acceptedMutationIds);
    const rejectedMutations = new Map(
      response.rejectedMutations.map((rejection) => [rejection.mutationId, rejection.reason])
    );
    const incomingPages = new Map(response.changes.pages.map((page) => [page.id, page]));
    const remotelyDeletedPageIds = new Set(response.changes.deletedEntityIds);
    const acceptedPageIds = new Set<string>();

    await this.database.transaction(
      "rw",
      this.database.pages,
      this.database.deleteTombstones,
      this.database.settings,
      this.database.logbooks,
      async () => {
        const appliedAt = createUtcTimestamp();

        for (const item of outgoingMutations) {
          const rejectionReason = rejectedMutations.get(item.mutation.mutationId);

          if (acceptedMutationIds.has(item.mutation.mutationId)) {
            if (item.operation === "upsert") {
              const existingPage = await this.database.pages.get(item.entityId);

              if (existingPage) {
                const incomingPage = incomingPages.get(item.entityId) ?? existingPage.payload;
                await this.database.pages.put({
                  ...existingPage,
                  year: incomingPage.year,
                  sheetNumber: incomingPage.sheetNumber,
                  bookNumber: incomingPage.bookNumber,
                  referenceImagePath: incomingPage.referenceImagePath,
                  payload: cloneLogbookPage(incomingPage),
                  syncState: "synced",
                  serverRevision:
                    response.changes.pageServerRevisions[item.entityId] ?? existingPage.serverRevision,
                  conflict: null
                });
              }

              acceptedPageIds.add(item.entityId);
            } else {
              await this.database.deleteTombstones.delete(item.entityId);
            }

            continue;
          }

          if (item.operation === "upsert") {
            const existingPage = await this.database.pages.get(item.entityId);

            if (!existingPage) {
              continue;
            }

            const remotePage = incomingPages.get(item.entityId);
            const remoteServerRevision = response.changes.pageServerRevisions[item.entityId] ?? null;
            const nextConflict =
              rejectionReason === "stale_base_revision"
                ? remotelyDeletedPageIds.has(item.entityId)
                  ? {
                      type: "remote-delete" as const,
                      localServerRevision: existingPage.serverRevision
                    }
                  : remotePage
                    ? {
                        type: "stale-local-page" as const,
                        remotePage: cloneLogbookPage(remotePage),
                        localServerRevision: existingPage.serverRevision,
                        remoteServerRevision
                      }
                    : existingPage.conflict ?? null
                : null;

            await this.database.pages.put({
              ...existingPage,
              syncState: rejectionReason === "stale_base_revision" ? "conflict" : "error",
              conflict: nextConflict
            });
            continue;
          }

          const tombstone = await this.database.deleteTombstones.get(item.entityId);

          if (!tombstone) {
            continue;
          }

          const remotePage = incomingPages.get(item.entityId);

          if (rejectionReason === "stale_base_revision" && remotePage) {
            await this.database.deleteTombstones.delete(item.entityId);
            await this.database.pages.put({
              id: remotePage.id,
              year: remotePage.year,
              sheetNumber: remotePage.sheetNumber,
              bookNumber: remotePage.bookNumber,
              referenceImagePath: remotePage.referenceImagePath,
              updatedAt: derivePageUpdatedAt(remotePage, appliedAt),
              payload: cloneLogbookPage(remotePage),
              syncState: "conflict",
              serverRevision: response.changes.pageServerRevisions[item.entityId] ?? null,
              conflict: {
                type: "stale-local-delete",
                remotePage: cloneLogbookPage(remotePage),
                deletedAt: tombstone.deletedAt,
                previousServerRevision: tombstone.baseServerRevision,
                remoteServerRevision: response.changes.pageServerRevisions[item.entityId] ?? null
              }
            });
            continue;
          }

          await this.database.deleteTombstones.put({
            ...tombstone,
            syncState: rejectionReason === "stale_base_revision" ? "conflict" : "error"
          });
        }

        for (const page of response.changes.pages) {
          const existingPage = await this.database.pages.get(page.id);

          if (
            existingPage &&
            existingPage.syncState !== "synced" &&
            !acceptedPageIds.has(page.id)
          ) {
            continue;
          }

          await this.database.pages.put({
            id: page.id,
            year: page.year,
            sheetNumber: page.sheetNumber,
            bookNumber: page.bookNumber,
            referenceImagePath: page.referenceImagePath,
            updatedAt: existingPage?.updatedAt ?? derivePageUpdatedAt(page, appliedAt),
            payload: cloneLogbookPage(page),
            syncState: "synced",
            serverRevision: response.changes.pageServerRevisions[page.id] ?? existingPage?.serverRevision ?? null,
            conflict: null
          });
        }

        for (const deletedEntityId of response.changes.deletedEntityIds) {
          const existingPage = await this.database.pages.get(deletedEntityId);

          await this.database.deleteTombstones.delete(deletedEntityId);

          if (!existingPage) {
            continue;
          }

          if (existingPage.syncState === "synced") {
            await this.database.pages.delete(deletedEntityId);
            continue;
          }

          await this.database.pages.put({
            ...existingPage,
            syncState: "conflict",
            conflict: {
              type: "remote-delete",
              localServerRevision: existingPage.serverRevision
            }
          });
        }

        const conflictCount = await this.getConflictCount();
        const hasNonConflictRejections = response.rejectedMutations.some(
          (rejection) => rejection.reason !== "stale_base_revision"
        );

        for (const logbook of (response.changes.logbooks ?? [])) {
          await this.database.logbooks.put({ id: logbook.id, pilotId: logbook.pilotId, title: logbook.title, createdAt: logbook.createdAt, updatedAt: logbook.updatedAt });
        }

        await this.writeSettings({
          [SETTINGS_KEYS.pullCursor]: response.pullCursor,
          [SETTINGS_KEYS.lastSyncAt]: createUtcTimestamp(),
          [SETTINGS_KEYS.lastSyncError]:
            response.rejectedMutations.length > 0
              ? response.rejectedMutations.map((rejection) => rejection.reason).join(", ")
              : "",
          [SETTINGS_KEYS.status]: hasNonConflictRejections || conflictCount > 0 ? "error" : "synced"
        });
      }
    );
  }

  private async markPendingRecordsAsError() {
    await this.database.transaction("rw", this.database.pages, this.database.deleteTombstones, async () => {
      const pages = await this.database.pages.where("syncState").equals("local").toArray();
      const tombstones = await this.database.deleteTombstones.where("syncState").equals("local").toArray();

      if (pages.length > 0) {
        await this.database.pages.bulkPut(
          pages.map((page) => ({
            ...page,
            syncState: "error" as const
          }))
        );
      }

      if (tombstones.length > 0) {
        await this.database.deleteTombstones.bulkPut(
          tombstones.map((tombstone) => ({
            ...tombstone,
            syncState: "error" as const
          }))
        );
      }
    });
  }

  private async getPendingMutationCount() {
    const [pendingPages, pendingDeletes] = await Promise.all([
      this.database.pages.where("syncState").anyOf(["local", "error"]).count(),
      this.database.deleteTombstones.where("syncState").anyOf(["local", "error"]).count()
    ]);

    return pendingPages + pendingDeletes;
  }

  private async getConflictCount() {
    const [conflictedPages, conflictedDeletes] = await Promise.all([
      this.database.pages.where("syncState").equals("conflict").count(),
      this.database.deleteTombstones.where("syncState").equals("conflict").count()
    ]);

    return conflictedPages + conflictedDeletes;
  }

  private toPageConflict(record: StoredLogbookPage): LogbookPageConflict {
    const conflict = record.conflict;

    if (conflict == null) {
      throw new Error(`La pagina ${record.id} no tiene detalles de conflicto.`);
    }

    switch (conflict.type) {
      case "stale-local-page":
        return {
          type: "stale-local-page",
          pageId: record.id,
          localPage: cloneLogbookPage(record.payload),
          remotePage: cloneLogbookPage(conflict.remotePage),
          localServerRevision: conflict.localServerRevision,
          remoteServerRevision: conflict.remoteServerRevision,
          resolutionOptions: ["server_wins", "keep_local_and_resync"]
        };
      case "stale-local-delete":
        return {
          type: "stale-local-delete",
          pageId: record.id,
          remotePage: cloneLogbookPage(conflict.remotePage),
          deletedAt: conflict.deletedAt,
          previousServerRevision: conflict.previousServerRevision,
          remoteServerRevision: conflict.remoteServerRevision,
          resolutionOptions: ["keep_page", "delete_locally_again"]
        };
      case "remote-delete":
        return {
          type: "remote-delete",
          pageId: record.id,
          localPage: cloneLogbookPage(record.payload),
          localServerRevision: conflict.localServerRevision,
          resolutionOptions: ["keep_local_and_resync", "accept_remote_delete"]
        };
    }
  }

  private async recomputeSyncSettings() {
    const [pendingMutationCount, conflictCount] = await Promise.all([
      this.getPendingMutationCount(),
      this.getConflictCount()
    ]);

    await this.writeSettings({
      [SETTINGS_KEYS.lastSyncError]: conflictCount > 0 ? "sync_conflict" : "",
      [SETTINGS_KEYS.status]: conflictCount > 0 ? "error" : pendingMutationCount > 0 ? "idle" : "synced"
    });
  }

  private async getOrCreateDeviceId() {
    const existingDeviceId = await this.getSetting(SETTINGS_KEYS.deviceId);

    if (existingDeviceId) {
      return existingDeviceId;
    }

    const nextDeviceId = createEntityId("device");
    await this.writeSettings({
      [SETTINGS_KEYS.deviceId]: nextDeviceId
    });
    return nextDeviceId;
  }

  private parseSyncStatus(value: string | null): BrowserRepositorySyncStatus {
    if (value === "syncing" || value === "synced" || value === "error") {
      return value;
    }

    return DEFAULT_SYNC_STATUS;
  }

  private async getSetting(key: string) {
    const record = await this.database.settings.get(key);
    return record?.value ?? null;
  }

  private async writeSettings(values: Record<string, string>) {
    const entries = Object.entries(values).map(([key, value]) => ({ key, value }));

    if (entries.length === 0) {
      return;
    }

    await this.database.settings.bulkPut(entries);
  }
}
