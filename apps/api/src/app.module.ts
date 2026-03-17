import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerModule, ThrottlerGuard } from "@nestjs/throttler";
import { AppController } from "./app.controller";
import { AppService } from "./app.service";
import { SyncController } from "./sync/sync.controller";
import { SyncService } from "./sync/sync.service";
import { LogbookController } from "./sync/logbook.controller";
import { SYNC_STORE } from "./sync/sync-store.interface";
import { InMemorySyncStore } from "./sync/sync.store";
import { PrismaSyncStore } from "./sync/prisma-sync.store";
import { DatabaseModule } from "./database/database.module";
import { AuthModule } from "./auth/auth.module";

const usePrisma = Boolean(process.env.DATABASE_URL);

@Module({
  imports: [
    ThrottlerModule.forRoot({
      throttlers: [{ name: 'default', ttl: 60000, limit: 20 }],
    }),
    ...(usePrisma ? [DatabaseModule] : []),
    AuthModule,
  ],
  controllers: [AppController, SyncController, LogbookController],
  providers: [
    AppService,
    SyncService,
    usePrisma
      ? { provide: SYNC_STORE, useClass: PrismaSyncStore }
      : { provide: SYNC_STORE, useClass: InMemorySyncStore },
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
