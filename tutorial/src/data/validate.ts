import type {
  Appearance,
  BindingsBundle,
  DesktopBundle,
  KeyBinding,
  LocalizedText,
  SwayncBundle,
  WaybarBar,
  WaybarBundle,
} from "./types";

function fail(path: string, message: string): never {
  throw new Error(`invalid desktop bundle: ${path}: ${message}`);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function record(value: unknown, path: string): Record<string, unknown> {
  if (!isRecord(value)) fail(path, "expected an object");
  return value;
}

function array(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) fail(path, "expected an array");
  return value;
}

function string(value: unknown, path: string): string {
  if (typeof value !== "string") fail(path, "expected a string");
  return value;
}

function nonEmptyString(value: unknown, path: string): string {
  const text = string(value, path);
  if (text.trim() === "") fail(path, "expected a non-empty string");
  return text;
}

function number(value: unknown, path: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    fail(path, "expected a finite number");
  }
  return value;
}

function nonNegativeNumber(value: unknown, path: string): number {
  const n = number(value, path);
  if (n < 0) fail(path, "expected a non-negative number");
  return n;
}

function boolean(value: unknown, path: string): boolean {
  if (typeof value !== "boolean") fail(path, "expected a boolean");
  return value;
}

function localized(value: unknown, path: string): LocalizedText {
  const obj = record(value, path);
  return {
    ...obj,
    en: nonEmptyString(obj.en, `${path}.en`),
    zh: nonEmptyString(obj.zh, `${path}.zh`),
  } as LocalizedText;
}

function stringArray(value: unknown, path: string): string[] {
  return array(value, path).map((item, index) =>
    string(item, `${path}[${index}]`),
  );
}

function keyBinding(value: unknown, path: string): KeyBinding {
  const obj = record(value, path);
  const action = record(obj.action, `${path}.action`);
  return {
    ...obj,
    keys: nonEmptyString(obj.keys, `${path}.keys`),
    group: nonEmptyString(obj.group, `${path}.group`),
    title: localized(obj.title, `${path}.title`),
    desc: localized(obj.desc, `${path}.desc`),
    action: {
      ...action,
      type: nonEmptyString(action.type, `${path}.action.type`),
    },
    options: record(obj.options, `${path}.options`),
  } as KeyBinding;
}

function bindingsBundle(value: unknown, path: string): BindingsBundle {
  const obj = record(value, path);
  const bindings = array(obj.bindings, `${path}.bindings`).map(
    (item, index) => keyBinding(item, `${path}.bindings[${index}]`),
  );
  const rawSubmaps = record(obj.submaps, `${path}.submaps`);
  const submaps: BindingsBundle["submaps"] = {};
  for (const [name, rawSubmap] of Object.entries(rawSubmaps)) {
    const submapPath = `${path}.submaps.${name}`;
    const submap = record(rawSubmap, submapPath);
    submaps[name] = {
      ...submap,
      title: localized(submap.title, `${submapPath}.title`),
      desc: localized(submap.desc, `${submapPath}.desc`),
      bindings: array(submap.bindings, `${submapPath}.bindings`).map(
        (item, index) =>
          keyBinding(item, `${submapPath}.bindings[${index}]`),
      ),
    } as BindingsBundle["submaps"][string];
  }
  return { bindings, submaps };
}

function appearance(value: unknown, path: string): Appearance {
  const obj = record(value, path);
  const generalPath = `${path}.general`;
  const general = record(obj.general, generalPath);
  const colPath = `${generalPath}.col`;
  const col = record(general.col, colPath);
  const activePath = `${colPath}.active_border`;
  const activeBorder = record(col.active_border, activePath);
  const colors = stringArray(activeBorder.colors, `${activePath}.colors`);
  if (colors.length === 0) fail(`${activePath}.colors`, "expected at least one color");

  const decorationPath = `${path}.decoration`;
  const decoration = record(obj.decoration, decorationPath);
  const blurPath = `${decorationPath}.blur`;
  const blur = record(decoration.blur, blurPath);
  const shadowPath = `${decorationPath}.shadow`;
  const shadow = record(decoration.shadow, shadowPath);

  return {
    general: {
      ...general,
      border_size: nonNegativeNumber(general.border_size, `${generalPath}.border_size`),
      gaps_in: nonNegativeNumber(general.gaps_in, `${generalPath}.gaps_in`),
      gaps_out: nonNegativeNumber(general.gaps_out, `${generalPath}.gaps_out`),
      layout: nonEmptyString(general.layout, `${generalPath}.layout`),
      col: {
        ...col,
        active_border: {
          ...activeBorder,
          angle: number(activeBorder.angle, `${activePath}.angle`),
          colors,
        },
        inactive_border: nonEmptyString(
          col.inactive_border,
          `${colPath}.inactive_border`,
        ),
      },
    },
    decoration: {
      ...decoration,
      rounding: nonNegativeNumber(decoration.rounding, `${decorationPath}.rounding`),
      dim_inactive: boolean(decoration.dim_inactive, `${decorationPath}.dim_inactive`),
      dim_strength: nonNegativeNumber(
        decoration.dim_strength,
        `${decorationPath}.dim_strength`,
      ),
      blur: {
        ...blur,
        enabled: boolean(blur.enabled, `${blurPath}.enabled`),
        size: nonNegativeNumber(blur.size, `${blurPath}.size`),
        passes: nonNegativeNumber(blur.passes, `${blurPath}.passes`),
      },
      shadow: {
        ...shadow,
        enabled: boolean(shadow.enabled, `${shadowPath}.enabled`),
        range: nonNegativeNumber(shadow.range, `${shadowPath}.range`),
        render_power: nonNegativeNumber(
          shadow.render_power,
          `${shadowPath}.render_power`,
        ),
        color: nonEmptyString(shadow.color, `${shadowPath}.color`),
        color_inactive: nonEmptyString(
          shadow.color_inactive,
          `${shadowPath}.color_inactive`,
        ),
      },
    },
  } as Appearance;
}

function waybarBar(value: unknown, path: string): WaybarBar {
  const obj = record(value, path);
  const height = number(obj.height, `${path}.height`);
  if (height <= 0) fail(`${path}.height`, "expected a positive number");
  return {
    ...obj,
    name: nonEmptyString(obj.name, `${path}.name`),
    position: nonEmptyString(obj.position, `${path}.position`),
    height,
    "modules-left": stringArray(obj["modules-left"], `${path}.modules-left`),
    "modules-center": stringArray(obj["modules-center"], `${path}.modules-center`),
    "modules-right": stringArray(obj["modules-right"], `${path}.modules-right`),
  } as WaybarBar;
}

function waybarBundle(value: unknown, path: string): WaybarBundle {
  const obj = record(value, path);
  const config = array(obj.config, `${path}.config`);
  if (config.length === 0) fail(`${path}.config`, "expected at least one bar");
  return {
    ...obj,
    config: config.map((item, index) => waybarBar(item, `${path}.config[${index}]`)),
    styleCss: nonEmptyString(obj.styleCss, `${path}.styleCss`),
  } as WaybarBundle;
}

function swayncBundle(value: unknown, path: string): SwayncBundle {
  const obj = record(value, path);
  return {
    ...obj,
    styleCss: nonEmptyString(obj.styleCss, `${path}.styleCss`),
  } as SwayncBundle;
}

export function validateDesktopBundle(value: unknown): DesktopBundle {
  const obj = record(value, "bundle");
  return {
    bindings: bindingsBundle(obj.bindings, "bindings"),
    appearance: appearance(obj.appearance, "appearance"),
    waybar: waybarBundle(obj.waybar, "waybar"),
    swaync: swayncBundle(obj.swaync, "swaync"),
  };
}
