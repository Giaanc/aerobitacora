"use client";

import { create } from "zustand";
import type {
  BrowserLogbookPageConflict,
  BrowserRepositorySyncOverview
} from "../lib/repositories/browser-logbook-repository";

export type LogbookSyncOverview = BrowserRepositorySyncOverview;

interface SyncState {
  syncOverview: LogbookSyncOverview | null;
  activePageConflict: BrowserLogbookPageConflict | null;
  isResolvingConflict: boolean;
}

interface SyncActions {
  setSyncOverview: (overview: LogbookSyncOverview | null) => void;
  setActivePageConflict: (conflict: BrowserLogbookPageConflict | null) => void;
  setIsResolvingConflict: (resolving: boolean) => void;
}

export const useSyncStore = create<SyncState & SyncActions>((set) => ({
  syncOverview: null,
  activePageConflict: null,
  isResolvingConflict: false,

  setSyncOverview: (syncOverview) => set({ syncOverview }),
  setActivePageConflict: (activePageConflict) => set({ activePageConflict }),
  setIsResolvingConflict: (isResolvingConflict) => set({ isResolvingConflict })
}));
