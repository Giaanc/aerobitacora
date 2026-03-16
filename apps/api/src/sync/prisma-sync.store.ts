import { Injectable } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import type { LogbookPage, SyncMutation, SyncResponse, UtcTimestampString } from "@aerobitacora/shared";
import { PrismaService } from "../database/prisma.service";
import type { ISyncStore, StoredPageRecord } from "./sync-store.interface";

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
          payload: JSON.parse(JSON.stringify(page)),
          serverRevision: revision,
          updatedAt: occurredAt,
          deletedAt: null
        },
        update: {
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
        ...(cursorValue !== null && Number.isFinite(cursorValue)
          ? { revision: { gt: String(cursorValue) } }
          : {})
      },
      orderBy: { id: "asc" }
    });

    const filtered = cursorValue !== null && Number.isFinite(cursorValue)
      ? relevantChanges.filter((r) => Number(r.revision) > cursorValue)
      : relevantChanges;

    const upsertedEntityIds = new Set(
      filtered.filter((r) => r.deletedAt === null).map((r) => r.entityId)
    );
    const deletedEntityIds = Array.from(
      new Set(filtered.filter((r) => r.deletedAt !== null).map((r) => r.entityId))
    );

    const pageRows = upsertedEntityIds.size > 0
      ? await this.prisma.storedPage.findMany({
          where: { id: { in: Array.from(upsertedEntityIds) }, pilotId, deletedAt: null }
        })
      : [];

    const uniquePages = pageRows.map((r) => r.payload as unknown as LogbookPage);
    const pageServerRevisions = Object.fromEntries(
      pageRows.map((r) => [r.id, r.serverRevision])
    );
    const entries = uniquePages.flatMap((page) => page.entries);

    return {
      pages: uniquePages,
      pageServerRevisions,
      entries,
      deletedEntityIds
    };
  }

  public async validateBaseRevision(mutation: SyncMutation, pilotId: string): Promise<boolean> {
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
}
