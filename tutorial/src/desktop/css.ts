import type { Appearance } from "../data/types";

/**
 * The Waybar stylesheet targets GTK's toplevel `window#waybar`. In the browser
 * the bar container itself carries `#waybar`, so only that selector needs to
 * be rewritten; everything else is reused verbatim inside the bar's shadow
 * root.
 */
export function transformWaybarCss(source: string): string {
  return source.replace(/window#waybar\b/g, "#waybar");
}

function backdropRule(appearance: Appearance): string {
  const blur = appearance.decoration.blur;
  if (!blur.enabled || blur.size <= 0) return "";
  return `backdrop-filter: blur(${blur.size}px); -webkit-backdrop-filter: blur(${blur.size}px);`;
}

export function buildWaybarShadowCss(
  styleCss: string,
  appearance: Appearance,
): string {
  const layout = `*, *::before, *::after { box-sizing: border-box; }
#waybar {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: stretch;
  width: 100%;
  height: 100%;
  overflow: hidden;
  ${backdropRule(appearance)}
}
.modules-left, .modules-center, .modules-right {
  display: flex;
  align-items: stretch;
  min-width: 0;
}
.modules-center { justify-content: center; }
.modules-right { justify-content: flex-end; }
.modules-left > *, .modules-center > *, .modules-right > * {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  white-space: nowrap;
  flex-shrink: 0;
}
button {
  appearance: none;
  -webkit-appearance: none;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  padding: 0;
  margin: 0;
  line-height: 1;
  cursor: pointer;
}
button:focus-visible {
  outline: 2px solid var(--desktop-accent, currentColor);
  outline-offset: -2px;
}
.tutorial-unknown-module {
  margin: 4px 3px;
  padding: 0 12px;
  border-radius: 9px;
  color: var(--desktop-text, currentColor);
  background: color-mix(in srgb, var(--desktop-accent) 10%, transparent);
}
`;
  return `${layout}\n${transformWaybarCss(styleCss)}`;
}

export function buildOsdShadowCss(
  swayncCss: string,
  appearance: Appearance,
): string {
  // SwayNC styles GTK type selectors `progressbar`, `trough` and `progress`.
  // Rename those elements to Div classes so React emits valid HTML while
  // keeping every declaration in the real stylesheet unchanged.
  const swayncOsd = swayncCss
    .replace(/\bprogressbar\b/g, ".osd-progressbar")
    .replace(/\btrough\b/g, ".osd-trough")
    .replace(/\bprogress\b/g, ".osd-progress");
  const overrides = `*, *::before, *::after { box-sizing: border-box; }
.notification-row {
  width: 320px;
  margin: 0;
}
.notification {
  margin: 0;
  ${backdropRule(appearance)}
}
.notification-default-action,
.notification-content {
  display: block;
}
.osd-progressbar {
  display: block;
  width: 100%;
}
.osd-trough {
  display: block;
  overflow: hidden;
}
.osd-progress {
  display: block;
}
`;
  return `${swayncOsd}\n${overrides}`;
}
