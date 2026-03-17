"use client";

import {
  buildLogbookPageSummary,
  calculatePageRollups,
  createEmptyTotals,
  createEntryDraft,
  createEntityId,
  createLogbook,
  createNextLogbookPage,
  createUtcTimestamp,
  insertEntry,
  removeEntry,
  sortLogbookPageSummaries,
  updateEntry,
  updatePageMetadata,
  type FlightEntryPatch,
  type ISODateString,
  type LogbookPage,
  type LogbookPageSummary
} from "@aerobitacora/shared";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { createLogbookViewModel } from "./logbook-view-model";
import {
  BrowserLogbookRepository,
  type BrowserLogbookPageConflictResolution
} from "./repositories/browser-logbook-repository";
import { useLogbookDataStore, type ExtendedLogbookPageSummary, type LogbookPageSource } from "../stores/logbook-data-store";
import { useSaveStore } from "../stores/save-store";
import { useSyncStore, type LogbookSyncOverview } from "../stores/sync-store";

export type { LogbookEditorStatus, LogbookPageSource, ExtendedLogbookPageSummary } from "../stores/logbook-data-store";
export type { LogbookSaveState } from "../stores/save-store";
export type { LogbookSyncOverview } from "../stores/sync-store";

const buildDuplicateSheetMessage = (year: number, sheetNumber: number) => {
  return `Ya existe otra hoja con ano ${year} y numero ${sheetNumber}.`;
};

const getTodayIsoDate = (): ISODateString => {
  return new Date().toISOString().slice(0, 10) as ISODateString;
};

export const useLogbookPageEditor = (pilotId: string | null) => {
  const repositoryRef = useRef<BrowserLogbookRepository | null>(null);
  const activePilotIdRef = useRef<string | null>(null);
  const saveQueueRef = useRef<Promise<ExtendedLogbookPageSummary[]>>(Promise.resolve([]));
  const syncQueueRef = useRef<Promise<LogbookSyncOverview | null>>(
    Promise.resolve(null)
  );

  if (pilotId && pilotId !== activePilotIdRef.current) {
    repositoryRef.current = new BrowserLogbookRepository(pilotId);
    activePilotIdRef.current = pilotId;
  }

  // ── Zustand store reads ──────────────────────────────────────────────────
  const status = useLogbookDataStore((s) => s.status);
  const pages = useLogbookDataStore((s) => s.pages);
  const page = useLogbookDataStore((s) => s.page);
  const activePageId = useLogbookDataStore((s) => s.activePageId);
  const selectedEntryId = useLogbookDataStore((s) => s.selectedEntryId);
  const pageSource = useLogbookDataStore((s) => s.pageSource);
  const lastSavedAt = useLogbookDataStore((s) => s.lastSavedAt);

  const logbooks = useLogbookDataStore((s) => s.logbooks);
  const activeLogbookId = useLogbookDataStore((s) => s.activeLogbookId);

  const saveState = useSaveStore((s) => s.saveState);
  const editRevision = useSaveStore((s) => s.editRevision);
  const errorMessage = useSaveStore((s) => s.errorMessage);

  const syncOverview = useSyncStore((s) => s.syncOverview);
  const activePageConflict = useSyncStore((s) => s.activePageConflict);
  const isResolvingConflict = useSyncStore((s) => s.isResolvingConflict);

  // ── Store action shortcuts ───────────────────────────────────────────────
  const { setStatus, setPages, setPage, setActivePageId, setSelectedEntryId,
    setPageSource, setLastSavedAt, resetPageView,
    setLogbooks, setActiveLogbookId } = useLogbookDataStore.getState();
  const { setSaveState, setErrorMessage, markDirty: _markDirtyAction } = useSaveStore.getState();
  const { setSyncOverview, setActivePageConflict, setIsResolvingConflict } = useSyncStore.getState();

  // ── Helpers that use getState() to avoid stale closures in async code ───
  const getDataState = () => useLogbookDataStore.getState();
  const getSaveState = () => useSaveStore.getState();

  // ── Internal helpers ─────────────────────────────────────────────────────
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

  const blockWhileConflicted = useCallback(() => {
    if (!useSyncStore.getState().activePageConflict) {
      return false;
    }

    setErrorMessage("Resuelve el conflicto activo antes de seguir editando esta hoja.");
    return true;
  }, [setErrorMessage]);

  const refreshSyncOverview = useCallback(async () => {
    const repository = repositoryRef.current;
    if (!repository) return null;

    const nextSyncOverview = await repository.getSyncOverview();
    setSyncOverview(nextSyncOverview);
    return nextSyncOverview;
  }, [setSyncOverview]);

  const refreshActivePageConflict = useCallback(async (pageId = getDataState().activePageId) => {
    const repository = repositoryRef.current;

    if (!repository || pageId === null) {
      setActivePageConflict(null);
      return null;
    }

    const nextConflict = await repository.getPageConflict(pageId);

    if (getDataState().activePageId === pageId) {
      setActivePageConflict(nextConflict);
    }

    return nextConflict;
  }, [setActivePageConflict]);

  const loadPageIntoEditor = useCallback(
    async (
      pageId: string | null,
      currentPages: readonly ExtendedLogbookPageSummary[],
      preferredSelectedEntryId?: string | null
    ) => {
      const repository = repositoryRef.current;

      if (!repository || pageId === null) {
        resetPageView();
        setActivePageConflict(null);
        return null;
      }

      const nextPage = await repository.getPage(pageId);

      if (!nextPage) {
        resetPageView();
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
    [resetPageView, setActivePageConflict, setPage, setActivePageId, setSelectedEntryId, setLastSavedAt]
  );

  const syncRepository = useCallback(async () => {
    const runSync = async () => {
      const repository = repositoryRef.current;
      if (!repository) return null;

      const syncStartedAtRevision = getSaveState().editRevision;
      const syncStartedForPageId = getDataState().activePageId;
      const syncingOverview = await repository.getSyncOverview();
      setSyncOverview({ ...syncingOverview, status: "syncing", lastSyncError: null });

      const nextSyncOverview = await repository.syncWithServer();
      setSyncOverview(nextSyncOverview);

      const refreshedPages = await repository.listPages();
      setPages(refreshedPages);

      const { saveState: currentSaveState } = getSaveState();
      const canRefreshActivePage =
        syncStartedForPageId !== null &&
        getDataState().activePageId === syncStartedForPageId &&
        getSaveState().editRevision === syncStartedAtRevision &&
        currentSaveState !== "dirty" &&
        currentSaveState !== "saving";

      if (canRefreshActivePage) {
        const refreshedPage = await repository.getPage(syncStartedForPageId);

        if (refreshedPage) {
          const refreshedSummary = refreshedPages.find((s) => s.id === syncStartedForPageId);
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

      await refreshActivePageConflict(getDataState().activePageId);
      return nextSyncOverview;
    };

    const nextSync = syncQueueRef.current.catch(() => null).then(runSync);
    syncQueueRef.current = nextSync.catch(() => null);
    return nextSync;
  }, [refreshActivePageConflict, setSyncOverview, setPages, setPage, setSelectedEntryId, setLastSavedAt]);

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
        setPages(nextPages as ExtendedLogbookPageSummary[]);
      }

      _markDirtyAction();
    },
    [setPage, setActivePageId, setSelectedEntryId, setPages, _markDirtyAction]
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

      if (getDataState().activePageId === snapshotPage.id) {
        setLastSavedAt(activeSummary?.updatedAt ?? createUtcTimestamp());
      }

      setPageSource("local");
      await refreshSyncOverview();
      return nextPages;
    };

    const currentPages = getDataState().pages;
    const nextSave = saveQueueRef.current.catch(() => currentPages).then(queueSave);
    saveQueueRef.current = nextSave.catch(() => currentPages);
    return nextSave;
  }, [refreshSyncOverview, setPages, setLastSavedAt, setPageSource]);

  const ensureCurrentPagePersisted = useCallback(async () => {
    const { page: currentPage, pages: currentPages } = getDataState();
    const { saveState: currentSaveState, editRevision: currentRevision } = getSaveState();

    if (!currentPage) return currentPages;

    if (currentSaveState === "saving") {
      await saveQueueRef.current.catch(() => currentPages);
    }

    if (getSaveState().saveState !== "dirty") return getDataState().pages;

    let snapshotPage = currentPage;
    let snapshotRevision = currentRevision;

    try {
      setSaveState("saving");
      let nextPages = await persistPageSnapshot(snapshotPage);

      while (getSaveState().editRevision > snapshotRevision) {
        const latestPage = getDataState().page;
        if (!latestPage) break;

        snapshotPage = latestPage;
        snapshotRevision = getSaveState().editRevision;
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
  }, [persistPageSnapshot, syncRepository, setSaveState, setErrorMessage]);

  // ── Effects ──────────────────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;

    const hydratePage = async () => {
      try {
        const repository = repositoryRef.current;
        if (!repository) throw new Error("No se pudo iniciar el repositorio local del navegador.");

        const summaries = await repository.listPages();
        const repositorySyncOverview = await repository.getSyncOverview();
        const storedLogbooks = await repository.listLogbooks();
        const storedActiveLogbookId = await repository.getActiveLogbookId();

        if (cancelled) return;

        setSyncOverview(repositorySyncOverview);
        setLogbooks(storedLogbooks);
        setActiveLogbookId(storedActiveLogbookId);

        if (summaries.length === 0) {
          setPages([]);
          setPage(null);
          setActivePageId(null);
          setSelectedEntryId(null);
          setStatus("ready");
          setSaveState("saved");
          setPageSource("local");
          setLastSavedAt(null);
          return;
        }

        const firstSummary = summaries[0];
        if (!firstSummary) throw new Error("No se encontro una hoja inicial en el almacenamiento local.");

        const initialPage = await repository.getPage(firstSummary.id);
        if (!initialPage || cancelled) return;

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
        if (cancelled) return;

        setStatus("error");
        setSaveState("error");
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "No se pudo abrir la bitacora local en el navegador."
        );
      }
    };

    if (!repositoryRef.current) return;

    void hydratePage();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pilotId drives repository creation; syncRepository is stable
  }, [pilotId]);

  useEffect(() => {
    if (!page || status !== "ready" || saveState !== "dirty") return undefined;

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
  }, [ensureCurrentPagePersisted, page, saveState, status, editRevision, setSaveState, setErrorMessage]);

  useEffect(() => {
    const persistOnExit = () => {
      if (getSaveState().saveState !== "dirty") return;
      void ensureCurrentPagePersisted().catch(() => undefined);
    };

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (getSaveState().saveState !== "dirty") return;
      persistOnExit();
      event.preventDefault();
      event.returnValue = "";
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") persistOnExit();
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
    const handleOnline = () => { void syncRepository(); };
    window.addEventListener("online", handleOnline);
    return () => { window.removeEventListener("online", handleOnline); };
  }, [syncRepository]);

  useEffect(() => {
    void refreshActivePageConflict(activePageId);
  }, [activePageId, refreshActivePageConflict]);

  // ── Derived state ────────────────────────────────────────────────────────
  const selectedEntry = useMemo(() => {
    if (!page || !selectedEntryId) return null;
    return page.entries.find((entry) => entry.id === selectedEntryId) ?? null;
  }, [page, selectedEntryId]);

  const rollups = useMemo(() => (page ? calculatePageRollups(page) : null), [page]);

  const viewModel = useMemo(
    () => (page && rollups ? createLogbookViewModel(page, rollups) : null),
    [page, rollups]
  );

  // ── Public callbacks ─────────────────────────────────────────────────────
  const selectEntry = useCallback((entryId: string) => {
    setSelectedEntryId(entryId);
  }, [setSelectedEntryId]);

  const addEntry = useCallback(() => {
    const currentPage = getDataState().page;
    if (!currentPage || blockWhileConflicted()) return;

    const now = createUtcTimestamp();
    const latestEntry = currentPage.entries.at(-1);
    const draft = createEntryDraft({
      pageId: currentPage.id,
      now,
      lineNumber: currentPage.entries.length + 1,
      defaults: {
        date: latestEntry?.date ?? getTodayIsoDate(),
        aircraftModel: latestEntry?.aircraftModel ?? "C172",
        aircraftRegistration: latestEntry?.aircraftRegistration ?? "",
        from: latestEntry?.to ?? "",
        to: latestEntry?.to ?? "",
        remarks: ""
      }
    });

    const nextPage = insertEntry(currentPage, draft, { now });
    markDirty(nextPage, draft.id);
  }, [blockWhileConflicted, markDirty]);

  const applyEntryPatch = useCallback(
    (entryId: string, patch: FlightEntryPatch) => {
      const currentPage = getDataState().page;
      if (!currentPage || blockWhileConflicted()) return;

      const nextPage = updateEntry(currentPage, entryId, patch, { now: createUtcTimestamp() });
      markDirty(nextPage, entryId);
    },
    [blockWhileConflicted, markDirty]
  );

  const applyPageMetadataPatch = useCallback(
    (patch: Partial<LogbookPage>) => {
      const { page: currentPage, pages: currentPages, selectedEntryId: currentEntryId } = getDataState();
      if (!currentPage) return null;

      if (blockWhileConflicted()) {
        return "Resuelve el conflicto activo antes de modificar la metadata de esta hoja.";
      }

      const nextPage = updatePageMetadata(currentPage, patch);

      if (findDuplicateSheetSummary(nextPage, currentPages)) {
        return buildDuplicateSheetMessage(nextPage.year, nextPage.sheetNumber);
      }

      const optimisticUpdatedAt = createUtcTimestamp();
      const nextPages = mergeSummary(nextPage, optimisticUpdatedAt, currentPages);
      markDirty(nextPage, currentEntryId, nextPages);

      return null;
    },
    [blockWhileConflicted, findDuplicateSheetSummary, markDirty, mergeSummary]
  );

  const deleteSelectedEntry = useCallback(() => {
    const { page: currentPage, selectedEntryId: currentEntryId } = getDataState();
    if (!currentPage || !currentEntryId || blockWhileConflicted()) return;

    const removedIndex = currentPage.entries.findIndex((entry) => entry.id === currentEntryId);
    const nextPage = removeEntry(currentPage, currentEntryId, { now: createUtcTimestamp() });
    const nextSelectedEntryId =
      nextPage.entries[removedIndex]?.id ?? nextPage.entries[removedIndex - 1]?.id ?? null;

    markDirty(nextPage, nextSelectedEntryId);
  }, [blockWhileConflicted, markDirty]);

  const openPage = useCallback(
    async (pageId: string) => {
      const repository = repositoryRef.current;
      if (!repository || pageId === getDataState().activePageId) return;

      await ensureCurrentPagePersisted();

      const nextPage = await repository.getPage(pageId);
      if (!nextPage) return;

      setPage(nextPage);
      setActivePageId(nextPage.id);
      setSelectedEntryId(nextPage.entries[0]?.id ?? null);
      setSaveState("saved");
      setPageSource("local");
      setLastSavedAt(
        getDataState().pages.find((summary) => summary.id === pageId)?.updatedAt ?? createUtcTimestamp()
      );
      setErrorMessage(null);
    },
    [ensureCurrentPagePersisted, setPage, setActivePageId, setSelectedEntryId, setSaveState,
      setPageSource, setLastSavedAt, setErrorMessage]
  );

  const createPage = useCallback(async () => {
    const currentPage = getDataState().page;
    if (blockWhileConflicted()) return;

    if (!currentPage) {
      const repository = repositoryRef.current;
      if (!repository) return;

      const now = createUtcTimestamp();
      const pageId = createEntityId("page");
      const firstPage: LogbookPage = {
        id: pageId,
        logbookId: null,
        year: new Date().getFullYear(),
        sheetNumber: 1,
        bookNumber: null,
        referenceImagePath: null,
        previousTotals: createEmptyTotals(),
        entries: []
      };
      const draft = createEntryDraft({
        pageId,
        now,
        lineNumber: 1,
        defaults: {
          date: getTodayIsoDate(),
          aircraftModel: "C172",
          aircraftRegistration: "XXXX",
          from: "XXXX",
          to: "XXXX",
          remarks: "Nueva entrada"
        }
      });
      const nextPage = insertEntry(firstPage, draft, { now });
      await repository.savePage(nextPage);
      const nextPages = await repository.listPages();
      setPages(nextPages as ExtendedLogbookPageSummary[]);
      setPage(nextPage);
      setActivePageId(nextPage.id);
      setSelectedEntryId(draft.id);
      setSaveState("saved");
      setPageSource("local");
      setLastSavedAt(now);
      await refreshSyncOverview();
      void syncRepository();
      return;
    }

    const currentPages = await ensureCurrentPagePersisted();
    const now = createUtcTimestamp();
    const nextSheetNumber = currentPages.reduce((maxSheetNumber, summary) => {
      if (summary.year !== currentPage.year) return maxSheetNumber;
      return Math.max(maxSheetNumber, summary.sheetNumber);
    }, currentPage.sheetNumber);

    const nextPageBase = createNextLogbookPage(currentPage, now);
    const latestEntry = currentPage.entries.at(-1);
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
    const nextPage = insertEntry({ ...nextPageBase, sheetNumber: nextSheetNumber + 1 }, draft, { now });
    const nextPages = mergeSummary(nextPage, now, currentPages);

    markDirty(nextPage, draft.id, nextPages);
    setPageSource("local");
  // eslint-disable-next-line react-hooks/exhaustive-deps -- stable store setters
  }, [blockWhileConflicted, ensureCurrentPagePersisted, markDirty, mergeSummary, setPageSource, refreshSyncOverview, syncRepository]);

  const deleteActivePage = useCallback(async () => {
    const repository = repositoryRef.current;
    const { page: currentPage, pages: currentPages } = getDataState();
    if (!repository || !currentPage || blockWhileConflicted()) return;

    await repository.deletePage(currentPage.id);
    const remainingSummaries = await repository.listPages();
    await refreshSyncOverview();

    if (remainingSummaries.length === 0) {
      setPages([]);
      setPage(null);
      setActivePageId(null);
      setSelectedEntryId(null);
      setSaveState("saved");
      setPageSource("local");
      setLastSavedAt(null);
      setErrorMessage(null);
      return;
    }

    const currentIndex = currentPages.findIndex((summary) => summary.id === currentPage.id);
    const nextSummary = remainingSummaries[currentIndex] ?? remainingSummaries[currentIndex - 1] ?? null;
    if (!nextSummary) return;

    const nextPage = await repository.getPage(nextSummary.id);
    if (!nextPage) return;

    setPages(remainingSummaries);
    setPage(nextPage);
    setActivePageId(nextPage.id);
    setSelectedEntryId(nextPage.entries[0]?.id ?? null);
    setSaveState("saved");
    setPageSource("local");
    setLastSavedAt(nextSummary.updatedAt);
    setErrorMessage(null);
    void syncRepository();
  }, [blockWhileConflicted, refreshSyncOverview, syncRepository,
    setPages, setPage, setActivePageId, setSelectedEntryId, setSaveState, setPageSource, setLastSavedAt, setErrorMessage]);

  const resetAllLocalData = useCallback(async () => {
    const repository = repositoryRef.current;
    if (!repository) return;
    await repository.clearPages();
    await refreshSyncOverview();
    setPages([]);
    setPage(null);
    setActivePageId(null);
    setSelectedEntryId(null);
    setSaveState("saved");
    setPageSource("local");
    setLastSavedAt(null);
    setErrorMessage(null);
    void syncRepository();
  }, [refreshSyncOverview, syncRepository,
    setPages, setPage, setActivePageId, setSelectedEntryId, setSaveState, setPageSource, setLastSavedAt, setErrorMessage]);

  const selectLogbook = useCallback(
    async (logbookId: string) => {
      const repository = repositoryRef.current;
      if (!repository) return;

      await repository.setActiveLogbookId(logbookId);
      setActiveLogbookId(logbookId);
    },
    [setActiveLogbookId]
  );

  const createNewLogbook = useCallback(
    async (title: string, pilotId: string) => {
      const repository = repositoryRef.current;
      if (!repository) return;

      const now = createUtcTimestamp();
      const logbook = createLogbook({ title, pilotId, now });
      await repository.saveLogbook(logbook);
      await repository.setActiveLogbookId(logbook.id);
      const nextLogbooks = await repository.listLogbooks();
      setLogbooks(nextLogbooks);
      setActiveLogbookId(logbook.id);
    },
    [setLogbooks, setActiveLogbookId]
  );

  const syncNow = useCallback(async () => syncRepository(), [syncRepository]);

  const exportToExcel = useCallback(async (pilotName?: string): Promise<void> => {
    const repository = repositoryRef.current;
    if (!repository) return;

    const summaries = await repository.listPages();
    const fullPages = await Promise.all(summaries.map((s) => repository.getPage(s.id)));
    const allPages = fullPages.filter((p): p is LogbookPage => p !== null);

    const { generateXlsxBuffer } = await import("./export/logbook-xlsx");
    const buffer = await generateXlsxBuffer(allPages, pilotName);

    const blob = new Blob([buffer.buffer as ArrayBuffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `bitacora-${new Date().toISOString().slice(0, 10)}.xlsx`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  }, []);

  const resolveActivePageConflict = useCallback(
    async (resolution: BrowserLogbookPageConflictResolution) => {
      const repository = repositoryRef.current;
      const currentActivePageId = getDataState().activePageId;

      if (!repository || currentActivePageId === null) return;

      const shouldResync =
        resolution === "keep_local_and_resync" || resolution === "delete_locally_again";

      setIsResolvingConflict(true);
      setErrorMessage(null);

      try {
        const currentPageIndex = getDataState().pages.findIndex((s) => s.id === currentActivePageId);

        await repository.resolvePageConflict(currentActivePageId, resolution);

        const nextPages = await repository.listPages();
        const nextPageSource: LogbookPageSource = "local";
        const nextShouldResync = shouldResync;

        if (nextPages.length === 0) {
          setPages([]);
          setPage(null);
          setActivePageId(null);
          setSelectedEntryId(null);
          setSaveState("saved");
          setPageSource("local");
          setLastSavedAt(null);
          setErrorMessage(null);
          return;
        }

        setPages(nextPages);
        setSaveState("saved");
        setPageSource(nextPageSource);

        const resolvedPageStillExists = nextPages.some((s) => s.id === currentActivePageId);
        const fallbackSummary =
          nextPages[currentPageIndex] ?? nextPages[currentPageIndex - 1] ?? nextPages[0] ?? null;
        const nextActivePageId = resolvedPageStillExists
          ? currentActivePageId
          : fallbackSummary?.id ?? null;

        await loadPageIntoEditor(nextActivePageId, nextPages, getDataState().selectedEntryId);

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
     
    [loadPageIntoEditor, refreshActivePageConflict, refreshSyncOverview, syncRepository,
      setIsResolvingConflict, setErrorMessage, setPages, setSaveState, setPageSource, setPage, setActivePageId, setSelectedEntryId, setLastSavedAt]
  );

  // ── Return (same API as before) ──────────────────────────────────────────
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
    logbooks,
    activeLogbookId,
    syncNow,
    exportToExcel,
    resolveActivePageConflict,
    openPage,
    createPage,
    deleteActivePage,
    resetAllLocalData,
    selectEntry,
    addEntry,
    applyEntryPatch,
    applyPageMetadataPatch,
    deleteSelectedEntry,
    selectLogbook,
    createNewLogbook
  };
};
