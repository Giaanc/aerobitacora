import { createContext, useContext } from "react";
import type { useMobileLogbookEditor } from "../lib/use-mobile-logbook-editor";

export type MobileEditorState = ReturnType<typeof useMobileLogbookEditor>;

export const MobileEditorContext = createContext<MobileEditorState | null>(null);

export const useMobileEditor = (): MobileEditorState => {
  const ctx = useContext(MobileEditorContext);
  if (!ctx) {
    throw new Error("useMobileEditor must be used inside MobileEditorContext.Provider");
  }
  return ctx;
};
