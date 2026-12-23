const HYPR_RGBA = /^rgba\(([0-9a-fA-F]{6})([0-9a-fA-F]{2})\)$/;

/**
 * Convert a Hyprland `rgba(RRGGBBAA)` color string into a CSS color.
 * Hyprland stores colors as bare hex digits wrapped in `rgba(...)`; CSS
 * needs `rgba(R, G, B, A)` with decimal channels and a 0..1 alpha.
 */
export function hyprColorToCss(value: string): string {
  const match = HYPR_RGBA.exec(value.trim());
  if (!match) {
    throw new Error(`invalid Hyprland rgba color: ${JSON.stringify(value)}`);
  }
  const hex = match[1]!;
  const alpha = parseInt(match[2]!, 16) / 255;
  const red = parseInt(hex.slice(0, 2), 16);
  const green = parseInt(hex.slice(2, 4), 16);
  const blue = parseInt(hex.slice(4, 6), 16);
  return `rgba(${red}, ${green}, ${blue}, ${Number(alpha.toFixed(3))})`;
}
