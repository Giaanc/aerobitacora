"use client";

import { create } from "zustand";

export type LogbookSaveState = "idle" | "dirty" | "saving" | "saved" | "error";

interface SaveState {
  saveState: LogbookSaveState;
  editRevision: number;
  errorMessage: string | null;
}

interface SaveActions {
  setSaveState: (state: LogbookSaveState) => void;
  setErrorMessage: (msg: string | null) => void;
  markDirty: () => number;
  clearError: () => void;
}

export const useSaveStore = create<SaveState & SaveActions>((set, get) => ({
  saveState: "idle",
  editRevision: 0,
  errorMessage: null,

  setSaveState: (saveState) => set({ saveState }),
  setErrorMessage: (errorMessage) => set({ errorMessage }),
  clearError: () => set({ errorMessage: null }),
  markDirty: () => {
    const next = get().editRevision + 1;
    set({ saveState: "dirty", editRevision: next, errorMessage: null });
    return next;
  }
}));
