import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerModule, ThrottlerGuard } from "@nestjs/throttler";
import { AppController } from "./app.controller";
import { AppService } from "./app.service";
import { SyncController } from "./sync/sync.controller";
import { SyncService } from "./sync/sync.service";
import { LogbookController } from "./sync/logbook.controller";
import { PageController } from "./sync/page.controller";
import { SYNC_STORE } from "./sync/sync-store.interface";
import { PrismaSyncStore } from "./sync/prisma-sync.store";
import { DatabaseModule } from "./database/database.module";
import { AuthModule } from "./auth/auth.module";

@Module({
  imports: [
    ThrottlerModule.forRoot({
      throttlers: [{ name: 'default', ttl: 60000, limit: 20 }],
    }),
    DatabaseModule,
    AuthModule,
  ],
  controllers: [AppController, SyncController, LogbookController, PageController],
  providers: [
    AppService,
    SyncService,
    { provide: SYNC_STORE, useClass: PrismaSyncStore },
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
