-- Migration: 001_add_pilot_isolation
-- Adds pilotId to stored_pages and sync_changelog for multi-tenant data isolation.
-- Also adds foreign key relations to the pilots table.

-- Create the pilots table first (if not exists)
CREATE TABLE IF NOT EXISTS "pilots" (
    "id"             TEXT NOT NULL PRIMARY KEY,
    "email"          TEXT NOT NULL UNIQUE,
    "password_hash"  TEXT NOT NULL,
    "name"           TEXT,
    "license_number" TEXT,
    "created_at"     TEXT NOT NULL,
    "updated_at"     TEXT NOT NULL
);

-- Create sync_revision table
CREATE TABLE IF NOT EXISTS "sync_revision" (
    "id"    INTEGER NOT NULL PRIMARY KEY DEFAULT 1,
    "value" INTEGER NOT NULL DEFAULT 0
);

-- Create stored_pages with pilot isolation
CREATE TABLE IF NOT EXISTS "stored_pages" (
    "id"              TEXT    NOT NULL PRIMARY KEY,
    "pilot_id"        TEXT    NOT NULL REFERENCES "pilots"("id"),
    "payload"         JSONB   NOT NULL,
    "server_revision" TEXT    NOT NULL,
    "updated_at"      TEXT    NOT NULL,
    "deleted_at"      TEXT
);

CREATE INDEX IF NOT EXISTS "stored_pages_pilot_id_idx" ON "stored_pages"("pilot_id");

-- Create sync_changelog with pilot isolation
CREATE TABLE IF NOT EXISTS "sync_changelog" (
    "id"          SERIAL  NOT NULL PRIMARY KEY,
    "pilot_id"    TEXT    NOT NULL REFERENCES "pilots"("id"),
    "revision"    TEXT    NOT NULL,
    "entity_name" TEXT    NOT NULL,
    "entity_id"   TEXT    NOT NULL,
    "changed_at"  TEXT    NOT NULL,
    "deleted_at"  TEXT
);

CREATE INDEX IF NOT EXISTS "sync_changelog_pilot_id_revision_idx" ON "sync_changelog"("pilot_id", "revision");
