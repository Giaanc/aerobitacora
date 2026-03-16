import {
  buildLogbookPageSummary,
  sortLogbookPageSummaries,
  type LocalLogbookRepository,
  type LogbookPage,
  type LogbookPageSummary
} from "@aerobitacora/shared";

const pagesStorageKey = "aerobitacora.mobile.logbook-pages";
const seedVersionKey = "aerobitacora.mobile.demo-seed-version";

const readStoredPages = (): LogbookPage[] => {
  if (typeof window === "undefined") {
    return [];
  }

  const rawValue = window.localStorage.getItem(pagesStorageKey);

  if (!rawValue) {
    return [];
  }

  try {
    return JSON.parse(rawValue) as LogbookPage[];
  } catch {
    return [];
  }
};

const writeStoredPages = (pages: readonly LogbookPage[]) => {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(pagesStorageKey, JSON.stringify(pages));
};

export class SqliteLogbookRepository implements LocalLogbookRepository {
  public async savePage(page: LogbookPage): Promise<void> {
    const pages = readStoredPages();
    const nextPages = pages.filter((storedPage) => storedPage.id !== page.id).concat(page);
    writeStoredPages(nextPages);
  }

  public async getPage(pageId: string): Promise<LogbookPage | null> {
    return readStoredPages().find((page) => page.id === pageId) ?? null;
  }

  public async listPages(): Promise<LogbookPageSummary[]> {
    return sortLogbookPageSummaries(
      readStoredPages().map((page) => buildLogbookPageSummary(page, page.entries.at(-1)?.audit.updatedAt ?? new Date(0).toISOString()))
    );
  }

  public async deletePage(pageId: string): Promise<void> {
    writeStoredPages(readStoredPages().filter((page) => page.id !== pageId));
  }

  public async clearPages(): Promise<void> {
    writeStoredPages([]);
  }

  public hasSeededSampleData(): boolean {
    if (typeof window === "undefined") {
      return false;
    }

    return window.localStorage.getItem(seedVersionKey) === "v1";
  }

  public markSeededSampleData(): void {
    if (typeof window === "undefined") {
      return;
    }

    window.localStorage.setItem(seedVersionKey, "v1");
  }
}
