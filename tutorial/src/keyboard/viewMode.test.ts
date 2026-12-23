import { describe, expect, test } from "bun:test";
import {
  parseViewModePreference,
  readStoredViewMode,
  resolveInitialViewMode,
  VIEW_MODE_STORAGE_KEY,
  writeStoredViewMode,
  type StorageLike,
} from "./viewMode";

function memoryStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  const storage: StorageLike = {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
  return { storage, map };
}

describe("keyboard view mode helpers", () => {
  test("parses only known persisted values", () => {
    expect(parseViewModePreference("3d")).toBe("3d");
    expect(parseViewModePreference("flat")).toBe("flat");
    expect(parseViewModePreference("2d")).toBeNull();
    expect(parseViewModePreference("")).toBeNull();
    expect(parseViewModePreference(null)).toBeNull();
    expect(parseViewModePreference(undefined)).toBeNull();
  });

  test("falls back to flat whenever WebGL is unavailable", () => {
    expect(
      resolveInitialViewMode({ webglSupported: false, storedPreference: "3d" }),
    ).toBe("flat");
    expect(
      resolveInitialViewMode({ webglSupported: false, storedPreference: null }),
    ).toBe("flat");
    expect(
      resolveInitialViewMode({ webglSupported: false, storedPreference: "flat" }),
    ).toBe("flat");
  });

  test("defaults to 3d with WebGL and honours a valid stored choice", () => {
    expect(resolveInitialViewMode({ webglSupported: true })).toBe("3d");
    expect(
      resolveInitialViewMode({ webglSupported: true, storedPreference: null }),
    ).toBe("3d");
    expect(
      resolveInitialViewMode({ webglSupported: true, storedPreference: "flat" }),
    ).toBe("flat");
    expect(
      resolveInitialViewMode({ webglSupported: true, storedPreference: "3d" }),
    ).toBe("3d");
    expect(
      resolveInitialViewMode({ webglSupported: true, storedPreference: "bogus" }),
    ).toBe("3d");
  });

  test("reads and writes storage safely", () => {
    const { storage, map } = memoryStorage();
    expect(readStoredViewMode(storage)).toBeNull();
    writeStoredViewMode("flat", storage);
    expect(map.get(VIEW_MODE_STORAGE_KEY)).toBe("flat");
    expect(readStoredViewMode(storage)).toBe("flat");
    storage.setItem(VIEW_MODE_STORAGE_KEY, "broken");
    expect(readStoredViewMode(storage)).toBeNull();
  });

  test("ignores storage that throws", () => {
    const broken: StorageLike = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(readStoredViewMode(broken)).toBeNull();
    expect(() => writeStoredViewMode("flat", broken)).not.toThrow();
    expect(readStoredViewMode(null)).toBeNull();
    expect(() => writeStoredViewMode("3d", null)).not.toThrow();
  });
});
