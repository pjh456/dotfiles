import { useCallback, useState } from "react";
import {
  detectWebGLSupport,
  readStoredViewMode,
  resolveInitialViewMode,
  writeStoredViewMode,
  type KeyboardViewMode,
} from "./viewMode";

export const WEBGL_UNAVAILABLE_NOTICE = "当前浏览器不支持 WebGL，已切换到平面视图";
export const RENDER_FAILURE_NOTICE = "3D 渲染不可用，已切换到平面视图";

export interface KeyboardViewModeState {
  mode: KeyboardViewMode;
  webglSupported: boolean;
  notice: string | null;
  toggleMode(): void;
  fallbackToFlat(): void;
}

/**
 * Owns the user's keyboard view choice. WebGL detection happens once at
 * startup; an unavailable context lands directly in flat mode without ever
 * mounting the 3D canvas.
 */
export function useKeyboardViewMode(): KeyboardViewModeState {
  const [webglSupported] = useState(() => detectWebGLSupport());
  const [mode, setMode] = useState<KeyboardViewMode>(() =>
    resolveInitialViewMode({
      webglSupported,
      storedPreference: readStoredViewMode(),
    }),
  );
  const [notice, setNotice] = useState<string | null>(() =>
    webglSupported ? null : WEBGL_UNAVAILABLE_NOTICE,
  );

  const toggleMode = useCallback(() => {
    if (!webglSupported) {
      setNotice(WEBGL_UNAVAILABLE_NOTICE);
      return;
    }
    const next: KeyboardViewMode = mode === "3d" ? "flat" : "3d";
    writeStoredViewMode(next);
    setMode(next);
    setNotice(null);
  }, [mode, webglSupported]);

  const fallbackToFlat = useCallback(() => {
    setMode("flat");
    setNotice(RENDER_FAILURE_NOTICE);
  }, []);

  return { mode, webglSupported, notice, toggleMode, fallbackToFlat };
}
