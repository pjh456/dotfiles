import type { DesktopBundle } from "../data/types";
import { hyprColorToCss } from "../data/colors";

export interface CssColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

function clampChannel(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function parseChannel(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed.endsWith("%")) {
    const pct = Number(trimmed.slice(0, -1));
    return Number.isFinite(pct) ? (pct / 100) * 255 : null;
  }
  const channel = Number(trimmed);
  return Number.isFinite(channel) ? channel : null;
}

export function parseCssColor(value: string): CssColor | null {
  const text = value.trim();
  const hex = /^#([0-9a-fA-F]{3,8})$/.exec(text);
  if (hex) {
    const digits = hex[1]!;
    if (digits.length === 3 || digits.length === 4) {
      const r = parseInt(digits[0]! + digits[0]!, 16);
      const g = parseInt(digits[1]! + digits[1]!, 16);
      const b = parseInt(digits[2]! + digits[2]!, 16);
      const a =
        digits.length === 4
          ? parseInt(digits[3]! + digits[3]!, 16) / 255
          : 1;
      return { r, g, b, a };
    }
    if (digits.length === 6 || digits.length === 8) {
      const r = parseInt(digits.slice(0, 2), 16);
      const g = parseInt(digits.slice(2, 4), 16);
      const b = parseInt(digits.slice(4, 6), 16);
      const a =
        digits.length === 8
          ? parseInt(digits.slice(6, 8), 16) / 255
          : 1;
      return { r, g, b, a };
    }
    return null;
  }

  const func = /^rgba?\(([^)]+)\)$/i.exec(text);
  if (!func) return null;
  const parts = func[1]!.split(",").map((part) => part.trim());
  if (parts.length !== 3 && parts.length !== 4) return null;
  const r = parseChannel(parts[0]!);
  const g = parseChannel(parts[1]!);
  const b = parseChannel(parts[2]!);
  if (r === null || g === null || b === null) return null;
  let a = 1;
  if (parts.length === 4) {
    const raw = parts[3]!;
    a = raw.endsWith("%") ? Number(raw.slice(0, -1)) / 100 : Number(raw);
    if (!Number.isFinite(a)) return null;
  }
  return { r, g, b, a: Math.max(0, Math.min(1, a)) };
}

export function formatCssColor(color: CssColor): string {
  const r = clampChannel(color.r);
  const g = clampChannel(color.g);
  const b = clampChannel(color.b);
  const a = Math.max(0, Math.min(1, color.a));
  if (a >= 0.999) return `rgb(${r}, ${g}, ${b})`;
  return `rgba(${r}, ${g}, ${b}, ${Number(a.toFixed(3))})`;
}

export function blendColors(top: CssColor, bottom: CssColor): CssColor {
  const alpha = top.a + bottom.a * (1 - top.a);
  if (alpha <= 0) return { r: 0, g: 0, b: 0, a: 0 };
  return {
    r: (top.r * top.a + bottom.r * bottom.a * (1 - top.a)) / alpha,
    g: (top.g * top.a + bottom.g * bottom.a * (1 - top.a)) / alpha,
    b: (top.b * top.a + bottom.b * bottom.a * (1 - top.a)) / alpha,
    a: alpha,
  };
}

function ruleBody(css: string, marker: string): string | null {
  const markerIndex = css.indexOf(marker);
  if (markerIndex < 0) return null;
  const open = css.indexOf("{", markerIndex);
  if (open < 0) return null;
  const close = css.indexOf("}", open);
  if (close < 0) return null;
  return css.slice(open + 1, close);
}

function declarationValue(
  body: string | null,
  property: string,
): string | null {
  if (!body) return null;
  const escaped = property.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(
    `(?:^|[;{])\\s*${escaped}\\s*:\\s*([^;]+);`,
  ).exec(body);
  return match?.[1]?.trim() ?? null;
}

function cssColor(body: string | null, property: string): CssColor | null {
  const declared = declarationValue(body, property);
  return declared ? parseCssColor(declared) : null;
}

function requiredCssColor(
  css: string,
  selector: string,
  property: string,
): CssColor {
  const color = cssColor(ruleBody(css, selector), property);
  if (!color) {
    throw new Error(
      `cannot derive desktop theme: missing ${property} in ` +
        `"${selector}" rule of the Waybar stylesheet`,
    );
  }
  return color;
}

export interface DesktopTheme {
  desktopBase: string;
  windowSurface: string;
  text: string;
  accent: string;
  accentAlt: string;
  inactiveBorder: string;
  shadow: string;
  shadowRange: number;
  shadowEnabled: boolean;
  rounding: number;
  borderSize: number;
  gapsOut: number;
  borderAngle: number;
  blurEnabled: boolean;
  blurSize: number;
}

/**
 * Pull the visible desktop palette out of the real Waybar stylesheet and
 * Hyprland appearance rather than restating Catppuccin colors here.
 */
export function deriveDesktopTheme(bundle: DesktopBundle): DesktopTheme {
  const css = bundle.waybar.styleCss;
  const barBackground = requiredCssColor(
    css,
    "#waybar.top-bar",
    "background-color",
  );
  const moduleBackground = requiredCssColor(
    css,
    "#custom-weather,",
    "background-color",
  );
  const text = requiredCssColor(css, "window#waybar", "color");

  const base: CssColor = { r: barBackground.r, g: barBackground.g, b: barBackground.b, a: 1 };
  const surface = blendColors(
    { ...moduleBackground, a: moduleBackground.a * 0.35 },
    base,
  );

  const appearance = bundle.appearance;
  const activeColors = appearance.general.col.active_border.colors;
  const accent = hyprColorToCss(activeColors[0]!);
  const accentAlt = hyprColorToCss(activeColors[1] ?? activeColors[0]!);
  const shadow = appearance.decoration.shadow;

  return {
    desktopBase: formatCssColor(base),
    windowSurface: formatCssColor(surface),
    text: formatCssColor(text),
    accent,
    accentAlt,
    inactiveBorder: hyprColorToCss(appearance.general.col.inactive_border),
    shadow: hyprColorToCss(shadow.color),
    shadowRange: shadow.range,
    shadowEnabled: shadow.enabled,
    rounding: appearance.decoration.rounding,
    borderSize: appearance.general.border_size,
    gapsOut: appearance.general.gaps_out,
    borderAngle: appearance.general.col.active_border.angle,
    blurEnabled: appearance.decoration.blur.enabled,
    blurSize: appearance.decoration.blur.size,
  };
}

export function themeCssVariables(
  theme: DesktopTheme,
): Record<string, string> {
  return {
    "--desktop-base": theme.desktopBase,
    "--desktop-window-surface": theme.windowSurface,
    "--desktop-text": theme.text,
    "--desktop-accent": theme.accent,
    "--desktop-accent-alt": theme.accentAlt,
    "--desktop-inactive-border": theme.inactiveBorder,
    "--desktop-shadow": theme.shadow,
    "--desktop-shadow-range": `${theme.shadowRange}px`,
    "--hypr-rounding": `${theme.rounding}px`,
    "--hypr-border-size": `${theme.borderSize}px`,
    "--hypr-border-angle": `${theme.borderAngle}deg`,
    "--hypr-border-start": theme.accent,
    "--hypr-border-end": theme.accentAlt,
    "--hypr-window-shadow": theme.shadowEnabled
      ? `0 0 ${theme.shadowRange}px ${theme.shadow}`
      : "none",
    "--hypr-blur-size": `${theme.blurSize}px`,
    "--hypr-gap-out": `${theme.gapsOut}px`,
  };
}
