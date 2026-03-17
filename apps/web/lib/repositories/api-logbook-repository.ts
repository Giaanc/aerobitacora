import {
  sortLogbookPageSummaries,
  type LocalLogbookRepository,
  type Logbook,
  type LogbookPage,
  type LogbookPageConflict,
  type LogbookPageConflictResolution,
  type LogbookPageSummary
} from "@aerobitacora/shared";
import type { EntityId } from "@aerobitacora/shared";

export type ApiRepositorySyncStatus = "idle" | "syncing" | "synced" | "error";

export interface ApiRepositorySyncOverview {
  deviceId: string;
  pullCursor: string | null;
  lastSyncAt: string | null;
  lastSyncError: string | null;
  status: ApiRepositorySyncStatus;
  pendingMutationCount: number;
  conflictCount: number;
}

export type ApiLogbookPageConflictResolution = LogbookPageConflictResolution;
export type ApiLogbookPageConflict = LogbookPageConflict;

export class ApiLogbookRepository implements LocalLogbookRepository {
  private readonly pilotId: string;

  constructor(pilotId: string) {
    this.pilotId = pilotId;
  }

  async savePage(page: LogbookPage): Promise<void> {
    await fetch("/api/pages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ page }),
    });
  }

  async getPage(pageId: EntityId): Promise<LogbookPage | null> {
    const res = await fetch(`/api/pages/${pageId}`);
    if (!res.ok) return null;
    const data = await res.json() as { page?: LogbookPage };
    return data.page ?? null;
  }

  async listPages(): Promise<LogbookPageSummary[]> {
    const res = await fetch("/api/pages");
    if (!res.ok) return [];
    const data = await res.json() as { pages?: LogbookPage[] };
    const pages = data.pages ?? [];
    return sortLogbookPageSummaries(
      pages.map((page) => ({
        id: page.id,
        year: page.year,
        sheetNumber: page.sheetNumber,
        bookNumber: page.bookNumber,
        referenceImagePath: page.referenceImagePath,
        updatedAt: new Date().toISOString(),
        syncState: "synced" as const,
        serverRevision: null,
      }))
    );
  }

  async deletePage(pageId: EntityId): Promise<void> {
    await fetch(`/api/pages/${pageId}`, { method: "DELETE" });
  }

  async clearPages(): Promise<void> {
    const pages = await this.listPages();
    await Promise.all(pages.map((p) => this.deletePage(p.id)));
  }

  async getSyncOverview(): Promise<ApiRepositorySyncOverview> {
    return {
      deviceId: `web-${this.pilotId}`,
      pullCursor: null,
      lastSyncAt: new Date().toISOString(),
      lastSyncError: null,
      status: "synced",
      pendingMutationCount: 0,
      conflictCount: 0,
    };
  }

  async syncWithServer(): Promise<ApiRepositorySyncOverview> {
    return this.getSyncOverview();
  }

  async listLogbooks(): Promise<Logbook[]> {
    const res = await fetch("/api/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mutations: [], pullCursor: null }),
    });
    if (!res.ok) return [];
    const data = await res.json() as { changes?: { logbooks?: Logbook[] } };
    return data.changes?.logbooks ?? [];
  }

  async getActiveLogbookId(): Promise<string | null> {
    if (typeof window === "undefined") return null;
    return localStorage.getItem(`aerobitacora-active-logbook-${this.pilotId}`);
  }

  async setActiveLogbookId(logbookId: string): Promise<void> {
    if (typeof window !== "undefined") {
      localStorage.setItem(`aerobitacora-active-logbook-${this.pilotId}`, logbookId);
    }
  }

  async saveLogbook(logbook: Logbook): Promise<void> {
    await fetch("/api/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mutations: [
          {
            mutationId: `logbook-${Date.now()}`,
            entityName: "logbook",
            entityId: logbook.id,
            operation: "upsert",
            payload: logbook,
            baseServerRevision: null,
          },
        ],
        pullCursor: null,
      }),
    });
  }

  async getPageConflict(_pageId: EntityId): Promise<LogbookPageConflict | null> {
    return null;
  }

  async resolvePageConflict(
    _pageId: EntityId,
    _resolution: LogbookPageConflictResolution
  ): Promise<void> {
    // no-op: no conflicts in online-only mode
  }
}
