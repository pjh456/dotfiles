import { KEYBOARD_DECOR } from "../model/layout";
import { FLAT_KEYBOARD_PALETTE, KEYBOARD_PALETTE } from "../model/palette";
import type { FlatBoardMetrics } from "./flatLayout";

const c = KEYBOARD_DECOR.case;
const colors = FLAT_KEYBOARD_PALETTE;

/** Shared gradients and filters used by the flat board drawing. */
export function FlatBoardDefs() {
  return (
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
          floodColor={colors.caseShadow.color}
          floodOpacity={colors.caseShadow.opacity}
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
        <stop offset="0%" stopColor={colors.knob.highlight} />
        <stop offset="52%" stopColor={colors.knob.mid} />
        <stop offset="100%" stopColor={colors.knob.shadow} />
      </radialGradient>
      <linearGradient id="flat-badge" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor={colors.badge.highlight} />
        <stop offset="55%" stopColor={colors.badge.mid} />
        <stop offset="100%" stopColor={colors.badge.shadow} />
      </linearGradient>
      <linearGradient id="flat-case-edge" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={colors.caseEdge.light} />
        <stop offset="55%" stopColor={colors.caseEdge.mid} />
        <stop offset="100%" stopColor={colors.caseEdge.dark} />
      </linearGradient>
    </defs>
  );
}

/** Thick rounded cream case, recessed key field, rotary knob and inset badge. */
export function FlatBoardDecor({
  caseRect,
  keyField,
}: Pick<FlatBoardMetrics, "caseRect" | "keyField">) {
  const knob = KEYBOARD_DECOR.knob;
  const badge = KEYBOARD_DECOR.badge;
  return (
    <>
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
        stroke={colors.caseInsetStroke}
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
        stroke={colors.keyFieldStroke}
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
          fill={colors.knob.ring}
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
          fill={colors.badge.gloss}
        />
      </g>
    </>
  );
}
