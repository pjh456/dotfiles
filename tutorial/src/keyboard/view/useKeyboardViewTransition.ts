import { useCallback, useEffect, useRef, useState } from "react";
import {
  finishViewTransition,
  initialViewTransition,
  markThreeReady,
  reconcileViewTransition,
  shouldFallbackOnReadyTimeout,
  shouldReportRenderFailure,
  THREE_READY_TIMEOUT_MS,
  VIEW_TRANSITION_MS,
  type ViewTransitionState,
} from "./transition";
import type { KeyboardViewMode } from "./viewMode";

/**
 * Owns the layer transition state machine for KeyboardView: starts and clears
 * the exit timer, waits for 3D readiness, and reports WebGL failures.
 */
export function useKeyboardViewTransition(
  mode: KeyboardViewMode,
  onRenderFailure: () => void,
) {
  const [state, setState] = useState<ViewTransitionState>(() =>
    initialViewTransition(mode),
  );
  const stateRef = useRef(state);
  stateRef.current = state;
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const failureRef = useRef(onRenderFailure);
  failureRef.current = onRenderFailure;
  const transitionTimer = useRef<number | null>(null);
  const threeReadyRef = useRef(false);

  const clearTransitionTimer = useCallback(() => {
    if (transitionTimer.current !== null) {
      window.clearTimeout(transitionTimer.current);
      transitionTimer.current = null;
    }
  }, []);

  const startExitTimer = useCallback(() => {
    clearTransitionTimer();
    transitionTimer.current = window.setTimeout(() => {
      transitionTimer.current = null;
      setState((current) => finishViewTransition(current));
    }, VIEW_TRANSITION_MS);
  }, [clearTransitionTimer]);

  useEffect(() => clearTransitionTimer, [clearTransitionTimer]);

  // Reconcile the requested mode with the layers currently on screen.
  useEffect(() => {
    const result = reconcileViewTransition(
      state,
      mode,
      threeReadyRef.current,
    );
    if (result.startExitTimer) startExitTimer();
    if (result.state !== state) setState(result.state);
  }, [mode, state, startExitTimer]);

  // Guard against a WebGL context that never becomes ready.
  useEffect(() => {
    if (!state.pending3d || mode !== "3d") return;
    const timer = window.setTimeout(() => {
      if (!shouldFallbackOnReadyTimeout(stateRef.current, modeRef.current)) {
        return;
      }
      failureRef.current();
    }, THREE_READY_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [state.pending3d, mode]);

  const handleThreeReady = useCallback(() => {
    threeReadyRef.current = true;
    const result = markThreeReady(stateRef.current, modeRef.current);
    if (!result) return;
    startExitTimer();
    setState(result.state);
  }, [startExitTimer]);

  const reportRenderFailure = useCallback(() => {
    threeReadyRef.current = false;
    if (!shouldReportRenderFailure(modeRef.current)) return;
    failureRef.current();
  }, []);

  return {
    state,
    handleThreeReady,
    handleThreeError: reportRenderFailure,
    handleContextLost: reportRenderFailure,
  };
}
