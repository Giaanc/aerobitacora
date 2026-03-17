import { Body, Controller, Delete, Get, Inject, Param, Post, Req, UseGuards } from "@nestjs/common";
import type { Request } from "express";
import { createLogbook, type Logbook } from "@aerobitacora/shared";
import type { JwtPayload } from "../auth/auth.service";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import type { ISyncStore } from "./sync-store.interface";
import { SYNC_STORE } from "./sync-store.interface";

type AuthedRequest = Request & { pilot: JwtPayload };

@Controller("logbooks")
@UseGuards(JwtAuthGuard)
export class LogbookController {
  private readonly store: ISyncStore;

  public constructor(@Inject(SYNC_STORE) store: ISyncStore) {
    this.store = store;
  }

  @Get()
  public async listLogbooks(@Req() req: AuthedRequest): Promise<Logbook[]> {
    return this.store.getLogbooksForPilot(req.pilot.sub);
  }

  @Post()
  public async createLogbook(
    @Req() req: AuthedRequest,
    @Body() body: { title?: string }
  ): Promise<Logbook> {
    const now = new Date().toISOString() as `${string}Z`;
    const logbook = createLogbook({
      title: body.title ?? "Mi Bitácora",
      pilotId: req.pilot.sub,
      now
    });
    await this.store.applyLogbookUpsert(logbook, now, req.pilot.sub);
    return logbook;
  }

  @Delete(":id")
  public async deleteLogbook(
    @Req() req: AuthedRequest,
    @Param("id") logbookId: string
  ): Promise<{ deleted: true }> {
    await this.store.applyLogbookDelete(logbookId, req.pilot.sub);
    return { deleted: true };
  }
}
