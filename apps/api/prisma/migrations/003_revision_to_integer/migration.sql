-- AlterTable: change revision column from TEXT to INTEGER
ALTER TABLE "ChangeLogEntry" ALTER COLUMN "revision" TYPE INTEGER USING "revision"::INTEGER;

-- AlterTable: change serverRevision column from TEXT to INTEGER
ALTER TABLE "StoredPage" ALTER COLUMN "serverRevision" TYPE INTEGER USING "serverRevision"::INTEGER;
