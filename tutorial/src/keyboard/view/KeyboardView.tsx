import {
  Component,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { FlatKeyboard } from "../flat/FlatKeyboard";
import { KeyboardStage } from "../three/KeyboardStage";
import type { KeyboardViewMode } from "./viewMode";

export const VIEW_TRANSITION_MS = 260;
const THREE_READY_TIMEOUT_MS = 3000;

class ThreeErrorBoundary extends Component<
  { onError: () => void; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export interface KeyboardViewProps {
  /** Target mode owned by DesktopShell; a WebGL failure requests flat mode. */
  mode: KeyboardViewMode;
  pressedTokens?: ReadonlySet<string>;
  hintTokens?: ReadonlySet<string>;
  hintColor?: string;
  onKeyPointerDown?: (token: string, keyId?: string) => void;
  onKeyPointerUp?: (token: string, keyId?: string) => void;
  /** Called when 3D cannot initialise or its WebGL context is lost. */
  onRenderFailure: () => void;
}

/**
 * Hosts the 3D canvas and the flat keyboard with a short cross-fade/scale
 * transition. While in flat mode the Canvas is not mounted at all. Switching
 * modes never remounts the interaction state because pressed/hint tokens are
 * owned above this component and passed into whichever layer is active.
 */
export function KeyboardView({
  mode,
  pressedTokens,
  hintTokens,
  hintColor,
  onKeyPointerDown,
  onKeyPointerUp,
  onRenderFailure,
}: KeyboardViewProps) {
  const [view, setView] = useState<KeyboardViewMode>(mode);
  const [previous, setPrevious] = useState<KeyboardViewMode | null>(null);
  const [pending3d, setPending3d] = useState(false);
  const transitionTimer = useRef<number | null>(null);
  const failureRef = useRef(onRenderFailure);
  failureRef.current = onRenderFailure;
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const pending3dRef = useRef(pending3d);
  pending3dRef.current = pending3d;
  const viewRef = useRef(view);
  viewRef.current = view;
  const previousRef = useRef(previous);
  previousRef.current = previous;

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
      setPrevious(null);
    }, VIEW_TRANSITION_MS);
  }, [clearTransitionTimer]);

  useEffect(() => clearTransitionTimer, [clearTransitionTimer]);

  // Reconcile the requested mode with the layers currently on screen.
  useEffect(() => {
    if (pending3d) {
      if (mode === "flat") setPending3d(false);
      return;
    }
    if (mode === view) return;
    if (mode === "3d") {
      if (previous === "3d") {
        // Reverse an in-flight 3d -> flat transition without remounting.
        clearTransitionTimer();
        setView("3d");
        setPrevious("flat");
        startExitTimer();
        return;
      }
      setPending3d(true);
      return;
    }
    // Requested flat while 3d is active.
    if (previous === "flat") {
      clearTransitionTimer();
      setView("flat");
      setPrevious("3d");
      startExitTimer();
      return;
    }
    setView("flat");
    setPrevious("3d");
    startExitTimer();
  }, [
    mode,
    view,
    previous,
    pending3d,
    clearTransitionTimer,
    startExitTimer,
  ]);

  // Guard against a WebGL context that never becomes ready.
  useEffect(() => {
    if (!pending3d || mode !== "3d") return;
    const timer = window.setTimeout(() => {
      if (!pending3dRef.current || modeRef.current !== "3d") return;
      failureRef.current();
    }, THREE_READY_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [pending3d, mode]);

  const handleThreeReady = useCallback(() => {
    if (
      !pending3dRef.current ||
      modeRef.current !== "3d" ||
      viewRef.current === "3d"
    ) {
      return;
    }
    setPending3d(false);
    setView("3d");
    setPrevious("flat");
    startExitTimer();
  }, [startExitTimer]);

  const handleThreeError = useCallback(() => {
    // Ignore teardown errors from a 3D layer that is already being unmounted.
    if (modeRef.current !== "3d") return;
    failureRef.current();
  }, []);

  const handleContextLost = useCallback(() => {
    if (modeRef.current !== "3d") return;
    failureRef.current();
  }, []);

  const show3d = pending3d || view === "3d" || previous === "3d";
  const showFlat = view === "flat" || previous === "flat";
  const threePhase = pending3d
    ? "is-pending"
    : view === "3d"
      ? previous
        ? "is-entering"
        : "is-steady"
      : "is-exiting";
  const flatPhase =
    view === "flat"
      ? previous
        ? "is-entering"
        : "is-steady"
      : "is-exiting";

  return (
    <div className="keyboard-view" data-view-mode={view}>
      {show3d ? (
        <div
          className={`keyboard-layer keyboard-layer--3d ${threePhase}`}
          data-layer="3d"
        >
          <ThreeErrorBoundary onError={handleThreeError}>
            <KeyboardStage
              pressedTokens={pressedTokens}
              hintTokens={hintTokens}
              hintColor={hintColor}
              onKeyPointerDown={onKeyPointerDown}
              onKeyPointerUp={onKeyPointerUp}
              onReady={handleThreeReady}
              onContextLost={handleContextLost}
            />
          </ThreeErrorBoundary>
        </div>
      ) : null}
      {showFlat ? (
        <div
          className={`keyboard-layer keyboard-layer--flat ${flatPhase}`}
          data-layer="flat"
        >
          <FlatKeyboard
            pressedTokens={pressedTokens}
            hintTokens={hintTokens}
            hintColor={hintColor}
            onKeyPointerDown={onKeyPointerDown}
            onKeyPointerUp={onKeyPointerUp}
          />
        </div>
      ) : null}
    </div>
  );
}
