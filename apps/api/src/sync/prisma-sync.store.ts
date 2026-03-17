import { Injectable } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import type { Logbook, LogbookPage, SyncMutation, SyncResponse, UtcTimestampString } from "@aerobitacora/shared";
import { PrismaService } from "../database/prisma.service";
import type { ISyncStore, StoredLogbookRecord, StoredPageRecord } from "./sync-store.interface";

@Injectable()
export class PrismaSyncStore implements ISyncStore {
  private readonly prisma: PrismaService;

  public constructor(prisma: PrismaService) {
    this.prisma = prisma;
  }

  public async getPage(pageId: string, pilotId: string): Promise<StoredPageRecord | null> {
    const row = await this.prisma.storedPage.findFirst({
      where: { id: pageId, pilotId }
    });
    if (!row) return null;

    return {
      data: row.payload as unknown as LogbookPage,
      serverRevision: row.serverRevision,
      updatedAt: row.updatedAt as UtcTimestampString,
      deletedAt: row.deletedAt as UtcTimestampString | null
    };
  }

  public async applyPageUpsert(
    page: LogbookPage,
    occurredAt: UtcTimestampString,
    pilotId: string
  ): Promise<string> {
    const revision = await this.nextRevision();

    await this.prisma.$transaction([
      this.prisma.storedPage.upsert({
        where: { id: page.id },
        create: {
          id: page.id,
          pilotId,
          logbookId: page.logbookId ?? null,
          payload: JSON.parse(JSON.stringify(page)),
          serverRevision: revision,
          updatedAt: occurredAt,
          deletedAt: null
        },
        update: {
          logbookId: page.logbookId ?? null,
          payload: JSON.parse(JSON.stringify(page)),
          serverRevision: revision,
          updatedAt: occurredAt,
          deletedAt: null
        }
      }),
      this.prisma.changeLogEntry.create({
        data: {
          pilotId,
          revision,
          entityName: "logbookPage",
          entityId: page.id,
          changedAt: occurredAt,
          deletedAt: null
        }
      })
    ]);

    return revision;
  }

  public async applyPageDelete(
    pageId: string,
    deletedAt: UtcTimestampString,
    pilotId: string
  ): Promise<string> {
    const revision = await this.nextRevision();

    const existing = await this.prisma.storedPage.findFirst({
      where: { id: pageId, pilotId }
    });

    const operations: Prisma.PrismaPromise<unknown>[] = [
      this.prisma.changeLogEntry.create({
        data: {
          pilotId,
          revision,
          entityName: "logbookPage",
          entityId: pageId,
          changedAt: deletedAt,
          deletedAt
        }
      })
    ];

    if (existing) {
      operations.push(
        this.prisma.storedPage.update({
          where: { id: pageId },
          data: {
            deletedAt,
            updatedAt: deletedAt,
            serverRevision: revision
          }
        }) as unknown as Prisma.PrismaPromise<unknown>
      );
    }

    await this.prisma.$transaction(operations);
    return revision;
  }

  public async getLogbook(logbookId: string, pilotId: string): Promise<StoredLogbookRecord | null> {
    const row = await this.prisma.logbook.findFirst({ where: { id: logbookId, pilotId } });
    if (!row) return null;
    return {
      data: { id: row.id, pilotId: row.pilotId, title: row.title, createdAt: row.createdAt, updatedAt: row.updatedAt },
      updatedAt: row.updatedAt as UtcTimestampString
    };
  }

  public async applyLogbookUpsert(
    logbook: Logbook,
    occurredAt: UtcTimestampString,
    pilotId: string
  ): Promise<string> {
    const revision = await this.nextRevision();

    await this.prisma.$transaction([
      this.prisma.logbook.upsert({
        where: { id: logbook.id },
        create: { id: logbook.id, pilotId, title: logbook.title, createdAt: occurredAt, updatedAt: occurredAt },
        update: { title: logbook.title, updatedAt: occurredAt }
      }),
      this.prisma.changeLogEntry.create({
        data: { pilotId, revision, entityName: "logbook", entityId: logbook.id, changedAt: occurredAt, deletedAt: null }
      })
    ]);

    return revision;
  }

  public async applyLogbookDelete(logbookId: string, pilotId: string): Promise<string> {
    const revision = await this.nextRevision();
    const now = new Date().toISOString();

    await this.prisma.$transaction([
      this.prisma.logbook.deleteMany({ where: { id: logbookId, pilotId } }),
      this.prisma.changeLogEntry.create({
        data: { pilotId, revision, entityName: "logbook", entityId: logbookId, changedAt: now, deletedAt: now }
      })
    ]);

    return revision;
  }

  public async getLogbooksForPilot(pilotId: string): Promise<Logbook[]> {
    const rows = await this.prisma.logbook.findMany({ where: { pilotId } });
    return rows.map((r) => ({ id: r.id, pilotId: r.pilotId, title: r.title, createdAt: r.createdAt, updatedAt: r.updatedAt }));
  }

  public async getServerRevision(): Promise<string> {
    const row = await this.prisma.syncRevision.findUnique({ where: { id: 1 } });
    return String(row?.value ?? 0);
  }

  public async getChangesSinceCursor(
    pullCursor: string | null,
    pilotId: string
  ): Promise<SyncResponse["changes"]> {
    const cursorValue = pullCursor === null ? null : Number(pullCursor);

    const relevantChanges = await this.prisma.changeLogEntry.findMany({
      where: {
        pilotId,
        // NOTE: TEXT comparison is lexicographic ("9" > "10"). The JS filter below compensates.
        // TODO: Phase 3 migration will change revision column to INTEGER for native comparison.
        ...(cursorValue !== null && Number.isFinite(cursorValue)
          ? { revision: { gt: String(cursorValue) } }
          : {})
      },
      orderBy: { id: "asc" }
    });

    const filtered = cursorValue !== null && Number.isFinite(cursorValue)
      ? relevantChanges.filter((r) => Number(r.revision) > cursorValue)
      : relevantChanges;

    const pageChanges = filtered.filter((r) => r.entityName === "logbookPage");
    const logbookChanges = filtered.filter((r) => r.entityName === "logbook");

    const upsertedPageIds = new Set(
      pageChanges.filter((r) => r.deletedAt === null).map((r) => r.entityId)
    );
    const upsertedLogbookIds = new Set(
      logbookChanges.filter((r) => r.deletedAt === null).map((r) => r.entityId)
    );
    const deletedEntityIds = Array.from(
      new Set(filtered.filter((r) => r.deletedAt !== null).map((r) => r.entityId))
    );

    const pageRows = upsertedPageIds.size > 0
      ? await this.prisma.storedPage.findMany({
          where: { id: { in: Array.from(upsertedPageIds) }, pilotId, deletedAt: null }
        })
      : [];

    const logbookRows = upsertedLogbookIds.size > 0
      ? await this.prisma.logbook.findMany({ where: { id: { in: Array.from(upsertedLogbookIds) }, pilotId } })
      : [];

    const uniquePages = pageRows.map((r) => r.payload as unknown as LogbookPage);
    const pageServerRevisions = Object.fromEntries(pageRows.map((r) => [r.id, r.serverRevision]));
    const entries = uniquePages.flatMap((page) => page.entries);
    const logbooks: Logbook[] = logbookRows.map((r) => ({ id: r.id, pilotId: r.pilotId, title: r.title, createdAt: r.createdAt, updatedAt: r.updatedAt }));

    return { pages: uniquePages, pageServerRevisions, entries, deletedEntityIds, logbooks };
  }

  public async validateBaseRevision(mutation: SyncMutation, pilotId: string): Promise<boolean> {
    if (mutation.entityName === "logbook") {
      return true;
    }

    const existing = await this.prisma.storedPage.findFirst({
      where: { id: mutation.entityId, pilotId },
      select: { serverRevision: true }
    });

    if (mutation.operation === "upsert" && mutation.baseServerRevision === null) {
      return existing === null;
    }

    if (!existing) return false;

    return mutation.baseServerRevision === existing.serverRevision;
  }

  private async nextRevision(): Promise<string> {
    const row = await this.prisma.syncRevision.upsert({
      where: { id: 1 },
      create: { id: 1, value: 1 },
      update: { value: { increment: 1 } }
    });
    return String(row.value);
  }

  private async currentRevisionString(): Promise<string> {
    return this.getServerRevision();
  }
}
