/** @jest-environment node */
/**
 * Tests for useMobileLogbookEditor hook logic.
 * Uses a lightweight test harness instead of React since the hook
 * can be tested at the state-mutation level.
 */
import { renderHook, act } from "@testing-library/react-native";
import { useMobileLogbookEditor } from "../lib/use-mobile-logbook-editor";

// Mock expo-sqlite so Jest doesn't choke on native module imports
jest.mock("expo-sqlite", () => ({
  openDatabaseSync: jest.fn().mockReturnValue({
    execSync: jest.fn(),
    runSync: jest.fn().mockReturnValue({ lastInsertRowId: 1, changes: 1 }),
    getAllSync: jest.fn().mockReturnValue([]),
    getFirstSync: jest.fn().mockReturnValue(null),
    closeSync: jest.fn()
  })
}));

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn().mockResolvedValue(null),
  setItemAsync: jest.fn().mockResolvedValue(undefined),
  deleteItemAsync: jest.fn().mockResolvedValue(undefined)
}));

describe("useMobileLogbookEditor", () => {
  it("starts in loading status", () => {
    const { result } = renderHook(() => useMobileLogbookEditor());
    expect(result.current.status).toBe("loading");
  });

  it("initializes with no active page", () => {
    const { result } = renderHook(() => useMobileLogbookEditor());
    expect(result.current.page).toBeNull();
    expect(result.current.activePageId).toBeNull();
  });

  it("initializes with empty pages list", () => {
    const { result } = renderHook(() => useMobileLogbookEditor());
    expect(result.current.pages).toHaveLength(0);
  });

  it("initializes with idle sync state", () => {
    const { result } = renderHook(() => useMobileLogbookEditor());
    expect(result.current.syncState).toBe("idle");
  });

  it("initializes with idle save state", () => {
    const { result } = renderHook(() => useMobileLogbookEditor());
    expect(result.current.saveState).toBe("idle");
  });

  it("transitions to error sync state without token", async () => {
    const { result } = renderHook(() => useMobileLogbookEditor());
    await act(async () => {
      await result.current.syncNow();
    });
    expect(result.current.syncState).toBe("error");
    expect(result.current.errorMessage).toBeTruthy();
  });

  it("exposes all expected API methods", () => {
    const { result } = renderHook(() => useMobileLogbookEditor());
    expect(typeof result.current.openPage).toBe("function");
    expect(typeof result.current.createPage).toBe("function");
    expect(typeof result.current.deleteActivePage).toBe("function");
    expect(typeof result.current.resetAllLocalData).toBe("function");
    expect(typeof result.current.selectEntry).toBe("function");
    expect(typeof result.current.addEntry).toBe("function");
    expect(typeof result.current.applyEntryPatch).toBe("function");
    expect(typeof result.current.applyPageMetadataPatch).toBe("function");
    expect(typeof result.current.deleteSelectedEntry).toBe("function");
    expect(typeof result.current.syncNow).toBe("function");
  });

  it("applyPageMetadataPatch returns error when no page is active", () => {
    const { result } = renderHook(() => useMobileLogbookEditor());
    const error = result.current.applyPageMetadataPatch({});
    expect(error).toBeTruthy();
    expect(typeof error).toBe("string");
  });
});
