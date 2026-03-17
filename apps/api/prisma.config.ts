import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    url: process.env.DATABASE_URL ?? "file:./aerobitacora.db"
  },
  migrations: {
    path: "prisma/migrations"
  }
});
