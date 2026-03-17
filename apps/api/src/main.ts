import "reflect-metadata";
import { Logger } from "@nestjs/common";
import { createApp } from "./app.factory";

async function bootstrap() {
  const app = await createApp();
  const port = process.env.PORT ? Number(process.env.PORT) : 3001;
  const hasDatabaseUrl = Boolean(process.env.DATABASE_URL?.trim());

  await app.listen(port);

  const logger = new Logger("Bootstrap");
  logger.log(`Application listening on port ${port}`);
  if (hasDatabaseUrl) {
    logger.log("Persistence mode: prisma/sqlite");
    return;
  }

  logger.warn(
    "DATABASE_URL is not set; using in-memory auth/sync stores. Accounts and remote data reset when the API restarts."
  );
  logger.warn("Create apps/api/.env from apps/api/.env.example and set DATABASE_URL to a SQLite file path for persistence.");
}

void bootstrap();
