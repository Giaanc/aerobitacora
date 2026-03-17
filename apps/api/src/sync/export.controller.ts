import {
  BadRequestException,
  Controller,
  Get,
  Inject,
  Query,
  Req,
  Res,
  UseGuards
} from "@nestjs/common";
import type { Request, Response } from "express";
import { pagesToCsv, pagesToJson } from "@aerobitacora/shared";
import type { JwtPayload } from "../auth/auth.service";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { SYNC_STORE, ISyncStore } from "./sync-store.interface";

@Controller("export")
export class ExportController {
  private readonly syncStore: ISyncStore;

  public constructor(@Inject(SYNC_STORE) syncStore: ISyncStore) {
    this.syncStore = syncStore;
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  public async export(
    @Query("format") format: string = "json",
    @Req() req: Request,
    @Res() res: Response
  ) {
    if (format !== "csv" && format !== "json") {
      throw new BadRequestException("El parámetro format debe ser 'csv' o 'json'.");
    }

    const pilotId = (req as Request & { pilot: JwtPayload }).pilot.sub;
    const changes = await this.syncStore.getChangesSinceCursor(null, pilotId);
    const pages = changes.pages.filter((p) => !changes.deletedEntityIds.includes(p.id));

    if (format === "csv") {
      const csv = pagesToCsv(pages);
      const filename = `bitacora-${new Date().toISOString().slice(0, 10)}.csv`;
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      res.send(csv);
      return;
    }

    const json = pagesToJson(pages);
    const filename = `bitacora-${new Date().toISOString().slice(0, 10)}.json`;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.send(json);
  }
}
