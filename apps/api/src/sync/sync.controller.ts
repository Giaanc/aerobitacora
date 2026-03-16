import { BadRequestException, Body, Controller, Inject, Post } from "@nestjs/common";
import { syncRequestSchema } from "@aerobitacora/shared";
import { SyncService } from "./sync.service";

@Controller("sync")
export class SyncController {
  private readonly syncService: SyncService;

  public constructor(@Inject(SyncService) syncService: SyncService) {
    this.syncService = syncService;
  }

  @Post()
  public async sync(@Body() payload: unknown) {
    const parsedPayload = syncRequestSchema.safeParse(payload);

    if (!parsedPayload.success) {
      throw new BadRequestException({
        message: "sync_request_validation_failed",
        issues: parsedPayload.error.flatten()
      });
    }

    return this.syncService.sync(parsedPayload.data);
  }
}
