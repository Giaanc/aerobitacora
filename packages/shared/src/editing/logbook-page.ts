import {
  createEntityId,
  type AuditMetadata,
  type EntityId,
  type UtcTimestampString
} from "../domain/common";
import {
  createEmptyEntry,
  type FlightEntry,
  type Logbook,
  type LogbookPage,
  type NumericTotals
} from "../domain/logbook";
import { logbookPageSchema } from "../schemas/logbook.schema";
import { calculatePageRollups } from "../totals/calculate-page-rollups";

export type EditableEntryFields = Omit<FlightEntry, "id" | "pageId" | "lineNumber" | "audit">;
export type FlightEntryPatch = Partial<EditableEntryFields>;
export type EditablePageFields = Pick<
  LogbookPage,
  "year" | "sheetNumber" | "bookNumber" | "referenceImagePath" | "previousTotals" | "transcribedPageTotals"
>;

const createLocalAudit = (
  now: UtcTimestampString,
  current?: AuditMetadata
): AuditMetadata => ({
  createdAt: current?.createdAt ?? now,
  updatedAt: now,
  deletedAt: null,
  syncStatus: "local"
});

const validatePage = (page: LogbookPage): LogbookPage => {
  return logbookPageSchema.parse(page) as LogbookPage;
};

const resequenceEntries = (
  entries: readonly FlightEntry[],
  now: UtcTimestampString
): FlightEntry[] => {
  return entries.map((entry, index) => {
    const lineNumber = index + 1;

    if (entry.lineNumber === lineNumber) {
      return entry;
    }

    return {
      ...entry,
      lineNumber,
      audit: createLocalAudit(now, entry.audit)
    };
  });
};

export const cloneLogbookPage = (page: LogbookPage): LogbookPage => {
  return validatePage(JSON.parse(JSON.stringify(page)) as LogbookPage);
};

export const createEntryDraft = (input: {
  pageId: EntityId;
  now: UtcTimestampString;
  lineNumber?: number;
  defaults?: Partial<EditableEntryFields>;
}): FlightEntry => {
  return createEmptyEntry({
    id: createEntityId("entry"),
    pageId: input.pageId,
    lineNumber: input.lineNumber ?? 1,
    audit: createLocalAudit(input.now),
    ...input.defaults
  });
};

export const updatePageMetadata = (
  page: LogbookPage,
  patch: Partial<EditablePageFields>
): LogbookPage => {
  return validatePage({
    ...page,
    ...patch
  });
};

export const insertEntry = (
  page: LogbookPage,
  entry: FlightEntry,
  options: {
    atIndex?: number;
    now: UtcTimestampString;
  }
): LogbookPage => {
  const insertIndex = Math.max(0, Math.min(options.atIndex ?? page.entries.length, page.entries.length));
  const nextEntries = [...page.entries];

  nextEntries.splice(insertIndex, 0, {
    ...entry,
    pageId: page.id,
    audit: createLocalAudit(options.now, entry.audit)
  });

  return validatePage({
    ...page,
    entries: resequenceEntries(nextEntries, options.now)
  });
};

export const updateEntry = (
  page: LogbookPage,
  entryId: EntityId,
  patch: FlightEntryPatch,
  options: {
    now: UtcTimestampString;
  }
): LogbookPage => {
  let found = false;

  const nextEntries = page.entries.map((entry) => {
    if (entry.id !== entryId) {
      return entry;
    }

    found = true;

    return {
      ...entry,
      ...patch,
      pageId: page.id,
      audit: createLocalAudit(options.now, entry.audit)
    };
  });

  if (!found) {
    throw new Error(`Entry '${entryId}' was not found in page '${page.id}'.`);
  }

  return validatePage({
    ...page,
    entries: resequenceEntries(nextEntries, options.now)
  });
};

export const removeEntry = (
  page: LogbookPage,
  entryId: EntityId,
  options: {
    now: UtcTimestampString;
  }
): LogbookPage => {
  const nextEntries = page.entries.filter((entry) => entry.id !== entryId);

  return validatePage({
    ...page,
    entries: resequenceEntries(nextEntries, options.now)
  });
};

export const cloneNumericTotals = (totals: NumericTotals): NumericTotals => ({
  totalMinutes: totals.totalMinutes,
  categoryMinutes: { ...totals.categoryMinutes },
  landings: { ...totals.landings },
  conditions: { ...totals.conditions },
  approachesCount: totals.approachesCount,
  simulatorMinutes: totals.simulatorMinutes,
  crossCountryMinutes: totals.crossCountryMinutes,
  soloMinutes: totals.soloMinutes,
  roleMinutes: { ...totals.roleMinutes }
});

export const createSampleLogbookPageInstance = (
  source: LogbookPage,
  now: UtcTimestampString
): LogbookPage => {
  const cloned = cloneLogbookPage(source);
  const pageId = createEntityId("page");

  return validatePage({
    ...cloned,
    id: pageId,
    logbookId: cloned.logbookId,
    entries: cloned.entries.map((entry, index) => ({
      ...entry,
      id: createEntityId("entry"),
      pageId,
      lineNumber: index + 1,
      audit: createLocalAudit(now)
    }))
  });
};

export const createNextLogbookPage = (
  sourcePage: LogbookPage,
  _now: UtcTimestampString
): LogbookPage => {
  const pageId = createEntityId("page");
  const cumulativeTotals = calculatePageRollups(sourcePage).cumulative;

  return validatePage({
    id: pageId,
    logbookId: sourcePage.logbookId,
    year: sourcePage.year,
    sheetNumber: sourcePage.sheetNumber + 1,
    bookNumber: sourcePage.bookNumber,
    referenceImagePath: sourcePage.referenceImagePath,
    previousTotals: cloneNumericTotals(cumulativeTotals),
    transcribedPageTotals: undefined,
    entries: []
  });
};

export const createLogbook = (input: {
  title: string;
  pilotId: string;
  now: UtcTimestampString;
}): Logbook => ({
  id: createEntityId("logbook"),
  pilotId: input.pilotId,
  title: input.title,
  createdAt: input.now,
  updatedAt: input.now
});
