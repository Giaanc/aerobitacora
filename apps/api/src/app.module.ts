import { Module } from "@nestjs/common";
import { AppController } from "./app.controller";
import { AppService } from "./app.service";
import { SyncController } from "./sync/sync.controller";
import { SyncService } from "./sync/sync.service";
import { ExportController } from "./sync/export.controller";
import { LogbookController } from "./sync/logbook.controller";
import { SYNC_STORE } from "./sync/sync-store.interface";
import { InMemorySyncStore } from "./sync/sync.store";
import { PrismaSyncStore } from "./sync/prisma-sync.store";
import { DatabaseModule } from "./database/database.module";
import { AuthModule } from "./auth/auth.module";

const usePrisma = Boolean(process.env.DATABASE_URL);

@Module({
  imports: [
    ...(usePrisma ? [DatabaseModule] : []),
    AuthModule,
  ],
  controllers: [AppController, SyncController, ExportController, LogbookController],
  providers: [
    AppService,
    SyncService,
    usePrisma
      ? { provide: SYNC_STORE, useClass: PrismaSyncStore }
      : { provide: SYNC_STORE, useClass: InMemorySyncStore },
  ],
})
export class AppModule {}
