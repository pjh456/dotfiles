import { useCallback, useState } from "react";
import { FlatKeyboard } from "../flat";
import { KeyboardStage } from "../three";
import { ThreeErrorBoundary } from "./ThreeErrorBoundary";
import { deriveViewLayers } from "./transition";
import { useKeyboardViewTransition } from "./useKeyboardViewTransition";
import type { KeyboardViewMode } from "./viewMode";

export { VIEW_TRANSITION_MS } from "./transition";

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
 * transition. A 3D canvas that has rendered successfully stays mounted but
 * paused while flat mode is active, avoiding a WebGL context and shader
 * rebuild on every toggle; initial flat fallback never mounts it. Switching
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
  const { state, handleThreeReady, handleThreeError, handleContextLost } =
    useKeyboardViewTransition(mode, onRenderFailure);
  const [threeRetained, setThreeRetained] = useState(false);
  const { show3d, showFlat, threePhase, flatPhase } =
    deriveViewLayers(state);

  const retainThree = useCallback(() => {
    setThreeRetained(true);
    handleThreeReady();
  }, [handleThreeReady]);
  const dropThree = useCallback(
    (handler: () => void) => {
      setThreeRetained(false);
      handler();
    },
    [],
  );
  const handleRenderError = useCallback(() => {
    dropThree(handleThreeError);
  }, [dropThree, handleThreeError]);
  const handleLostContext = useCallback(() => {
    dropThree(handleContextLost);
  }, [dropThree, handleContextLost]);

  const mountThree = show3d || threeRetained;

  return (
    <div className="keyboard-view" data-view-mode={state.view}>
      {mountThree ? (
        <div
          className={`keyboard-layer keyboard-layer--3d ${
            show3d ? threePhase : "is-hidden"
          }`}
          data-layer="3d"
        >
          <ThreeErrorBoundary onError={handleRenderError}>
            <KeyboardStage
              active={show3d}
              pressedTokens={pressedTokens}
              hintTokens={hintTokens}
              hintColor={hintColor}
              onKeyPointerDown={onKeyPointerDown}
              onKeyPointerUp={onKeyPointerUp}
              onReady={retainThree}
              onContextLost={handleLostContext}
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
