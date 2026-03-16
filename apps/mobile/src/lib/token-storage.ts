import { Platform } from "react-native";

// Native: expo-secure-store (encrypted keychain)
// Web: localStorage (acceptable for dev/web fallback)
const secureStore = Platform.OS !== "web"
  ? require("expo-secure-store") as typeof import("expo-secure-store")
  : null;

export const tokenStorage = {
  async get(key: string): Promise<string | null> {
    if (secureStore) {
      return secureStore.getItemAsync(key);
    }
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },

  async set(key: string, value: string): Promise<void> {
    if (secureStore) {
      await secureStore.setItemAsync(key, value);
      return;
    }
    try {
      localStorage.setItem(key, value);
    } catch {
      // ignore
    }
  },

  async remove(key: string): Promise<void> {
    if (secureStore) {
      await secureStore.deleteItemAsync(key);
      return;
    }
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore
    }
  }
};
