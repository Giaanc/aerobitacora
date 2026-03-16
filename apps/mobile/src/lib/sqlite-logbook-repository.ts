import type { LocalLogbookRepository, LogbookPage, LogbookPageSummary } from "@aerobitacora/shared";
import { Platform } from "react-native";

type RepositoryWithSeed = LocalLogbookRepository & {
  hasSeededSampleData(): boolean;
  markSeededSampleData(): void;
};

let repositoryConstructor: (new () => RepositoryWithSeed) | null = null;

const resolveRepositoryConstructor = (): new () => RepositoryWithSeed => {
  if (repositoryConstructor) {
    return repositoryConstructor;
  }

  if (Platform.OS === "web") {
    repositoryConstructor = require("./sqlite-logbook-repository.web").SqliteLogbookRepository as new () => RepositoryWithSeed;
    return repositoryConstructor;
  }

  repositoryConstructor = require("./sqlite-logbook-repository.native").SqliteLogbookRepository as new () => RepositoryWithSeed;
  return repositoryConstructor;
};

export class SqliteLogbookRepository implements LocalLogbookRepository {
  private readonly repository: RepositoryWithSeed;

  public constructor() {
    const Repository = resolveRepositoryConstructor();
    this.repository = new Repository();
  }

  public async savePage(page: LogbookPage): Promise<void> {
    return this.repository.savePage(page);
  }

  public async getPage(pageId: string): Promise<LogbookPage | null> {
    return this.repository.getPage(pageId);
  }

  public async listPages(): Promise<LogbookPageSummary[]> {
    return this.repository.listPages();
  }

  public async deletePage(pageId: string): Promise<void> {
    return this.repository.deletePage(pageId);
  }

  public async clearPages(): Promise<void> {
    return this.repository.clearPages();
  }

  public hasSeededSampleData(): boolean {
    return this.repository.hasSeededSampleData();
  }

  public markSeededSampleData(): void {
    this.repository.markSeededSampleData();
  }
}
