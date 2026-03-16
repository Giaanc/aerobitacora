import * as SQLite from "expo-sqlite";
import {
  buildLogbookPageSummary,
  sortLogbookPageSummaries,
  type LocalLogbookRepository,
  type LogbookPage,
  type LogbookPageSummary
} from "@aerobitacora/shared";

const seedVersionKey = "demo-seed-version";

export class SqliteLogbookRepository implements LocalLogbookRepository {
  private readonly database: SQLite.SQLiteDatabase;

  public constructor() {
    this.database = SQLite.openDatabaseSync("aerobitacora.db");

    this.database.execSync(`
      CREATE TABLE IF NOT EXISTS app_meta (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS logbook_pages (
        id TEXT PRIMARY KEY NOT NULL,
        year INTEGER NOT NULL,
        sheet_number INTEGER NOT NULL,
        book_number INTEGER,
        reference_image_path TEXT,
        updated_at TEXT NOT NULL,
        payload TEXT NOT NULL
      );
    `);
  }

  public async savePage(page: LogbookPage): Promise<void> {
    const payload = JSON.stringify(page);
    const updatedAt = new Date().toISOString();

    this.database.runSync(
      `
        INSERT OR REPLACE INTO logbook_pages (
          id,
          year,
          sheet_number,
          book_number,
          reference_image_path,
          updated_at,
          payload
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
      `,
      [
        page.id,
        page.year,
        page.sheetNumber,
        page.bookNumber,
        page.referenceImagePath,
        updatedAt,
        payload
      ]
    );
  }

  public async getPage(pageId: string): Promise<LogbookPage | null> {
    const row = this.database.getFirstSync<{ payload: string }>(
      "SELECT payload FROM logbook_pages WHERE id = ?",
      [pageId]
    );

    return row ? (JSON.parse(row.payload) as LogbookPage) : null;
  }

  public async listPages(): Promise<LogbookPageSummary[]> {
    const rows = this.database.getAllSync<
      LogbookPageSummary & {
        payload: string;
      }
    >(
      `
        SELECT
          id,
          year,
          sheet_number AS sheetNumber,
          book_number AS bookNumber,
          reference_image_path AS referenceImagePath,
          updated_at AS updatedAt,
          payload
        FROM logbook_pages
      `
    );

    return sortLogbookPageSummaries(
      rows.map((row) => buildLogbookPageSummary(JSON.parse(row.payload) as LogbookPage, row.updatedAt))
    );
  }

  public async deletePage(pageId: string): Promise<void> {
    this.database.runSync("DELETE FROM logbook_pages WHERE id = ?", [pageId]);
  }

  public async clearPages(): Promise<void> {
    this.database.runSync("DELETE FROM logbook_pages");
  }

  public hasSeededSampleData(): boolean {
    const row = this.database.getFirstSync<{ value: string }>(
      "SELECT value FROM app_meta WHERE key = ?",
      [seedVersionKey]
    );

    return row?.value === "v1";
  }

  public markSeededSampleData(): void {
    this.database.runSync(
      `
        INSERT OR REPLACE INTO app_meta (key, value)
        VALUES (?, ?)
      `,
      [seedVersionKey, "v1"]
    );
  }
}
