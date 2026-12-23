import {
  useEffect,
  useMemo,
  useRef,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { flatBoardMetrics, flatKeyRect, resolveKeyIdSet } from "./flatLayout";
import { HINT_PULSE_PERIOD_SECONDS } from "../model/hintPulse";
import {
  BOARD_KEYS,
  KEYBOARD_DECOR,
  type KeyDef,
  type KeyIcon,
} from "../model/layout";
import { KEYBOARD_PALETTE } from "../model/palette";
import { normalizeToken } from "../model/tokens";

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

const ROLE_COLORS = {
  alpha: {
    cap: KEYBOARD_PALETTE.alpha,
    skirt: "#d7cebd",
    legend: KEYBOARD_PALETTE.legendDark,
  },
  mod: {
    cap: KEYBOARD_PALETTE.mod,
    skirt: "#94a3b3",
    legend: KEYBOARD_PALETTE.legendDark,
  },
  accent: {
    cap: KEYBOARD_PALETTE.accent,
    skirt: "#141519",
    legend: KEYBOARD_PALETTE.legendLight,
  },
} as const;

const ARROW_ROTATION: Record<string, number> = {
  "arrow-up": 0,
  "arrow-right": 90,
  "arrow-down": 180,
  "arrow-left": 270,
};

function IconGlyph({
  icon,
  cx,
  cy,
  size,
  color,
}: {
  icon: KeyIcon;
  cx: number;
  cy: number;
  size: number;
  color: string;
}) {
  const common = {
    fill: "none",
    stroke: color,
    strokeWidth: 0.085,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  if (icon in ARROW_ROTATION) {
    return (
      <g
        transform={`translate(${cx} ${cy}) rotate(${ARROW_ROTATION[icon]}) scale(${size})`}
      >
        <path d="M 0 0.32 L 0 -0.10" {...common} />
        <path
          d="M -0.24 -0.02 L 0 -0.34 L 0.24 -0.02 Z"
          fill={color}
          stroke="none"
        />
      </g>
    );
  }
  return (
    <g transform={`translate(${cx} ${cy}) scale(${size})`}>
      {icon === "return" ? (
        <>
          <path
            d="M 0.26 -0.30 L 0.26 0.05 Q 0.26 0.20 0.10 0.20 L -0.14 0.20"
            {...common}
          />
          <path d="M 0.02 0.04 L -0.24 0.20 L 0.02 0.36" {...common} />
        </>
      ) : null}
      {icon === "backspace" ? (
        <>
          <path d="M 0.34 0 L -0.30 0" {...common} />
          <path d="M -0.10 -0.20 L -0.34 0 L -0.10 0.20" {...common} />
        </>
      ) : null}
      {icon === "shift" ? (
        <path
          d="M 0 -0.36 L 0.32 -0.04 L 0.15 -0.04 L 0.15 0.30 L -0.15 0.30 L -0.15 -0.04 L -0.32 -0.04 Z"
          {...common}
        />
      ) : null}
      {icon === "tab" ? (
        <>
          <path d="M 0.32 -0.16 L -0.32 -0.16" {...common} />
          <path d="M -0.14 -0.33 L -0.34 -0.16 L -0.14 0.01" {...common} />
          <path d="M -0.32 0.16 L 0.32 0.16" {...common} />
          <path d="M 0.14 -0.01 L 0.34 0.16 L 0.14 0.33" {...common} />
        </>
      ) : null}
    </g>
  );
}

function KeyLegend({
  keyDef,
  rect,
  color,
}: {
  keyDef: KeyDef;
  rect: { x: number; y: number; width: number; depth: number };
  color: string;
}) {
  const { x, y, width, depth } = rect;
  const textProps = {
    fill: color,
    fontWeight: 700,
    style: { userSelect: "none" as const },
  };

  if (keyDef.legendStyle === "none") return null;

  if (keyDef.legendStyle === "single") {
    return (
      <text
        x={x + width / 2}
        y={y + depth * 0.52}
        fontSize={depth * 0.46}
        textAnchor="middle"
        dominantBaseline="central"
        {...textProps}
      >
        {keyDef.legend}
      </text>
    );
  }

  if (keyDef.legendStyle === "dual") {
    const wide = width / depth > 1.6;
    return (
      <>
        {keyDef.shifted ? (
          <text
            x={x + width / 2}
            y={y + depth * 0.29}
            fontSize={depth * (wide ? 0.25 : 0.28)}
            textAnchor="middle"
            dominantBaseline="central"
            {...textProps}
          >
            {keyDef.shifted}
          </text>
        ) : null}
        <text
          x={x + width / 2}
          y={y + depth * (keyDef.shifted ? 0.67 : 0.52)}
          fontSize={depth * (wide ? 0.42 : 0.45)}
          textAnchor="middle"
          dominantBaseline="central"
          {...textProps}
        >
          {keyDef.legend}
        </text>
      </>
    );
  }

  if (keyDef.legendStyle === "small-top") {
    return (
      <text
        x={x + 0.15}
        y={y + depth * 0.32}
        fontSize={depth * 0.23}
        textAnchor="start"
        dominantBaseline="central"
        {...textProps}
      >
        {keyDef.legend}
      </text>
    );
  }

  if (keyDef.legendStyle === "icon") {
    return (
      <IconGlyph
        icon={keyDef.icon ?? "arrow-up"}
        cx={x + width / 2}
        cy={y + depth * 0.52}
        size={depth * 0.7}
        color={color}
      />
    );
  }

  // wide-left: optional icon followed by a left-aligned label.
  const padX = 0.14;
  const iconSize = 0.44;
  const fontSize = 0.21;
  const textX = keyDef.icon ? x + padX + iconSize + 0.06 : x + padX;
  return (
    <>
      {keyDef.icon ? (
        <IconGlyph
          icon={keyDef.icon}
          cx={x + padX + iconSize / 2}
          cy={y + depth * 0.51}
          size={iconSize}
          color={color}
        />
      ) : null}
      {keyDef.legend ? (
        <text
          x={textX}
          y={y + depth * 0.53}
          fontSize={fontSize}
          textAnchor="start"
          dominantBaseline="central"
          {...textProps}
        >
          {keyDef.legend}
        </text>
      ) : null}
    </>
  );
}

function FlatKey({
  keyDef,
  pressed,
  hinted,
  onPointerDown,
}: {
  keyDef: KeyDef;
  pressed: boolean;
  hinted: boolean;
  onPointerDown: (
    event: ReactPointerEvent<SVGGElement>,
    keyDef: KeyDef,
  ) => void;
}) {
  const rect = flatKeyRect(keyDef);
  const colors = ROLE_COLORS[keyDef.role];
  const radius = 0.15;
  const classNames = [
    "flat-key",
    `flat-key--${keyDef.role}`,
    pressed ? "is-pressed" : "",
    hinted ? "is-hinted" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <g
      className={classNames}
      data-key-id={keyDef.id}
      data-key-token={keyDef.token}
      onPointerDown={(event) => onPointerDown(event, keyDef)}
    >
      <title>{keyDef.label}</title>
      {hinted ? (
        <rect
          className="flat-key__glow"
          x={rect.x - 0.055}
          y={rect.y - 0.055}
          width={rect.width + 0.11}
          height={rect.depth + 0.11}
          rx={radius + 0.04}
          fill="var(--hint-color)"
          filter="url(#flat-hint-blur)"
        />
      ) : null}
      <rect
        className="flat-key__skirt"
        x={rect.x}
        y={rect.y + 0.045}
        width={rect.width}
        height={rect.depth}
        rx={radius}
        fill={colors.skirt}
      />
      <g transform={pressed ? "translate(0 0.055)" : undefined}>
        <rect
          className="flat-key__cap"
          x={rect.x}
          y={rect.y}
          width={rect.width}
          height={rect.depth}
          rx={radius}
          fill={colors.cap}
        />
        {hinted ? (
          <>
            <rect
              className="flat-key__tint"
              x={rect.x}
              y={rect.y}
              width={rect.width}
              height={rect.depth}
              rx={radius}
              fill="var(--hint-color)"
            />
            <rect
              className="flat-key__ring"
              x={rect.x + 0.035}
              y={rect.y + 0.035}
              width={rect.width - 0.07}
              height={rect.depth - 0.07}
              rx={radius - 0.02}
              fill="none"
              stroke="var(--hint-color)"
              strokeWidth={0.045}
            />
          </>
        ) : null}
        <KeyLegend keyDef={keyDef} rect={rect} color={colors.legend} />
      </g>
    </g>
  );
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

  const { caseRect, keyField, viewBox } = metrics;
  const c = KEYBOARD_DECOR.case;
  const knob = KEYBOARD_DECOR.knob;
  const badge = KEYBOARD_DECOR.badge;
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
        <defs>
          <filter
            id="flat-case-shadow"
            x="-20%"
            y="-20%"
            width="140%"
            height="150%"
          >
            <feDropShadow
              dx="0"
              dy="0.18"
              stdDeviation="0.22"
              floodColor="#0b0907"
              floodOpacity="0.42"
            />
          </filter>
          <filter
            id="flat-hint-blur"
            x="-60%"
            y="-60%"
            width="220%"
            height="220%"
          >
            <feGaussianBlur stdDeviation="0.13" />
          </filter>
          <radialGradient id="flat-knob" cx="38%" cy="32%" r="75%">
            <stop offset="0%" stopColor="#f2f0eb" />
            <stop offset="52%" stopColor={KEYBOARD_PALETTE.knob} />
            <stop offset="100%" stopColor="#a9a7a1" />
          </radialGradient>
          <linearGradient id="flat-badge" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#2a2d33" />
            <stop offset="55%" stopColor={KEYBOARD_PALETTE.badgeGlass} />
            <stop offset="100%" stopColor="#07080a" />
          </linearGradient>
          <linearGradient id="flat-case-edge" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f3ecdf" />
            <stop offset="55%" stopColor={KEYBOARD_PALETTE.case} />
            <stop offset="100%" stopColor="#ddd4c3" />
          </linearGradient>
        </defs>

        {/* Thick rounded cream case with a soft drop shadow on the desk. */}
        <rect
          x={caseRect.x}
          y={caseRect.y}
          width={caseRect.width}
          height={caseRect.depth}
          rx={c.cornerRadius}
          fill="url(#flat-case-edge)"
          filter="url(#flat-case-shadow)"
        />
        <rect
          x={caseRect.x + 0.09}
          y={caseRect.y + 0.09}
          width={caseRect.width - 0.18}
          height={caseRect.depth - 0.18}
          rx={c.cornerRadius - 0.07}
          fill="none"
          stroke="rgba(255, 252, 244, 0.55)"
          strokeWidth={0.035}
        />

        {/* White-filled recessed key field. */}
        <rect
          x={keyField.x}
          y={keyField.y}
          width={keyField.width}
          height={keyField.depth}
          rx={0.18}
          fill={KEYBOARD_PALETTE.keyPlate}
        />
        <rect
          x={keyField.x}
          y={keyField.y}
          width={keyField.width}
          height={keyField.depth}
          rx={0.18}
          fill="none"
          stroke="rgba(146, 132, 111, 0.35)"
          strokeWidth={0.035}
        />

        {/* Decorative rotary knob and glossy inset badge from the layout data. */}
        <g className="flat-decor" aria-hidden="true">
          <circle
            cx={knob.centerX}
            cy={knob.centerRow}
            r={knob.baseRadius}
            fill={KEYBOARD_PALETTE.knobRecess}
          />
          <circle
            cx={knob.centerX}
            cy={knob.centerRow}
            r={knob.radius + 0.03}
            fill="#b1a999"
            opacity={0.55}
          />
          <circle
            cx={knob.centerX}
            cy={knob.centerRow}
            r={knob.radius}
            fill="url(#flat-knob)"
          />
          {[0.285, 0.185, 0.095].map((radius) => (
            <circle
              key={radius}
              cx={knob.centerX}
              cy={knob.centerRow}
              r={radius}
              fill="none"
              stroke={KEYBOARD_PALETTE.knobRim}
              strokeWidth={radius === 0.285 ? 0.028 : 0.02}
            />
          ))}
          <rect
            x={badge.x}
            y={badge.row}
            width={badge.width}
            height={badge.height}
            rx={0.1}
            fill={KEYBOARD_PALETTE.badgeFrame}
          />
          <rect
            x={badge.x + 0.08}
            y={badge.row + 0.08}
            width={badge.width - 0.16}
            height={badge.height - 0.16}
            rx={0.06}
            fill="url(#flat-badge)"
          />
          <rect
            x={badge.x + 0.15}
            y={badge.row + 0.14}
            width={badge.width - 0.3}
            height={0.18}
            rx={0.05}
            fill="rgba(255, 255, 255, 0.16)"
          />
        </g>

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
