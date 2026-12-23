import type { CSSProperties } from "react";
import { bundle } from "./data/bundle";
import { hyprColorToCss } from "./data/colors";
import { summarizeDesktop } from "./data/facts";

const facts = summarizeDesktop(bundle);
const activeBorder = bundle.appearance.general.col.active_border;
const accent = hyprColorToCss(activeBorder.colors[0]!);
const accentAlt = hyprColorToCss(
  activeBorder.colors[1] ?? activeBorder.colors[0]!,
);
const mutedBorder = hyprColorToCss(
  bundle.appearance.general.col.inactive_border,
);
const themeVars = {
  "--tutorial-accent": accent,
  "--tutorial-accent-alt": accentAlt,
  "--tutorial-muted-border": mutedBorder,
  "--tutorial-rounding": `${facts.rounding}px`,
  "--tutorial-gap": `${facts.gapsOut}px`,
} as CSSProperties;

export function App() {
  return (
    <main className="placeholder" style={themeVars}>
      <header className="placeholder__header">
        <p className="placeholder__eyebrow">Interactive desktop tour</p>
        <h1>Hyprland Dotfiles</h1>
        <p className="placeholder__lead">
          This scaffold reads the generated desktop bundle. The Hyprland
          frame, Waybar bars and 3D keyboard arrive in later phases.
        </p>
      </header>

      <section className="facts" aria-label="Generated desktop bundle facts">
        <article className="fact-card">
          <h2>Keybindings</h2>
          <p className="fact-card__value">{facts.bindingCount} global</p>
          <ul className="fact-card__list">
            {facts.submaps.map((submap) => (
              <li key={submap.id}>
                {submap.id} ({submap.title.en}): {submap.bindingCount} bindings
              </li>
            ))}
          </ul>
        </article>

        <article className="fact-card">
          <h2>Hyprland look</h2>
          <p className="fact-card__value">layout: {facts.layout}</p>
          <ul className="fact-card__list">
            <li>gaps: {facts.gapsIn}px inner / {facts.gapsOut}px outer</li>
            <li>rounding: {facts.rounding}px</li>
          </ul>
        </article>

        <article className="fact-card">
          <h2>Waybar bars</h2>
          <ul className="fact-card__list">
            {facts.bars.map((bar) => (
              <li key={bar.name}>
                <strong>{bar.name}</strong> ({bar.position}, {bar.height}px,{" "}
                {bar.moduleCount} modules)
                <span className="fact-card__modules">
                  {[
                    ...bar.modulesLeft,
                    ...bar.modulesCenter,
                    ...bar.modulesRight,
                  ].join(" · ")}
                </span>
              </li>
            ))}
          </ul>
        </article>
      </section>

      <footer className="placeholder__footer">
        <p>
          Data comes from <code>lua5.4 scripts/desktop.lua --json</code>. Edit
          the config files under <code>etc/</code>, not the bundle.
        </p>
      </footer>
    </main>
  );
}
