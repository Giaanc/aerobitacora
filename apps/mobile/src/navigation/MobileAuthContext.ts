import { createContext, useContext } from "react";

export interface MobileAuthInfo {
  pilotName: string | null;
  onLogout: () => Promise<void>;
}

export const MobileAuthContext = createContext<MobileAuthInfo | null>(null);

export const useMobileAuthInfo = (): MobileAuthInfo => {
  const ctx = useContext(MobileAuthContext);
  if (!ctx) {
    throw new Error("useMobileAuthInfo must be used inside MobileAuthContext.Provider");
  }
  return ctx;
};
