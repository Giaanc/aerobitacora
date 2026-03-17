import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Post, Req, UseGuards } from "@nestjs/common";
import type { Request } from "express";
import type { LogbookPage } from "@aerobitacora/shared";
import type { JwtPayload } from "../auth/auth.service";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import type { ISyncStore } from "./sync-store.interface";
import { SYNC_STORE } from "./sync-store.interface";

type AuthedRequest = Request & { pilot: JwtPayload };

@Controller("pages")
@UseGuards(JwtAuthGuard)
export class PageController {
  private readonly store: ISyncStore;

  public constructor(@Inject(SYNC_STORE) store: ISyncStore) {
    this.store = store;
  }

  @Get()
  public async listPages(@Req() req: AuthedRequest): Promise<{ pages: LogbookPage[] }> {
    const changes = await this.store.getChangesSinceCursor(null, req.pilot.sub);
    return { pages: changes.pages };
  }

  @Get(":id")
  public async getPage(
    @Param("id") id: string,
    @Req() req: AuthedRequest
  ): Promise<{ page: LogbookPage | null }> {
    const record = await this.store.getPage(id, req.pilot.sub);
    if (!record || record.deletedAt !== null) return { page: null };
    return { page: record.data };
  }

  @Post()
  @HttpCode(200)
  public async upsertPage(
    @Body() body: { page: LogbookPage },
    @Req() req: AuthedRequest
  ): Promise<{ revision: number; page: LogbookPage }> {
    const now = new Date().toISOString() as `${string}Z`;
    const revision = await this.store.applyPageUpsert(body.page, now, req.pilot.sub);
    return { revision, page: body.page };
  }

  @Delete(":id")
  public async deletePage(
    @Param("id") id: string,
    @Req() req: AuthedRequest
  ): Promise<{ deleted: true }> {
    const now = new Date().toISOString() as `${string}Z`;
    await this.store.applyPageDelete(id, now, req.pilot.sub);
    return { deleted: true };
  }
}
