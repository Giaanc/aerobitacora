import "reflect-metadata";
import { execSync } from "child_process";
import { Logger } from "@nestjs/common";
import { createApp } from "./app.factory";

import { resolve } from "path";

// Ensure DATABASE_URL always has a default before NestJS modules load.
// Use an absolute path so the DB file is always in apps/api/ regardless of CWD.
if (!process.env.DATABASE_URL) {
  const dbPath = resolve(__dirname, "..", "aerobitacora.db");
  process.env.DATABASE_URL = `file:${dbPath}`;
}

async function bootstrap() {
  const logger = new Logger("Bootstrap");

  // Auto-run migrations on startup
  try {
    logger.log("Running database migrations...");
    execSync("npx prisma migrate deploy", {
      cwd: __dirname + "/..",
      env: { ...process.env },
      stdio: "inherit",
    });
    logger.log("Migrations applied successfully.");
  } catch (err) {
    logger.error("Migration failed", err);
    process.exit(1);
  }

  const app = await createApp();
  const port = process.env.PORT ? Number(process.env.PORT) : 3001;

  await app.listen(port);
  logger.log(`Application listening on port ${port}`);
  logger.log(`Persistence mode: prisma/sqlite (${process.env.DATABASE_URL})`);
}

void bootstrap();
