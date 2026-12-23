import type { KeyIcon } from "../model/layout";

const ARROW_ROTATION: Record<string, number> = {
  "arrow-up": 0,
  "arrow-right": 90,
  "arrow-down": 180,
  "arrow-left": 270,
};

/** Vector keycap icon drawn in a unit coordinate box around the origin. */
export function IconGlyph({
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
