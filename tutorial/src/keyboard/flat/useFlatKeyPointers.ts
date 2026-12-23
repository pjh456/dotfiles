import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import type { KeyDef } from "../model/layout";
import { normalizeToken } from "../model/tokens";

export interface FlatKeyPointerHandlers {
  onKeyPointerDown?: (token: string, keyId?: string) => void;
  onKeyPointerUp?: (token: string, keyId?: string) => void;
}

/**
 * Tracks pointer presses on SVG keycaps and always releases them through
 * window-level listeners, even when the pointer leaves the keycap or the tab
 * loses focus.
 */
export function useFlatKeyPointers({
  onKeyPointerDown,
  onKeyPointerUp,
}: FlatKeyPointerHandlers) {
  const activePointers = useRef(
    new Map<number, { token: string; keyId: string }>(),
  );
  const downRef = useRef(onKeyPointerDown);
  const upRef = useRef(onKeyPointerUp);
  downRef.current = onKeyPointerDown;
  upRef.current = onKeyPointerUp;

  useEffect(() => {
    const release = (pointerId: number) => {
      const active = activePointers.current.get(pointerId);
      if (!active) return;
      activePointers.current.delete(pointerId);
      upRef.current?.(active.token, active.keyId);
    };
    const releaseAll = () => {
      for (const pointerId of [...activePointers.current.keys()]) {
        release(pointerId);
      }
    };
    const onPointerUp = (event: PointerEvent) => release(event.pointerId);
    const onBlur = () => releaseAll();
    const onVisibility = () => {
      if (document.hidden) releaseAll();
    };
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVisibility);
      releaseAll();
    };
  }, []);

  const handlePointerDown = (
    event: ReactPointerEvent<SVGGElement>,
    keyDef: KeyDef,
  ) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture?.(event.pointerId);
    } catch {
      // Pointer capture is best-effort; window listeners still release.
    }
    const active = activePointers.current.get(event.pointerId);
    if (active) {
      activePointers.current.delete(event.pointerId);
      upRef.current?.(active.token, active.keyId);
    }
    const token = normalizeToken(keyDef.token);
    activePointers.current.set(event.pointerId, { token, keyId: keyDef.id });
    downRef.current?.(token, keyDef.id);
  };

  return handlePointerDown;
}
