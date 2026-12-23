import type { PointerEvent as ReactPointerEvent } from "react";
import type { KeyDef } from "../model/layout";
import { FLAT_KEYBOARD_PALETTE } from "../model/palette";
import { IconGlyph } from "./glyphs";
import { flatKeyRect } from "./flatLayout";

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

export interface FlatKeyProps {
  keyDef: KeyDef;
  pressed: boolean;
  hinted: boolean;
  onPointerDown: (
    event: ReactPointerEvent<SVGGElement>,
    keyDef: KeyDef,
  ) => void;
}

/** Single top-down keycap: hint glow, skirt, pressed cap and legend. */
export function FlatKey({
  keyDef,
  pressed,
  hinted,
  onPointerDown,
}: FlatKeyProps) {
  const rect = flatKeyRect(keyDef);
  const colors = FLAT_KEYBOARD_PALETTE.roles[keyDef.role];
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
