import {
  BadRequestException,
  Controller,
  Get,
  Inject,
  Query,
  Res,
  UseGuards
} from "@nestjs/common";
import type { Response } from "express";
import { pagesToCsv, pagesToJson } from "@aerobitacora/shared";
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
    @Res() res: Response
  ) {
    if (format !== "csv" && format !== "json") {
      throw new BadRequestException("El parámetro format debe ser 'csv' o 'json'.");
    }

    const changes = await this.syncStore.getChangesSinceCursor(null);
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
