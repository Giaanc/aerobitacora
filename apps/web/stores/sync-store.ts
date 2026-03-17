"use client";

import { create } from "zustand";
import type {
  ApiLogbookPageConflict,
  ApiRepositorySyncOverview
} from "../lib/repositories/api-logbook-repository";

export type LogbookSyncOverview = ApiRepositorySyncOverview;

interface SyncState {
  syncOverview: LogbookSyncOverview | null;
  activePageConflict: ApiLogbookPageConflict | null;
  isResolvingConflict: boolean;
}

interface SyncActions {
  setSyncOverview: (overview: LogbookSyncOverview | null) => void;
  setActivePageConflict: (conflict: ApiLogbookPageConflict | null) => void;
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
