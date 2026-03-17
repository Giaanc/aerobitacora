import { BadRequestException, Body, Controller, Inject, Post, Req, UseGuards } from "@nestjs/common";
import type { Request } from "express";
import { syncRequestSchema } from "@aerobitacora/shared";
import type { JwtPayload } from "../auth/auth.service";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { SyncService } from "./sync.service";

@Controller("sync")
export class SyncController {
  private readonly syncService: SyncService;

  public constructor(@Inject(SyncService) syncService: SyncService) {
    this.syncService = syncService;
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  public async sync(@Body() payload: unknown, @Req() req: Request) {
    const parsedPayload = syncRequestSchema.safeParse(payload);

    if (!parsedPayload.success) {
      throw new BadRequestException({
        message: "sync_request_validation_failed",
        issues: parsedPayload.error.flatten()
      });
    }

    const pilotId = (req as Request & { pilot: JwtPayload }).pilot.sub;
    return this.syncService.sync(parsedPayload.data, pilotId);
  }
}
