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
  const { state, handleThreeReady, handleThreeError, handleContextLost } =
    useKeyboardViewTransition(mode, onRenderFailure);
  const { show3d, showFlat, threePhase, flatPhase } =
    deriveViewLayers(state);

  return (
    <div className="keyboard-view" data-view-mode={state.view}>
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
