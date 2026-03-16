"use client";

import {
  buildLogbookPageSummary,
  calculatePageRollups,
  createEntryDraft,
  createNextLogbookPage,
  createSampleLogbookPageInstance,
  createUtcTimestamp,
  insertEntry,
  pagesToCsv,
  pagesToJson,
  removeEntry,
  sampleLogbookPage,
  sortLogbookPageSummaries,
  updateEntry,
  updatePageMetadata,
  type FlightEntryPatch,
  type ISODateString,
  type LogbookPage,
  type LogbookPageSummary
} from "@aerobitacora/shared";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createLogbookViewModel } from "./logbook-view-model";
import {
  BrowserLogbookRepository,
  type BrowserLogbookPageConflict,
  type BrowserLogbookPageConflictResolution,
  type BrowserRepositorySyncOverview
} from "./repositories/browser-logbook-repository";

export type LogbookEditorStatus = "loading" | "ready" | "error";
export type LogbookSaveState = "idle" | "dirty" | "saving" | "saved" | "error";
export type LogbookPageSource = "local" | "seed";
export type LogbookSyncOverview = BrowserRepositorySyncOverview;
type ExtendedLogbookPageSummary = LogbookPageSummary & {
  syncState?: "local" | "synced" | "conflict" | "error";
  serverRevision?: string | null;
};

const buildDuplicateSheetMessage = (year: number, sheetNumber: number) => {
  return `Ya existe otra hoja con ano ${year} y numero ${sheetNumber}.`;
};

const getTodayIsoDate = (): ISODateString => {
  return new Date().toISOString().slice(0, 10) as ISODateString;
};

export const useLogbookPageEditor = () => {
  const repositoryRef = useRef<BrowserLogbookRepository | null>(null);
  const saveQueueRef = useRef<Promise<ExtendedLogbookPageSummary[]>>(Promise.resolve([]));
  const syncQueueRef = useRef<Promise<LogbookSyncOverview | null>>(Promise.resolve(null));

  if (!repositoryRef.current) {
    repositoryRef.current = new BrowserLogbookRepository();
  }

  const [status, setStatus] = useState<LogbookEditorStatus>("loading");
  const [saveState, setSaveState] = useState<LogbookSaveState>("idle");
  const [pages, setPages] = useState<ExtendedLogbookPageSummary[]>([]);
  const [page, setPage] = useState<LogbookPage | null>(null);
  const [activePageId, setActivePageId] = useState<string | null>(null);
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [pageSource, setPageSource] = useState<LogbookPageSource>("seed");
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [editRevision, setEditRevision] = useState(0);
  const [syncOverview, setSyncOverview] = useState<LogbookSyncOverview | null>(null);
  const [activePageConflict, setActivePageConflict] = useState<BrowserLogbookPageConflict | null>(null);
  const [isResolvingConflict, setIsResolvingConflict] = useState(false);

  const pagesRef = useRef(pages);
  const pageRef = useRef(page);
  const activePageIdRef = useRef(activePageId);
  const saveStateRef = useRef(saveState);
  const latestEditRevisionRef = useRef(editRevision);
  const activePageConflictRef = useRef(activePageConflict);

  pagesRef.current = pages;
  pageRef.current = page;
  activePageIdRef.current = activePageId;
  saveStateRef.current = saveState;
  latestEditRevisionRef.current = editRevision;
  activePageConflictRef.current = activePageConflict;

  const blockWhileConflicted = useCallback(() => {
    if (!activePageConflictRef.current) {
      return false;
    }

    setErrorMessage("Resuelve el conflicto activo antes de seguir editando esta hoja.");
    return true;
  }, []);

  const buildSummary = useCallback(
    (currentPage: LogbookPage, updatedAt: string, currentPages: readonly ExtendedLogbookPageSummary[]) => {
      const existingSummary = currentPages.find((summary) => summary.id === currentPage.id);

      return {
        ...buildLogbookPageSummary(currentPage, updatedAt),
        syncState: "local" as const,
        serverRevision: existingSummary?.serverRevision ?? null
      };
    },
    []
  );

  const mergeSummary = useCallback(
    (currentPage: LogbookPage, updatedAt: string, currentPages: readonly ExtendedLogbookPageSummary[]) => {
      return sortLogbookPageSummaries(
        currentPages
          .filter((summary) => summary.id !== currentPage.id)
          .concat(buildSummary(currentPage, updatedAt, currentPages))
      );
    },
    [buildSummary]
  );

  const refreshSyncOverview = useCallback(async () => {
    const repository = repositoryRef.current;

    if (!repository) {
      return null;
    }

    const nextSyncOverview = await repository.getSyncOverview();
    setSyncOverview(nextSyncOverview);
    return nextSyncOverview;
  }, []);

  const refreshActivePageConflict = useCallback(async (pageId = activePageIdRef.current) => {
    const repository = repositoryRef.current;

    if (!repository || pageId === null) {
      setActivePageConflict(null);
      return null;
    }

    const nextConflict = await repository.getPageConflict(pageId);

    if (activePageIdRef.current === pageId) {
      setActivePageConflict(nextConflict);
    }

    return nextConflict;
  }, []);

  const loadPageIntoEditor = useCallback(
    async (
      pageId: string | null,
      currentPages: readonly ExtendedLogbookPageSummary[],
      preferredSelectedEntryId?: string | null
    ) => {
      const repository = repositoryRef.current;

      if (!repository || pageId === null) {
        setPage(null);
        setActivePageId(null);
        setSelectedEntryId(null);
        setLastSavedAt(null);
        setActivePageConflict(null);
        return null;
      }

      const nextPage = await repository.getPage(pageId);

      if (!nextPage) {
        setPage(null);
        setActivePageId(null);
        setSelectedEntryId(null);
        setLastSavedAt(null);
        setActivePageConflict(null);
        return null;
      }

      setPage(nextPage);
      setActivePageId(nextPage.id);
      setSelectedEntryId(() => {
        if (
          preferredSelectedEntryId &&
          nextPage.entries.some((entry) => entry.id === preferredSelectedEntryId)
        ) {
          return preferredSelectedEntryId;
        }

        return nextPage.entries[0]?.id ?? null;
      });
      setLastSavedAt(
        currentPages.find((summary) => summary.id === nextPage.id)?.updatedAt ?? createUtcTimestamp()
      );

      return nextPage;
    },
    []
  );

  const syncRepository = useCallback(async () => {
    const runSync = async () => {
      const repository = repositoryRef.current;

      if (!repository) {
        return null;
      }

      const syncStartedAtRevision = latestEditRevisionRef.current;
      const syncStartedForPageId = activePageIdRef.current;
      const syncingOverview = await repository.getSyncOverview();
      setSyncOverview({
        ...syncingOverview,
        status: "syncing",
        lastSyncError: null
      });

      const nextSyncOverview = await repository.syncWithServer();
      setSyncOverview(nextSyncOverview);

      const refreshedPages = await repository.listPages();
      setPages(refreshedPages);

      const canRefreshActivePage =
        syncStartedForPageId !== null &&
        activePageIdRef.current === syncStartedForPageId &&
        latestEditRevisionRef.current === syncStartedAtRevision &&
        saveStateRef.current !== "dirty" &&
        saveStateRef.current !== "saving";

      if (canRefreshActivePage) {
        const refreshedPage = await repository.getPage(syncStartedForPageId);

        if (refreshedPage) {
          const refreshedSummary = refreshedPages.find((summary) => summary.id === syncStartedForPageId);
          setPage(refreshedPage);
          setSelectedEntryId((currentSelectedEntryId) => {
            if (
              currentSelectedEntryId &&
              refreshedPage.entries.some((entry) => entry.id === currentSelectedEntryId)
            ) {
              return currentSelectedEntryId;
            }

            return refreshedPage.entries[0]?.id ?? null;
          });

          if (refreshedSummary) {
            setLastSavedAt(refreshedSummary.updatedAt);
          }
        }
      }

      await refreshActivePageConflict(activePageIdRef.current);

      return nextSyncOverview;
    };

    const nextSync = syncQueueRef.current.catch(() => null).then(runSync);
    syncQueueRef.current = nextSync.catch(() => null);
    return nextSync;
  }, [refreshActivePageConflict]);

  const findDuplicateSheetSummary = useCallback(
    (currentPage: LogbookPage, currentPages: readonly ExtendedLogbookPageSummary[]) => {
      return currentPages.find(
        (summary) =>
          summary.id !== currentPage.id &&
          summary.year === currentPage.year &&
          summary.sheetNumber === currentPage.sheetNumber
      );
    },
    []
  );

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

  const persistPageSnapshot = useCallback(async (snapshotPage: LogbookPage) => {
    const queueSave = async () => {
      const repository = repositoryRef.current;

      if (!repository) {
        throw new Error("Repositorio local no disponible.");
      }

      await repository.savePage(snapshotPage);
      const nextPages = await repository.listPages();

      setPages(nextPages);

      const activeSummary = nextPages.find((summary) => summary.id === snapshotPage.id);

      if (activePageIdRef.current === snapshotPage.id) {
        setLastSavedAt(activeSummary?.updatedAt ?? createUtcTimestamp());
      }

      setPageSource("local");
      await refreshSyncOverview();
      return nextPages;
    };

    const nextSave = saveQueueRef.current.catch(() => pagesRef.current).then(queueSave);
    saveQueueRef.current = nextSave.catch(() => pagesRef.current);
    return nextSave;
  }, [refreshSyncOverview]);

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
      void syncRepository();
      return nextPages;
    } catch (error) {
      setSaveState("error");
      setErrorMessage(
        error instanceof Error ? error.message : "No se pudieron guardar los cambios localmente."
      );
      throw error;
    }
  }, [persistPageSnapshot, syncRepository]);

  useEffect(() => {
    let cancelled = false;

    const hydratePage = async () => {
      try {
        const repository = repositoryRef.current;

        if (!repository) {
          throw new Error("No se pudo iniciar el repositorio local del navegador.");
        }

        const summaries = await repository.listPages();
        const repositorySyncOverview = await repository.getSyncOverview();

        if (cancelled) {
          return;
        }

        setSyncOverview(repositorySyncOverview);

        if (summaries.length === 0) {
          const seededAt = createUtcTimestamp();
          const seededPage = createSampleLogbookPageInstance(sampleLogbookPage, seededAt);
          await repository.savePage(seededPage);

          if (cancelled) {
            return;
          }

          const seededSummaries = await repository.listPages();
          const seededSyncOverview = await repository.getSyncOverview();

          setPages(seededSummaries);
          setPage(seededPage);
          setActivePageId(seededPage.id);
          setSelectedEntryId(seededPage.entries[0]?.id ?? null);
          setStatus("ready");
          setSaveState("saved");
          setPageSource("seed");
          setLastSavedAt(seededAt);
          setSyncOverview(seededSyncOverview);
          return;
        }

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
        setPageSource("local");
        setLastSavedAt(firstSummary.updatedAt);

        if (
          repositorySyncOverview.pendingMutationCount > 0 ||
          repositorySyncOverview.status === "error" ||
          repositorySyncOverview.pullCursor !== null
        ) {
          void syncRepository();
        }
      } catch (error) {
        if (cancelled) {
          return;
        }

        setStatus("error");
        setSaveState("error");
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "No se pudo abrir la bitacora local en el navegador."
        );
      }
    };

    void hydratePage();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional mount-once effect; syncRepository is stable
  }, []);

  useEffect(() => {
    if (!page || status !== "ready" || saveState !== "dirty") {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => {
      void ensureCurrentPagePersisted().catch((error) => {
        setSaveState("error");
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "No se pudieron guardar los cambios localmente."
        );
      });
    }, 500);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [ensureCurrentPagePersisted, page, saveState, status, editRevision]);

  useEffect(() => {
    const persistOnExit = () => {
      if (saveStateRef.current !== "dirty") {
        return;
      }

      void ensureCurrentPagePersisted().catch(() => {
        return undefined;
      });
    };

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (saveStateRef.current !== "dirty") {
        return;
      }

      persistOnExit();
      event.preventDefault();
      event.returnValue = "";
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        persistOnExit();
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    window.addEventListener("pagehide", persistOnExit);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      window.removeEventListener("pagehide", persistOnExit);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [ensureCurrentPagePersisted]);

  useEffect(() => {
    const handleOnline = () => {
      void syncRepository();
    };

    window.addEventListener("online", handleOnline);

    return () => {
      window.removeEventListener("online", handleOnline);
    };
  }, [syncRepository]);

  useEffect(() => {
    void refreshActivePageConflict(activePageId);
  }, [activePageId, refreshActivePageConflict]);

  const selectedEntry = useMemo(() => {
    if (!page || !selectedEntryId) {
      return null;
    }

    return page.entries.find((entry) => entry.id === selectedEntryId) ?? null;
  }, [page, selectedEntryId]);

  const rollups = useMemo(() => {
    return page ? calculatePageRollups(page) : null;
  }, [page]);

  const viewModel = useMemo(() => {
    return page && rollups ? createLogbookViewModel(page, rollups) : null;
  }, [page, rollups]);

  const selectEntry = useCallback((entryId: string) => {
    setSelectedEntryId(entryId);
  }, []);

  const addEntry = useCallback(() => {
    if (!page || blockWhileConflicted()) {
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
  }, [blockWhileConflicted, markDirty, page]);

  const applyEntryPatch = useCallback(
    (entryId: string, patch: FlightEntryPatch) => {
      if (!page || blockWhileConflicted()) {
        return;
      }

      const nextPage = updateEntry(page, entryId, patch, {
        now: createUtcTimestamp()
      });

      markDirty(nextPage, entryId);
    },
    [blockWhileConflicted, markDirty, page]
  );

  const applyPageMetadataPatch = useCallback(
    (patch: Partial<LogbookPage>) => {
      if (!page) {
        return null;
      }

      if (blockWhileConflicted()) {
        return "Resuelve el conflicto activo antes de modificar la metadata de esta hoja.";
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
    [blockWhileConflicted, findDuplicateSheetSummary, markDirty, mergeSummary, page, pages, selectedEntryId]
  );

  const deleteSelectedEntry = useCallback(() => {
    if (!page || !selectedEntryId || blockWhileConflicted()) {
      return;
    }

    const removedIndex = page.entries.findIndex((entry) => entry.id === selectedEntryId);
    const nextPage = removeEntry(page, selectedEntryId, {
      now: createUtcTimestamp()
    });

    const nextSelectedEntryId =
      nextPage.entries[removedIndex]?.id ?? nextPage.entries[removedIndex - 1]?.id ?? null;

    markDirty(nextPage, nextSelectedEntryId);
  }, [blockWhileConflicted, markDirty, page, selectedEntryId]);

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

      setPage(nextPage);
      setActivePageId(nextPage.id);
      setSelectedEntryId(nextPage.entries[0]?.id ?? null);
      setSaveState("saved");
      setPageSource("local");
      setLastSavedAt(
        pages.find((summary) => summary.id === pageId)?.updatedAt ?? createUtcTimestamp()
      );
      setErrorMessage(null);
    },
    [activePageId, ensureCurrentPagePersisted, pages]
  );

  const createPage = useCallback(async () => {
    if (!page || blockWhileConflicted()) {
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
    setPageSource("local");
  }, [blockWhileConflicted, ensureCurrentPagePersisted, markDirty, mergeSummary, page]);

  const deleteActivePage = useCallback(async () => {
    const repository = repositoryRef.current;

    if (!repository || !page || blockWhileConflicted()) {
      return;
    }

    await repository.deletePage(page.id);
    const remainingSummaries = await repository.listPages();
    await refreshSyncOverview();

    if (remainingSummaries.length === 0) {
      const seededAt = createUtcTimestamp();
      const seededPage = createSampleLogbookPageInstance(sampleLogbookPage, seededAt);
      await repository.savePage(seededPage);
      const seededSummaries = await repository.listPages();
      await refreshSyncOverview();
      setPages(seededSummaries);
      setPage(seededPage);
      setActivePageId(seededPage.id);
      setSelectedEntryId(seededPage.entries[0]?.id ?? null);
      setSaveState("saved");
      setPageSource("seed");
      setLastSavedAt(seededAt);
      void syncRepository();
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
    setPageSource("local");
    setLastSavedAt(nextSummary.updatedAt);
    setErrorMessage(null);
    void syncRepository();
  }, [blockWhileConflicted, page, pages, refreshSyncOverview, syncRepository]);

  const resetAllLocalData = useCallback(async () => {
    const repository = repositoryRef.current;

    if (!repository) {
      return;
    }

    await repository.clearPages();
    const seededAt = createUtcTimestamp();
    const seededPage = createSampleLogbookPageInstance(sampleLogbookPage, seededAt);
    await repository.savePage(seededPage);
    const seededSummaries = await repository.listPages();
    await refreshSyncOverview();
    setPages(seededSummaries);
    setPage(seededPage);
    setActivePageId(seededPage.id);
    setSelectedEntryId(seededPage.entries[0]?.id ?? null);
    setSaveState("saved");
    setPageSource("seed");
    setLastSavedAt(seededAt);
    setErrorMessage(null);
    void syncRepository();
  }, [refreshSyncOverview, syncRepository]);

  const syncNow = useCallback(async () => {
    return syncRepository();
  }, [syncRepository]);

  const exportLocalData = useCallback(async (format: "csv" | "json"): Promise<string> => {
    const repository = repositoryRef.current;
    if (!repository) return "";

    const summaries = await repository.listPages();
    const fullPages = await Promise.all(summaries.map((s) => repository.getPage(s.id)));
    const pages = fullPages.filter((p): p is LogbookPage => p !== null);

    return format === "csv" ? pagesToCsv(pages) : pagesToJson(pages);
  }, []);

  const resolveActivePageConflict = useCallback(
    async (resolution: BrowserLogbookPageConflictResolution) => {
      const repository = repositoryRef.current;
      const currentActivePageId = activePageIdRef.current;

      if (!repository || currentActivePageId === null) {
        return;
      }

      const shouldResync =
        resolution === "keep_local_and_resync" || resolution === "delete_locally_again";

      setIsResolvingConflict(true);
      setErrorMessage(null);

      try {
        const currentPageIndex = pagesRef.current.findIndex((summary) => summary.id === currentActivePageId);

        await repository.resolvePageConflict(currentActivePageId, resolution);

        let nextPages = await repository.listPages();
        let nextPageSource: LogbookPageSource = "local";
        let nextShouldResync = shouldResync;

        if (nextPages.length === 0) {
          const seededAt = createUtcTimestamp();
          const seededPage = createSampleLogbookPageInstance(sampleLogbookPage, seededAt);

          await repository.savePage(seededPage);

          nextPages = await repository.listPages();
          nextPageSource = "seed";
          nextShouldResync = true;
        }

        setPages(nextPages);
        setSaveState("saved");
        setPageSource(nextPageSource);

        const resolvedPageStillExists = nextPages.some((summary) => summary.id === currentActivePageId);
        const fallbackSummary =
          nextPages[currentPageIndex] ?? nextPages[currentPageIndex - 1] ?? nextPages[0] ?? null;
        const nextActivePageId = resolvedPageStillExists
          ? currentActivePageId
          : fallbackSummary?.id ?? null;

        await loadPageIntoEditor(nextActivePageId, nextPages, selectedEntryId);

        if (nextShouldResync) {
          await syncRepository();
        } else {
          await refreshSyncOverview();
          await refreshActivePageConflict(nextActivePageId);
        }
      } catch (error) {
        setErrorMessage(
          error instanceof Error ? error.message : "No se pudo resolver el conflicto de la hoja activa."
        );
      } finally {
        setIsResolvingConflict(false);
      }
    },
    [loadPageIntoEditor, refreshActivePageConflict, refreshSyncOverview, selectedEntryId, syncRepository]
  );

  return {
    activePageId,
    activePageConflict,
    pages,
    status,
    saveState,
    pageSource,
    page,
    viewModel,
    selectedEntry,
    lastSavedAt,
    errorMessage,
    isResolvingConflict,
    syncOverview,
    syncNow,
    exportLocalData,
    resolveActivePageConflict,
    openPage,
    createPage,
    deleteActivePage,
    resetAllLocalData,
    selectEntry,
    addEntry,
    applyEntryPatch,
    applyPageMetadataPatch,
    deleteSelectedEntry
  };
};
