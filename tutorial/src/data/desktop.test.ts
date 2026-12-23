import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { bundle } from "./bundle";
import { hyprColorToCss } from "./colors";
import { summarizeDesktop } from "./facts";
import { validateDesktopBundle } from "./validate";

const rootFile = (path: string) =>
  readFileSync(new URL(`../../../${path}`, import.meta.url), "utf8");

describe("generated desktop bundle", () => {
  test("validates against the exported JSON", () => {
    expect(validateDesktopBundle(bundle)).toEqual(bundle);
  });

  test("contains 33 global bindings and the 6 resize bindings", () => {
    expect(bundle.bindings.bindings).toHaveLength(33);
    expect(bundle.bindings.submaps.resize).toBeDefined();
    expect(bundle.bindings.submaps.resize!.bindings).toHaveLength(6);
    expect(Object.keys(bundle.bindings.submaps)).toEqual(["resize"]);
  });

  test("exposes appearance gaps and rounding from the export", () => {
    expect(bundle.appearance.general.gaps_out).toBe(12);
    expect(bundle.appearance.decoration.rounding).toBe(12);
  });

  test("waybar config matches the checked-in config and is a bar array", () => {
    const config = JSON.parse(rootFile("etc/.config/waybar/config"));
    expect(Array.isArray(bundle.waybar.config)).toBe(true);
    expect(bundle.waybar.config).toEqual(config);
    expect(bundle.waybar.config).toHaveLength(2);
    expect(bundle.waybar.config.map((bar: { name: string }) => bar.name)).toEqual(
      ["top-bar", "bottom-bar"],
    );
    for (const bar of bundle.waybar.config) {
      expect(Array.isArray(bar["modules-left"])).toBe(true);
      expect(Array.isArray(bar["modules-center"])).toBe(true);
      expect(Array.isArray(bar["modules-right"])).toBe(true);
      expect(bar["modules-left"].length).toBeGreaterThan(0);
      expect(bar["modules-center"].length).toBeGreaterThan(0);
      expect(bar["modules-right"].length).toBeGreaterThan(0);
    }
  });

  test("CSS strings are non-empty and match the config files", () => {
    expect(bundle.waybar.styleCss.trim().length).toBeGreaterThan(0);
    expect(bundle.waybar.styleCss).toBe(
      rootFile("etc/.config/waybar/style.css"),
    );
    expect(bundle.swaync.styleCss.trim().length).toBeGreaterThan(0);
    expect(bundle.swaync.styleCss).toBe(
      rootFile("etc/.config/swaync/style.css"),
    );
  });

  test("summarizes binding, bar and appearance facts", () => {
    const facts = summarizeDesktop(bundle);
    expect(facts.bindingCount).toBe(33);
    expect(facts.submaps).toEqual([
      {
        id: "resize",
        title: bundle.bindings.submaps.resize!.title,
        bindingCount: 6,
      },
    ]);
    expect(facts.layout).toBe("dwindle");
    expect(facts.gapsIn).toBe(6);
    expect(facts.gapsOut).toBe(12);
    expect(facts.rounding).toBe(12);
    expect(facts.bars).toHaveLength(2);
    const bottom = facts.bars[1]!;
    expect(bottom.position).toBe("bottom");
    expect(bottom.height).toBe(32);
    expect(bottom.modulesLeft[0]).toBe("custom/launcher");
    expect(bottom.moduleCount).toBe(
      bottom.modulesLeft.length +
        bottom.modulesCenter.length +
        bottom.modulesRight.length,
    );
  });
});

describe("validateDesktopBundle", () => {
  test("rejects a missing bindings array with the failing path", () => {
    const broken = structuredClone(bundle) as Record<string, any>;
    delete broken.bindings.bindings;
    expect(() => validateDesktopBundle(broken)).toThrow(
      "invalid desktop bundle: bindings.bindings: expected an array",
    );
  });

  test("rejects a non-array waybar config", () => {
    const broken = structuredClone(bundle) as Record<string, any>;
    broken.waybar.config = { name: "top-bar" };
    expect(() => validateDesktopBundle(broken)).toThrow(
      "invalid desktop bundle: waybar.config: expected an array",
    );
  });

  test("rejects empty style strings", () => {
    const broken = structuredClone(bundle) as Record<string, any>;
    broken.swaync.styleCss = "   ";
    expect(() => validateDesktopBundle(broken)).toThrow(
      "invalid desktop bundle: swaync.styleCss: expected a non-empty string",
    );
  });

  test("rejects malformed appearance numbers and binding fields", () => {
    const brokenAppearance = structuredClone(bundle) as Record<string, any>;
    brokenAppearance.appearance.general.gaps_out = "12";
    expect(() => validateDesktopBundle(brokenAppearance)).toThrow(
      "invalid desktop bundle: appearance.general.gaps_out: expected a finite number",
    );

    const brokenBinding = structuredClone(bundle) as Record<string, any>;
    delete brokenBinding.bindings.bindings[0].keys;
    expect(() => validateDesktopBundle(brokenBinding)).toThrow(
      "invalid desktop bundle: bindings.bindings[0].keys: expected a string",
    );
  });
});

describe("hyprColorToCss", () => {
  test("converts Hyprland rgba hex strings to CSS colors", () => {
    expect(hyprColorToCss("rgba(89b4faee)")).toBe(
      "rgba(137, 180, 250, 0.933)",
    );
    expect(hyprColorToCss("rgba(11111b99)")).toBe("rgba(17, 17, 27, 0.6)");
  });

  test("rejects non-Hyprland color notation", () => {
    expect(() => hyprColorToCss("#89b4fa")).toThrow(
      "invalid Hyprland rgba color",
    );
  });
});
