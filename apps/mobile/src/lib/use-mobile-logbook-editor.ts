import {
  buildLogbookPageSummary,
  calculatePageRollups,
  cloneLogbookPage,
  createEntryDraft,
  createEntityId,
  createNextLogbookPage,
  createSampleLogbookPageInstance,
  createUtcTimestamp,
  insertEntry,
  removeEntry,
  sampleLogbookPage,
  sortLogbookPageSummaries,
  updateEntry,
  updatePageMetadata,
  type FlightEntryPatch,
  type ISODateString,
  type LogbookPage,
  type LogbookPageSummary,
  type SyncRequest,
  type SyncResponse
} from "@aerobitacora/shared";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SqliteLogbookRepository } from "./sqlite-logbook-repository";

export type MobileEditorStatus = "loading" | "ready" | "error";
export type MobileSaveState = "idle" | "dirty" | "saving" | "saved" | "error";
export type MobileEditorSource = "local" | "seed" | "fallback";
export type MobileSyncState = "idle" | "syncing" | "synced" | "error";

const getApiBaseUrl = () => {
  const url = process.env["EXPO_PUBLIC_API_BASE_URL"] ?? "http://localhost:3001";
  return url.replace(/\/$/, "");
};

type RepositoryWithSeed = SqliteLogbookRepository & {
  hasSeededSampleData: () => boolean;
  markSeededSampleData: () => void;
};

const buildDuplicateSheetMessage = (year: number, sheetNumber: number) => {
  return `Ya existe otra hoja con ano ${year} y numero ${sheetNumber}.`;
};

const getTodayIsoDate = (): ISODateString => {
  return new Date().toISOString().slice(0, 10) as ISODateString;
};

export const useMobileLogbookEditor = (
  getToken?: () => Promise<string | null>,
  getDeviceId?: () => Promise<string>
) => {
  const repositoryRef = useRef<RepositoryWithSeed | null>(null);
  const saveQueueRef = useRef<Promise<LogbookPageSummary[]>>(Promise.resolve([]));

  if (!repositoryRef.current) {
    repositoryRef.current = new SqliteLogbookRepository() as RepositoryWithSeed;
  }

  const [status, setStatus] = useState<MobileEditorStatus>("loading");
  const [saveState, setSaveState] = useState<MobileSaveState>("idle");
  const [source, setSource] = useState<MobileEditorSource>("fallback");
  const [pages, setPages] = useState<LogbookPageSummary[]>([]);
  const [page, setPage] = useState<LogbookPage | null>(null);
  const [activePageId, setActivePageId] = useState<string | null>(null);
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [editRevision, setEditRevision] = useState(0);
  const [syncState, setSyncState] = useState<MobileSyncState>("idle");
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const pagesRef = useRef(pages);
  const pageRef = useRef(page);
  const saveStateRef = useRef(saveState);
  const latestEditRevisionRef = useRef(editRevision);

  pagesRef.current = pages;
  pageRef.current = page;
  saveStateRef.current = saveState;
  latestEditRevisionRef.current = editRevision;

  const buildSummary = useCallback((currentPage: LogbookPage, updatedAt: string) => {
    return buildLogbookPageSummary(currentPage, updatedAt);
  }, []);

  const mergeSummary = useCallback(
    (currentPage: LogbookPage, updatedAt: string, currentPages: readonly LogbookPageSummary[]) => {
      return sortLogbookPageSummaries(
        currentPages.filter((summary) => summary.id !== currentPage.id).concat(buildSummary(currentPage, updatedAt))
      );
    },
    [buildSummary]
  );

  const findDuplicateSheetSummary = useCallback(
    (currentPage: LogbookPage, currentPages: readonly LogbookPageSummary[]) => {
      return currentPages.find(
        (summary) =>
          summary.id !== currentPage.id &&
          summary.year === currentPage.year &&
          summary.sheetNumber === currentPage.sheetNumber
      );
    },
    []
  );

  const persistPageSnapshot = useCallback(async (snapshotPage: LogbookPage) => {
    const queueSave = async () => {
      const repository = repositoryRef.current;

      if (!repository) {
        throw new Error("Repositorio local no disponible.");
      }

      await repository.savePage(snapshotPage);
      const nextPages = await repository.listPages();
      setPages(nextPages);
      setLastSavedAt(nextPages.find((summary) => summary.id === snapshotPage.id)?.updatedAt ?? createUtcTimestamp());
      setSource("local");
      return nextPages;
    };

    const nextSave = saveQueueRef.current.catch(() => pagesRef.current).then(queueSave);
    saveQueueRef.current = nextSave.catch(() => pagesRef.current);
    return nextSave;
  }, []);

  const ensureCurrentPagePersisted = useCallback(async () => {
    const currentPage = pageRef.current;

    if (!currentPage) {
      return pagesRef.current;
    }

    if (saveStateRef.current === "saving") {
      await saveQueueRef.current.catch(() => pagesRef.current);
    }

    if (saveStateRef.current !== "dirty") {
      return pagesRef.current;
    }

    let snapshotPage = currentPage;
    let snapshotRevision = latestEditRevisionRef.current;

    try {
      setSaveState("saving");
      let nextPages = await persistPageSnapshot(snapshotPage);

      while (latestEditRevisionRef.current > snapshotRevision) {
        const latestPage = pageRef.current;

        if (!latestPage) {
          break;
        }

        snapshotPage = latestPage;
        snapshotRevision = latestEditRevisionRef.current;
        setSaveState("saving");
        nextPages = await persistPageSnapshot(snapshotPage);
      }

      setSaveState("saved");
      return nextPages;
    } catch (error) {
      setSaveState("error");
      setErrorMessage(
        error instanceof Error ? error.message : "No se pudieron guardar los cambios localmente."
      );
      throw error;
    }
  }, [persistPageSnapshot]);

  const markDirty = useCallback(
    (nextPage: LogbookPage, nextSelectedEntryId: string | null, nextPages?: LogbookPageSummary[]) => {
      setPage(nextPage);
      setActivePageId(nextPage.id);
      setSelectedEntryId(nextSelectedEntryId);

      if (nextPages) {
        setPages(nextPages);
      }

      setSaveState("dirty");
      setEditRevision((current) => {
        const nextRevision = current + 1;
        latestEditRevisionRef.current = nextRevision;
        return nextRevision;
      });
      setErrorMessage(null);
    },
    []
  );

  useEffect(() => {
    let cancelled = false;

    const hydrateEditor = async () => {
      try {
        const repository = repositoryRef.current;

        if (!repository) {
          throw new Error("No se pudo iniciar el repositorio local del dispositivo.");
        }

        const summaries = await repository.listPages();

        if (cancelled) {
          return;
        }

        if (summaries.length > 0) {
          const firstSummary = summaries[0];

          if (!firstSummary) {
            throw new Error("No se encontro una hoja inicial en el almacenamiento local.");
          }

          const initialPage = await repository.getPage(firstSummary.id);

          if (!initialPage || cancelled) {
            return;
          }

          setPages(summaries);
          setPage(initialPage);
          setActivePageId(initialPage.id);
          setSelectedEntryId(initialPage.entries[0]?.id ?? null);
          setStatus("ready");
          setSaveState("saved");
          setSource("local");
          setLastSavedAt(firstSummary.updatedAt);
          return;
        }

        const seededAt = createUtcTimestamp();
        const seededPage = createSampleLogbookPageInstance(sampleLogbookPage, seededAt);
        await repository.savePage(seededPage);

        if (!repository.hasSeededSampleData()) {
          repository.markSeededSampleData();
        }

        if (cancelled) {
          return;
        }

        const seededSummaries = await repository.listPages();

        setPages(seededSummaries);
        setPage(seededPage);
        setActivePageId(seededPage.id);
        setSelectedEntryId(seededPage.entries[0]?.id ?? null);
        setStatus("ready");
        setSaveState("saved");
        setSource("seed");
        setLastSavedAt(seededAt);
      } catch (error) {
        if (cancelled) {
          return;
        }

        const fallbackPage = createSampleLogbookPageInstance(sampleLogbookPage, createUtcTimestamp());

        setPages([buildSummary(fallbackPage, createUtcTimestamp())]);
        setPage(fallbackPage);
        setActivePageId(fallbackPage.id);
        setSelectedEntryId(fallbackPage.entries[0]?.id ?? null);
        setStatus("error");
        setSaveState("error");
        setSource("fallback");
        setLastSavedAt(null);
        setErrorMessage(
          error instanceof Error ? error.message : "No se pudo abrir la bitacora local del dispositivo."
        );
      }
    };

    void hydrateEditor();

    return () => {
      cancelled = true;
    };
  }, [buildSummary]);

  useEffect(() => {
    if (!page || status !== "ready" || saveState !== "dirty") {
      return undefined;
    }

    const timeoutId = setTimeout(() => {
      void ensureCurrentPagePersisted().catch((error) => {
        setSaveState("error");
        setErrorMessage(
          error instanceof Error ? error.message : "No se pudieron guardar los cambios localmente."
        );
      });
    }, 400);

    return () => {
      clearTimeout(timeoutId);
    };
  }, [editRevision, ensureCurrentPagePersisted, page, saveState, status]);

  const selectedEntry = useMemo(() => {
    if (!page || !selectedEntryId) {
      return null;
    }

    return page.entries.find((entry) => entry.id === selectedEntryId) ?? null;
  }, [page, selectedEntryId]);

  const rollups = useMemo(() => {
    return page ? calculatePageRollups(page) : null;
  }, [page]);

  const selectEntry = useCallback((entryId: string) => {
    setSelectedEntryId(entryId);
  }, []);

  const addEntry = useCallback(() => {
    if (!page) {
      return;
    }

    const now = createUtcTimestamp();
    const latestEntry = page.entries.at(-1);
    const draft = createEntryDraft({
      pageId: page.id,
      now,
      lineNumber: page.entries.length + 1,
      defaults: {
        date: latestEntry?.date ?? getTodayIsoDate(),
        aircraftModel: latestEntry?.aircraftModel ?? "C172",
        aircraftRegistration: latestEntry?.aircraftRegistration ?? "",
        from: latestEntry?.to ?? "",
        to: latestEntry?.to ?? "",
        remarks: ""
      }
    });

    const nextPage = insertEntry(page, draft, { now });
    markDirty(nextPage, draft.id);
  }, [markDirty, page]);

  const applyEntryPatch = useCallback(
    (entryId: string, patch: FlightEntryPatch) => {
      if (!page) {
        return;
      }

      const nextPage = updateEntry(page, entryId, patch, {
        now: createUtcTimestamp()
      });

      markDirty(nextPage, entryId);
    },
    [markDirty, page]
  );

  const applyPageMetadataPatch = useCallback(
    (patch: Partial<LogbookPage>) => {
      if (!page) {
        return "No hay una hoja activa cargada.";
      }

      const nextPage = updatePageMetadata(page, patch);

      if (findDuplicateSheetSummary(nextPage, pages)) {
        return buildDuplicateSheetMessage(nextPage.year, nextPage.sheetNumber);
      }

      const optimisticUpdatedAt = createUtcTimestamp();
      const nextPages = mergeSummary(nextPage, optimisticUpdatedAt, pages);
      markDirty(nextPage, selectedEntryId, nextPages);
      return null;
    },
    [findDuplicateSheetSummary, markDirty, mergeSummary, page, pages, selectedEntryId]
  );

  const deleteSelectedEntry = useCallback(() => {
    if (!page || !selectedEntryId) {
      return;
    }

    const removedIndex = page.entries.findIndex((entry) => entry.id === selectedEntryId);
    const nextPage = removeEntry(page, selectedEntryId, {
      now: createUtcTimestamp()
    });
    const nextSelectedEntryId =
      nextPage.entries[removedIndex]?.id ?? nextPage.entries[removedIndex - 1]?.id ?? null;

    markDirty(nextPage, nextSelectedEntryId);
  }, [markDirty, page, selectedEntryId]);

  const openPage = useCallback(
    async (pageId: string) => {
      const repository = repositoryRef.current;

      if (!repository || pageId === activePageId) {
        return;
      }

      await ensureCurrentPagePersisted();
      const nextPage = await repository.getPage(pageId);

      if (!nextPage) {
        return;
      }

      setPage(cloneLogbookPage(nextPage));
      setActivePageId(nextPage.id);
      setSelectedEntryId(nextPage.entries[0]?.id ?? null);
      setSaveState("saved");
      setSource("local");
      setLastSavedAt(pages.find((summary) => summary.id === pageId)?.updatedAt ?? createUtcTimestamp());
      setErrorMessage(null);
    },
    [activePageId, ensureCurrentPagePersisted, pages]
  );

  const createPage = useCallback(async () => {
    if (!page) {
      return;
    }

    const currentPages = await ensureCurrentPagePersisted();
    const now = createUtcTimestamp();
    const nextSheetNumber = currentPages.reduce((maxSheetNumber, summary) => {
      if (summary.year !== page.year) {
        return maxSheetNumber;
      }

      return Math.max(maxSheetNumber, summary.sheetNumber);
    }, page.sheetNumber);

    const nextPageBase = createNextLogbookPage(page, now);
    const latestEntry = page.entries.at(-1);
    const draft = createEntryDraft({
      pageId: nextPageBase.id,
      now,
      lineNumber: 1,
      defaults: {
        date: latestEntry?.date ?? getTodayIsoDate(),
        aircraftModel: latestEntry?.aircraftModel ?? "C172",
        aircraftRegistration: latestEntry?.aircraftRegistration ?? "CCAA",
        from: latestEntry?.to ?? "SCAN",
        to: latestEntry?.to ?? "SCAN",
        remarks: "Nueva hoja local"
      }
    });
    const nextPage = insertEntry(
      {
        ...nextPageBase,
        sheetNumber: nextSheetNumber + 1
      },
      draft,
      { now }
    );
    const nextPages = mergeSummary(nextPage, now, currentPages);

    markDirty(nextPage, draft.id, nextPages);
    setSource("local");
  }, [ensureCurrentPagePersisted, markDirty, mergeSummary, page]);

  const seedFreshPage = useCallback(async () => {
    const repository = repositoryRef.current;

    if (!repository) {
      return;
    }

    const seededAt = createUtcTimestamp();
    const seededPage = createSampleLogbookPageInstance(sampleLogbookPage, seededAt);
    await repository.savePage(seededPage);
    repository.markSeededSampleData();
    const seededSummaries = await repository.listPages();

    setPages(seededSummaries);
    setPage(seededPage);
    setActivePageId(seededPage.id);
    setSelectedEntryId(seededPage.entries[0]?.id ?? null);
    setSaveState("saved");
    setSource("seed");
    setLastSavedAt(seededAt);
    setErrorMessage(null);
  }, []);

  const deleteActivePage = useCallback(async () => {
    const repository = repositoryRef.current;

    if (!repository || !page) {
      return;
    }

    await ensureCurrentPagePersisted();
    await repository.deletePage(page.id);
    const remainingSummaries = await repository.listPages();

    if (remainingSummaries.length === 0) {
      await seedFreshPage();
      return;
    }

    const currentIndex = pages.findIndex((summary) => summary.id === page.id);
    const nextSummary = remainingSummaries[currentIndex] ?? remainingSummaries[currentIndex - 1] ?? null;

    if (!nextSummary) {
      return;
    }

    const nextPage = await repository.getPage(nextSummary.id);

    if (!nextPage) {
      return;
    }

    setPages(remainingSummaries);
    setPage(nextPage);
    setActivePageId(nextPage.id);
    setSelectedEntryId(nextPage.entries[0]?.id ?? null);
    setSaveState("saved");
    setSource("local");
    setLastSavedAt(nextSummary.updatedAt);
    setErrorMessage(null);
  }, [ensureCurrentPagePersisted, page, pages, seedFreshPage]);

  const resetAllLocalData = useCallback(async () => {
    const repository = repositoryRef.current;

    if (!repository) {
      return;
    }

    await repository.clearPages();
    await seedFreshPage();
  }, [seedFreshPage]);

  const syncNow = useCallback(async () => {
    if (!getToken || !getDeviceId) {
      setSyncState("error");
      setErrorMessage("Sesión no disponible para sincronizar.");
      return;
    }

    const token = await getToken();
    if (!token) {
      setSyncState("error");
      setErrorMessage("No hay sesión activa. Inicia sesión para sincronizar.");
      return;
    }

    const repository = repositoryRef.current;
    if (!repository) {
      setSyncState("error");
      return;
    }

    setSyncState("syncing");
    setErrorMessage(null);

    try {
      await ensureCurrentPagePersisted();
      const allPages = await repository.listPages();
      const deviceId = await getDeviceId();
      const now = createUtcTimestamp();

      // Build upsert mutations for all pages (full-push strategy for v1 mobile)
      const fullPageObjects = await Promise.all(
        allPages.map((summary) => repository.getPage(summary.id))
      );

      const syncRequest: SyncRequest = {
        deviceId,
        pullCursor: null,
        mutations: fullPageObjects
          .filter((p): p is LogbookPage => p !== null)
          .map((p) => ({
            mutationId: createEntityId("mob-mut"),
            entityName: "logbookPage" as const,
            entityId: p.id,
            operation: "upsert" as const,
            occurredAt: p.entries[p.entries.length - 1]?.audit.updatedAt ?? now,
            baseServerRevision: null,
            payload: p
          }))
      };

      const res = await fetch(`${getApiBaseUrl()}/v1/sync`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(syncRequest)
      });

      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? `sync_failed_${res.status}`);
      }

      const syncResponse = (await res.json()) as SyncResponse;

      // Apply server changes: upsert incoming pages into local store
      if (syncResponse.changes.pages.length > 0) {
        await Promise.all(
          syncResponse.changes.pages.map((serverPage) => repository.savePage(serverPage))
        );
      }

      // Remove locally deleted pages
      if (syncResponse.changes.deletedEntityIds.length > 0) {
        await Promise.all(
          syncResponse.changes.deletedEntityIds.map((id) => repository.deletePage(id))
        );
      }

      const updatedPages = await repository.listPages();
      setPages(updatedPages);

      // Reload current page if it was updated by server
      const currentPageId = activePageId ?? updatedPages[0]?.id ?? null;
      if (currentPageId) {
        const refreshed = await repository.getPage(currentPageId);
        if (refreshed) {
          setPage(cloneLogbookPage(refreshed));
        }
      }

      setSyncState("synced");
      setLastSyncedAt(createUtcTimestamp());
    } catch (err) {
      setSyncState("error");
      setErrorMessage(
        err instanceof Error ? err.message : "Error desconocido al sincronizar."
      );
    }
  }, [activePageId, ensureCurrentPagePersisted, getDeviceId, getToken]);

  return {
    activePageId,
    page,
    pages,
    rollups,
    selectedEntry,
    status,
    saveState,
    source,
    lastSavedAt,
    errorMessage,
    syncState,
    lastSyncedAt,
    openPage,
    createPage,
    deleteActivePage,
    resetAllLocalData,
    selectEntry,
    addEntry,
    applyEntryPatch,
    applyPageMetadataPatch,
    deleteSelectedEntry,
    syncNow
  };
};
