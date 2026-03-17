-- CreateTable
CREATE TABLE "sync_revision" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "value" INTEGER NOT NULL DEFAULT 0
);

-- CreateTable
CREATE TABLE "stored_pages" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "pilot_id" TEXT NOT NULL,
    "logbook_id" TEXT,
    "payload" JSONB NOT NULL,
    "server_revision" INTEGER NOT NULL,
    "updated_at" TEXT NOT NULL,
    "deleted_at" TEXT,
    CONSTRAINT "stored_pages_pilot_id_fkey" FOREIGN KEY ("pilot_id") REFERENCES "pilots" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stored_pages_logbook_id_fkey" FOREIGN KEY ("logbook_id") REFERENCES "logbooks" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "logbooks" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "pilot_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "created_at" TEXT NOT NULL,
    "updated_at" TEXT NOT NULL,
    CONSTRAINT "logbooks_pilot_id_fkey" FOREIGN KEY ("pilot_id") REFERENCES "pilots" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "sync_changelog" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "pilot_id" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "entity_name" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "changed_at" TEXT NOT NULL,
    "deleted_at" TEXT,
    CONSTRAINT "sync_changelog_pilot_id_fkey" FOREIGN KEY ("pilot_id") REFERENCES "pilots" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "pilots" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "name" TEXT,
    "license_number" TEXT,
    "created_at" TEXT NOT NULL,
    "updated_at" TEXT NOT NULL
);

-- CreateIndex
CREATE INDEX "stored_pages_pilot_id_idx" ON "stored_pages"("pilot_id");

-- CreateIndex
CREATE INDEX "stored_pages_logbook_id_idx" ON "stored_pages"("logbook_id");

-- CreateIndex
CREATE INDEX "logbooks_pilot_id_idx" ON "logbooks"("pilot_id");

-- CreateIndex
CREATE INDEX "sync_changelog_pilot_id_revision_idx" ON "sync_changelog"("pilot_id", "revision");

-- CreateIndex
CREATE UNIQUE INDEX "pilots_email_key" ON "pilots"("email");
