import "reflect-metadata";
import { Logger } from "@nestjs/common";
import { createApp } from "./app.factory";

async function bootstrap() {
  const app = await createApp();
  const port = process.env.PORT ? Number(process.env.PORT) : 3001;

  await app.listen(port);

  const logger = new Logger("Bootstrap");
  logger.log(`Application listening on port ${port}`);
}

void bootstrap();
