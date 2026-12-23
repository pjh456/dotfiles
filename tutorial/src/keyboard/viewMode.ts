export type KeyboardViewMode = "3d" | "flat";

export const VIEW_MODE_STORAGE_KEY = "dotfiles-tutorial:keyboard-view";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** Accept only the two supported persisted mode names; anything else is ignored. */
export function parseViewModePreference(
  value: string | null | undefined,
): KeyboardViewMode | null {
  return value === "3d" || value === "flat" ? value : null;
}

/**
 * Pick the initial keyboard mode. WebGL capability always wins: without it we
 * never attempt to mount the 3D canvas, even if the stored preference says
 * 3d. With WebGL available the stored preference is honoured, defaulting to 3d.
 */
export function resolveInitialViewMode(options: {
  webglSupported: boolean;
  storedPreference?: string | null;
}): KeyboardViewMode {
  if (!options.webglSupported) return "flat";
  return parseViewModePreference(options.storedPreference) ?? "3d";
}

/** Feature-detect WebGL on a throwaway canvas and release the probe context. */
export function detectWebGLSupport(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const context = (canvas.getContext("webgl2") ??
      canvas.getContext("webgl")) as WebGLRenderingContext | null;
    if (!context) return false;
    context.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

function defaultStorage(): StorageLike | null {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readStoredViewMode(
  storage: StorageLike | null = defaultStorage(),
): KeyboardViewMode | null {
  if (!storage) return null;
  try {
    return parseViewModePreference(storage.getItem(VIEW_MODE_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function writeStoredViewMode(
  mode: KeyboardViewMode,
  storage: StorageLike | null = defaultStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(VIEW_MODE_STORAGE_KEY, mode);
  } catch {
    // Storage can be disabled or full; the toggle still works in memory.
  }
}
