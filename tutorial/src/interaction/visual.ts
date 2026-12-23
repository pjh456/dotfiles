import { hyprColorToCss } from "../data/colors";
import type { Appearance } from "../data/types";

/**
 * Convert the bundle's active-border accent into an opaque CSS rgb color for
 * the 3D hint glow. The alpha channel is dropped because Three.js ignores it
 * and logs a warning for `rgba(...)` strings.
 */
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
