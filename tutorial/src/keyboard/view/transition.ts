import type { KeyboardViewMode } from "./viewMode";

export const VIEW_TRANSITION_MS = 260;
export const THREE_READY_TIMEOUT_MS = 3000;

export interface ViewTransitionState {
  /** Layer that owns the visible steady or entering state. */
  view: KeyboardViewMode;
  /** Outgoing layer still fading out during the transition, if any. */
  previous: KeyboardViewMode | null;
  /** Waiting for the 3D canvas to report ready before showing it. */
  pending3d: boolean;
}

export interface TransitionResult {
  state: ViewTransitionState;
  /** Restart the exit timer that clears `previous` after the transition. */
  startExitTimer: boolean;
}

export type LayerPhase =
  | "is-pending"
  | "is-steady"
  | "is-entering"
  | "is-exiting";

export interface ViewLayers {
  show3d: boolean;
  showFlat: boolean;
  threePhase: LayerPhase;
  flatPhase: LayerPhase;
}

export function initialViewTransition(
  mode: KeyboardViewMode,
): ViewTransitionState {
  return { view: mode, previous: null, pending3d: false };
}

/**
 * Reconcile the requested mode with the layers currently on screen. A fresh
 * 3D canvas waits in `pending3d` until it is ready, while one that already
 * rendered can re-enter immediately; reversing an in-flight transition swaps
 * owner and outgoing layer without remounting the canvas.
 */
export function reconcileViewTransition(
  state: ViewTransitionState,
  mode: KeyboardViewMode,
  threeReady = false,
): TransitionResult {
  if (state.pending3d) {
    if (mode === "flat") {
      return {
        state: { ...state, pending3d: false },
        startExitTimer: false,
      };
    }
    return { state, startExitTimer: false };
  }
  if (mode === state.view) return { state, startExitTimer: false };
  if (mode === "3d") {
    // A canvas that already rendered once can be shown immediately; a fresh
    // mount waits in pending3d until its first frame is on screen.
    if (state.previous === "3d" || threeReady) {
      return {
        state: { view: "3d", previous: "flat", pending3d: false },
        startExitTimer: true,
      };
    }
    return {
      state: { ...state, pending3d: true },
      startExitTimer: false,
    };
  }
  // Requested flat while 3d is active or pending transition state is idle.
  return {
    state: { view: "flat", previous: "3d", pending3d: false },
    startExitTimer: true,
  };
}

/** Clear the outgoing layer once the transition timer elapses. */
export function finishViewTransition(
  state: ViewTransitionState,
): ViewTransitionState {
  if (state.previous === null) return state;
  return { ...state, previous: null };
}

export function markThreeReady(
  state: ViewTransitionState,
  requestedMode: KeyboardViewMode,
): TransitionResult | null {
  if (!state.pending3d || requestedMode !== "3d" || state.view === "3d") {
    return null;
  }
  return {
    state: { view: "3d", previous: "flat", pending3d: false },
    startExitTimer: true,
  };
}

export function shouldFallbackOnReadyTimeout(
  state: ViewTransitionState,
  requestedMode: KeyboardViewMode,
): boolean {
  return state.pending3d && requestedMode === "3d";
}

export function shouldReportRenderFailure(
  requestedMode: KeyboardViewMode,
): boolean {
  return requestedMode === "3d";
}

export function deriveViewLayers(state: ViewTransitionState): ViewLayers {
  const { view, previous, pending3d } = state;
  return {
    show3d: pending3d || view === "3d" || previous === "3d",
    showFlat: view === "flat" || previous === "flat",
    threePhase: pending3d
      ? "is-pending"
      : view === "3d"
        ? previous
          ? "is-entering"
          : "is-steady"
        : "is-exiting",
    flatPhase:
      view === "flat"
        ? previous
          ? "is-entering"
          : "is-steady"
        : "is-exiting",
  };
}
