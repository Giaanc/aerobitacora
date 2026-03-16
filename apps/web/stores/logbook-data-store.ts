"use client";

import { create } from "zustand";
import type { LogbookPage, LogbookPageSummary } from "@aerobitacora/shared";

export type LogbookEditorStatus = "loading" | "ready" | "error";
export type LogbookPageSource = "local" | "seed";

export type ExtendedLogbookPageSummary = LogbookPageSummary & {
  syncState?: "local" | "synced" | "conflict" | "error";
  serverRevision?: string | null;
};

interface LogbookDataState {
  status: LogbookEditorStatus;
  pages: ExtendedLogbookPageSummary[];
  page: LogbookPage | null;
  activePageId: string | null;
  selectedEntryId: string | null;
  pageSource: LogbookPageSource;
  lastSavedAt: string | null;
}

interface LogbookDataActions {
  setStatus: (status: LogbookEditorStatus) => void;
  setPages: (pages: ExtendedLogbookPageSummary[]) => void;
  setPage: (page: LogbookPage | null) => void;
  setActivePageId: (id: string | null) => void;
  setSelectedEntryId: (id: string | ((prev: string | null) => string | null) | null) => void;
  setPageSource: (source: LogbookPageSource) => void;
  setLastSavedAt: (ts: string | null) => void;
  resetPageView: () => void;
}

export const useLogbookDataStore = create<LogbookDataState & LogbookDataActions>((set) => ({
  status: "loading",
  pages: [],
  page: null,
  activePageId: null,
  selectedEntryId: null,
  pageSource: "seed",
  lastSavedAt: null,

  setStatus: (status) => set({ status }),
  setPages: (pages) => set({ pages }),
  setPage: (page) => set({ page }),
  setActivePageId: (activePageId) => set({ activePageId }),
  setSelectedEntryId: (id) => {
    if (typeof id === "function") {
      set((state) => ({ selectedEntryId: id(state.selectedEntryId) }));
    } else {
      set({ selectedEntryId: id });
    }
  },
  setPageSource: (pageSource) => set({ pageSource }),
  setLastSavedAt: (lastSavedAt) => set({ lastSavedAt }),
  resetPageView: () =>
    set({ page: null, activePageId: null, selectedEntryId: null, lastSavedAt: null })
}));
