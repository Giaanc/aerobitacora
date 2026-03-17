-- Migration: 002_add_logbooks_and_page_relation
-- Completes the Prisma/PostgreSQL schema for persisted logbooks by:
-- 1. creating the logbooks table
-- 2. adding stored_pages.logbook_id
-- 3. wiring indexes and foreign keys for page-to-logbook relations

CREATE TABLE IF NOT EXISTS "logbooks" (
    "id"         TEXT NOT NULL PRIMARY KEY,
    "pilot_id"   TEXT NOT NULL REFERENCES "pilots"("id"),
    "title"      TEXT NOT NULL,
    "created_at" TEXT NOT NULL,
    "updated_at" TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS "logbooks_pilot_id_idx" ON "logbooks"("pilot_id");

ALTER TABLE "stored_pages"
    ADD COLUMN IF NOT EXISTS "logbook_id" TEXT;

CREATE INDEX IF NOT EXISTS "stored_pages_logbook_id_idx" ON "stored_pages"("logbook_id");

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'logbooks_pilot_id_fkey'
    ) THEN
        ALTER TABLE "logbooks"
            ADD CONSTRAINT "logbooks_pilot_id_fkey"
            FOREIGN KEY ("pilot_id")
            REFERENCES "pilots"("id")
            ON DELETE RESTRICT
            ON UPDATE CASCADE;
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'stored_pages_logbook_id_fkey'
    ) THEN
        ALTER TABLE "stored_pages"
            ADD CONSTRAINT "stored_pages_logbook_id_fkey"
            FOREIGN KEY ("logbook_id")
            REFERENCES "logbooks"("id")
            ON DELETE SET NULL
            ON UPDATE CASCADE;
    END IF;
END $$;
