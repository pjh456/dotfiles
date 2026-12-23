import { describe, expect, test } from "bun:test";
import { bundle } from "../data/bundle";
import { hyprColorToCss } from "../data/colors";
import {
  buildOsdShadowCss,
  buildWaybarShadowCss,
  transformWaybarCss,
} from "./css";
import { formatDate, formatTemplate, resolveIcon } from "./format";
import {
  deriveDesktopTheme,
  parseCssColor,
  themeCssVariables,
} from "./theme";
import {
  allModules,
  buildBarModel,
  frameInsets,
  moduleDomId,
  workspaceIdsFromBars,
} from "./waybarModel";

const topBar = bundle.waybar.config[0]!;
const bottomBar = bundle.waybar.config[1]!;
const topModel = buildBarModel(topBar);
const bottomModel = buildBarModel(bottomBar);

describe("format engine", () => {
  test("expands named placeholders, default {} and clock tokens", () => {
    expect(
      formatTemplate("{icon} {volume}%", {
        values: { icon: "speaker", volume: 42 },
      }),
    ).toBe("speaker 42%");
    expect(formatTemplate("mem {}%", { defaultValue: 26 })).toBe("mem 26%");
    expect(formatTemplate("{unknown}!", { values: { other: 1 } })).toBe("!");
    const date = new Date(2026, 10, 28, 8, 56, 5);
    expect(formatTemplate("{:%H:%M  ·  %m/%d %a}", { date })).toBe(
      "08:56  ·  11/28 Sat",
    );
    expect(formatDate(date, "%Y-%m-%d %B %A %I:%M %p")).toBe(
      "2026-11-28 November Saturday 08:56 AM",
    );
  });

  test("resolves icon arrays by percentage range and object keys", () => {
    const icons = ["low", "mid", "high"];
    expect(resolveIcon(icons, 0)).toBe("low");
    expect(resolveIcon(icons, 34)).toBe("mid");
    expect(resolveIcon(icons, 67)).toBe("high");
    expect(resolveIcon(icons, 100)).toBe("high");
    expect(resolveIcon(icons, 150)).toBe("high");
    expect(resolveIcon(icons, -10)).toBe("low");

    const pulse = {
      headphone: "hp",
      default: ["volume-low", "volume-mid", "volume-high"],
    };
    expect(resolveIcon(pulse, 42)).toBe("volume-mid");
    expect(resolveIcon(pulse, 42, "headphone")).toBe("hp");

    const profile = {
      "power-saver": "leaf",
      balanced: "balance",
      performance: "bolt",
    };
    expect(resolveIcon(profile, 0, "performance")).toBe("bolt");
    expect(resolveIcon(profile, 0, "missing")).toBeUndefined();
    expect(resolveIcon(undefined, 0)).toBeUndefined();
  });
});

describe("waybar model from config", () => {
  test("keeps bar order, positions, dimensions and module regions", () => {
    const models = bundle.waybar.config.map(buildBarModel);
    expect(models.map((model) => model.name)).toEqual(["top-bar", "bottom-bar"]);
    expect(models[0]!.position).toBe("top");
    expect(models[0]!.height).toBe(32);
    expect(models[0]!.margins).toEqual({
      top: 12,
      right: 12,
      bottom: 0,
      left: 12,
    });
    expect(models[1]!.position).toBe("bottom");
    expect(models[1]!.margins).toEqual({
      top: 0,
      right: 12,
      bottom: 12,
      left: 12,
    });

    expect(topModel.regions.left.map((m) => m.name)).toEqual(
      topBar["modules-left"],
    );
    expect(topModel.regions.center.map((m) => m.name)).toEqual(
      topBar["modules-center"],
    );
    expect(topModel.regions.right.map((m) => m.name)).toEqual(
      topBar["modules-right"],
    );
    expect(bottomModel.regions.left.map((m) => m.name)).toEqual(
      bottomBar["modules-left"],
    );
    expect(bottomModel.regions.center.map((m) => m.name)).toEqual(
      bottomBar["modules-center"],
    );
    expect(bottomModel.regions.right.map((m) => m.name)).toEqual(
      bottomBar["modules-right"],
    );
  });

  test("maps module names to the ids expected by the stylesheet", () => {
    expect(moduleDomId("custom/weather")).toBe("custom-weather");
    expect(moduleDomId("custom/bt-toggle")).toBe("custom-bt-toggle");
    expect(moduleDomId("hyprland/workspaces")).toBe("workspaces");
    expect(moduleDomId("power-profiles-daemon")).toBe("power-profiles-daemon");
    expect(moduleDomId("clock")).toBe("clock");
  });

  test("reads workspace ids from persistent-workspaces and frame insets", () => {
    expect(workspaceIdsFromBars(bundle.waybar.config)).toEqual([1, 2, 3, 4, 5]);
    expect(allModules(bottomModel).map((m) => m.id)).toContain(
      "custom-launcher",
    );
    expect(
      frameInsets(bundle.waybar.config, bundle.appearance.general.gaps_out),
    ).toEqual({ top: 56, right: 12, bottom: 56, left: 12 });
  });
});

describe("stylesheet reuse", () => {
  test("rewrites only the GTK toplevel selector", () => {
    const source = bundle.waybar.styleCss;
    expect(source).toContain("window#waybar");
    const transformed = transformWaybarCss(source);
    expect(transformed).not.toContain("window#waybar");
    expect(transformed).toContain("#waybar {");
    expect(transformed).toContain("#waybar.top-bar");
    expect(transformed).toContain("#workspaces button.active");
    expect(transformed).toBe(transformWaybarCss(transformed));
  });

  test("wraps the real waybar CSS in layout rules and blur", () => {
    const css = buildWaybarShadowCss(
      bundle.waybar.styleCss,
      bundle.appearance,
    );
    expect(css).toContain("#waybar {");
    expect(css).toContain("grid-template-columns: 1fr auto 1fr");
    expect(css).toContain(
      `blur(${bundle.appearance.decoration.blur.size}px)`,
    );
    expect(css).toContain(transformWaybarCss(bundle.waybar.styleCss));
    expect(css).not.toContain("window#waybar");
  });

  test("reuses the swaync stylesheet for the OSD card", () => {
    const css = buildOsdShadowCss(bundle.swaync.styleCss, bundle.appearance);
    expect(css).toContain("linear-gradient(90deg, #89b4fa, #cba6f7)");
    expect(css).toContain(".osd-progressbar .osd-trough");
    expect(css).toContain(".osd-progressbar .osd-progress");
    expect(css).not.toMatch(/(^|[\s,])progressbar\b/);
    expect(css).toContain(".notification {");
  });
});

describe("theme derived from the bundle", () => {
  test("parses CSS colors and blends surfaces", () => {
    expect(parseCssColor("#cdd6f4")).toEqual({
      r: 205,
      g: 214,
      b: 244,
      a: 1,
    });
    expect(parseCssColor("rgba(24, 24, 37, 0.72)")).toEqual({
      r: 24,
      g: 24,
      b: 37,
      a: 0.72,
    });
    expect(parseCssColor("not-a-color")).toBeNull();
  });

  test("takes base, text, accents and Hyprland tokens from the bundle", () => {
    const theme = deriveDesktopTheme(bundle);
    expect(theme.desktopBase).toBe("rgb(24, 24, 37)");
    expect(theme.text).toBe("rgb(205, 214, 244)");
    expect(theme.accent).toBe(
      hyprColorToCss(bundle.appearance.general.col.active_border.colors[0]!),
    );
    expect(theme.accentAlt).toBe(
      hyprColorToCss(bundle.appearance.general.col.active_border.colors[1]!),
    );
    expect(theme.rounding).toBe(bundle.appearance.decoration.rounding);
    expect(theme.borderSize).toBe(bundle.appearance.general.border_size);
    expect(theme.gapsOut).toBe(bundle.appearance.general.gaps_out);
    expect(theme.blurEnabled).toBe(bundle.appearance.decoration.blur.enabled);
    const vars = themeCssVariables(theme);
    expect(vars["--hypr-rounding"]).toBe(
      `${bundle.appearance.decoration.rounding}px`,
    );
    expect(vars["--hypr-window-shadow"]).toContain(
      `${bundle.appearance.decoration.shadow.range}px`,
    );
    expect(vars["--desktop-accent"]).toBe(theme.accent);
  });

  test("fails loudly when the Waybar stylesheet lacks theme colors", () => {
    const withoutColors = {
      ...bundle,
      waybar: { ...bundle.waybar, styleCss: "" },
    };
    expect(() => deriveDesktopTheme(withoutColors)).toThrow(
      /missing background-color in "#waybar\.top-bar"/,
    );
  });
});
