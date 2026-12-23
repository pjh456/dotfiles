import { useMemo, type CSSProperties } from "react";
import { HINT_PULSE_PERIOD_SECONDS } from "../model/hintPulse";
import { BOARD_KEYS } from "../model/layout";
import { FlatBoardDecor, FlatBoardDefs } from "./FlatBoardDecor";
import { FlatKey } from "./FlatKey";
import { flatBoardMetrics, resolveKeyIdSet } from "./flatLayout";
import { useFlatKeyPointers } from "./useFlatKeyPointers";

export interface FlatKeyboardProps {
  /** Pressed keys by canonical token or physical key id. */
  pressedTokens?: ReadonlySet<string>;
  /** Canonical key tokens that should breathe as shortcut hints. */
  hintTokens?: ReadonlySet<string>;
  /** Accent color (CSS rgb) derived from the active border for hints. */
  hintColor?: string;
  onKeyPointerDown?: (token: string, keyId?: string) => void;
  onKeyPointerUp?: (token: string, keyId?: string) => void;
}

/**
 * Flat top-down keyboard rendered from the same `BOARD_KEYS` layout data as the
 * 3D scene. It shares the interaction callbacks, pressed set and hint set so
 * cards, sticky modifiers, submaps and OSD effects behave identically.
 */
export function FlatKeyboard({
  pressedTokens,
  hintTokens,
  hintColor = "#ffffff",
  onKeyPointerDown,
  onKeyPointerUp,
}: FlatKeyboardProps) {
  const metrics = useMemo(() => flatBoardMetrics(), []);
  const pressedKeyIds = useMemo(
    () => resolveKeyIdSet(pressedTokens),
    [pressedTokens],
  );
  const hintKeyIds = useMemo(() => resolveKeyIdSet(hintTokens), [hintTokens]);
  const handlePointerDown = useFlatKeyPointers({
    onKeyPointerDown,
    onKeyPointerUp,
  });

  const { caseRect, keyField, viewBox } = metrics;
  const style = {
    "--hint-color": hintColor,
    "--flat-hint-period": `${HINT_PULSE_PERIOD_SECONDS}s`,
  } as CSSProperties;

  return (
    <div
      className="flat-keyboard"
      role="img"
      aria-label="奶油色 75% 配列机械键盘的平面视图，可直接用鼠标或触摸点击键帽"
      style={style}
    >
      <svg
        className="flat-keyboard__svg"
        viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.depth}`}
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
      >
        <FlatBoardDefs />
        <FlatBoardDecor caseRect={caseRect} keyField={keyField} />

        {/* Keys from the shared board layout. */}
        {BOARD_KEYS.map((keyDef) => (
          <FlatKey
            key={keyDef.id}
            keyDef={keyDef}
            pressed={pressedKeyIds.has(keyDef.id)}
            hinted={hintKeyIds.has(keyDef.id)}
            onPointerDown={handlePointerDown}
          />
        ))}
      </svg>
    </div>
  );
}
