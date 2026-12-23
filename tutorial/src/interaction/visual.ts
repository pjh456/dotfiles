import { hyprColorToCss } from "../data/colors";
import type { Appearance } from "../data/types";

/**
 * Convert the bundle's active-border accent into an opaque CSS rgb color for
 * the 3D hint glow. The alpha channel is dropped because Three.js ignores it
 * and logs a warning for `rgba(...)` strings.
 */
const HINT_GLOW_WHITE: readonly [number, number, number] = [232, 238, 248];
const DEFAULT_SOFTEN_AMOUNT = 0.45;

export function hintAccentColor(appearance: Appearance): string {
  const raw = appearance.general.col.active_border.colors[0]!;
  const css = hyprColorToCss(raw);
  const match = /^rgba?\(([^)]+)\)$/.exec(css);
  if (!match) return css;
  const channels = match[1]!
    .split(",")
    .slice(0, 3)
    .map((part) => part.trim());
  return `rgb(${channels.join(", ")})`;
}

/**
 * Blend an opaque `rgb()` color toward a soft cool white so the hint glow
 * reads as calm illumination on light keycaps instead of saturated RGB.
 * Non-rgb inputs are returned unchanged.
 */
export function softenHintColor(
  color: string,
  amount: number = DEFAULT_SOFTEN_AMOUNT,
): string {
  const match = /^rgba?\(([^)]+)\)$/.exec(color.trim());
  if (!match) return color;
  const channels = match[1]!
    .split(",")
    .slice(0, 3)
    .map((part) => Number.parseFloat(part.trim()));
  if (
    channels.length !== 3 ||
    channels.some((value) => !Number.isFinite(value))
  ) {
    return color;
  }
  const mix = Math.max(0, Math.min(1, amount));
  const blended = channels.map((value, index) =>
    Math.round(value + (HINT_GLOW_WHITE[index]! - value) * mix),
  );
  return `rgb(${blended.join(", ")})`;
}

/** Softened accent color for the breathing hint glow on the 3D keyboard. */
export function hintGlowColor(appearance: Appearance): string {
  return softenHintColor(hintAccentColor(appearance));
}
