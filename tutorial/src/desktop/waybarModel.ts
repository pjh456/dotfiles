import type { WaybarBar } from "../data/types";

export type ModuleConfig = Record<string, unknown>;

export interface ModuleModel {
  name: string;
  id: string;
  config: ModuleConfig;
}

export interface BarMargins {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface BarRegions {
  left: ModuleModel[];
  center: ModuleModel[];
  right: ModuleModel[];
}

export interface BarModel {
  name: string;
  position: string;
  height: number;
  margins: BarMargins;
  regions: BarRegions;
}

export interface FrameInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function numberField(
  config: Record<string, unknown>,
  key: string,
  fallback = 0,
): number {
  const value = config[key];
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : fallback;
}

export function stringField(
  config: Record<string, unknown>,
  key: string,
): string | undefined {
  const value = config[key];
  return typeof value === "string" ? value : undefined;
}

export function recordField(
  config: Record<string, unknown>,
  key: string,
): Record<string, unknown> | undefined {
  const value = config[key];
  return isRecord(value) ? value : undefined;
}

/**
 * Translate a Waybar module name into the DOM id its stylesheet expects:
 * `custom/weather` -> `custom-weather`, `hyprland/workspaces` -> `workspaces`.
 */
export function moduleDomId(name: string): string {
  if (name.startsWith("custom/")) return `custom-${name.slice(7)}`;
  if (name.startsWith("hyprland/")) return name.slice(9);
  return name;
}

export function barModuleConfig(
  bar: WaybarBar,
  moduleName: string,
): ModuleConfig {
  const raw = bar[moduleName];
  return isRecord(raw) ? raw : {};
}

function moduleModels(bar: WaybarBar, names: string[]): ModuleModel[] {
  return names.map((name) => ({
    name,
    id: moduleDomId(name),
    config: barModuleConfig(bar, name),
  }));
}

export function buildBarModel(bar: WaybarBar): BarModel {
  return {
    name: bar.name,
    position: bar.position,
    height: bar.height,
    margins: {
      top: numberField(bar, "margin-top"),
      right: numberField(bar, "margin-right"),
      bottom: numberField(bar, "margin-bottom"),
      left: numberField(bar, "margin-left"),
    },
    regions: {
      left: moduleModels(bar, bar["modules-left"]),
      center: moduleModels(bar, bar["modules-center"]),
      right: moduleModels(bar, bar["modules-right"]),
    },
  };
}

export function allModules(model: BarModel): ModuleModel[] {
  return [
    ...model.regions.left,
    ...model.regions.center,
    ...model.regions.right,
  ];
}

/**
 * Workspace ids for the simulated session come from the Waybar workspace
 * module's persistent-workspaces map so the bar and state stay in sync.
 */
export function workspaceIdsFromBars(bars: WaybarBar[]): number[] {
  const ids = new Set<number>();
  for (const bar of bars) {
    for (const model of allModules(buildBarModel(bar))) {
      if (model.name !== "hyprland/workspaces") continue;
      const persistent = recordField(model.config, "persistent-workspaces");
      if (!persistent) continue;
      for (const key of Object.keys(persistent)) {
        const id = Number(key);
        if (Number.isInteger(id) && id > 0) ids.add(id);
      }
    }
  }
  return [...ids].sort((a, b) => a - b);
}

/**
 * Space reserved for floating Waybar bars plus Hyprland's outer gap.
 * Top/bottom bars consume their margin and height before gaps_out is added.
 */
export function frameInsets(bars: WaybarBar[], gapsOut: number): FrameInsets {
  let top = gapsOut;
  let bottom = gapsOut;
  for (const bar of bars) {
    const margins = {
      top: numberField(bar, "margin-top"),
      bottom: numberField(bar, "margin-bottom"),
    };
    if (bar.position === "top") top += margins.top + bar.height;
    else if (bar.position === "bottom") bottom += margins.bottom + bar.height;
  }
  return { top, right: gapsOut, bottom, left: gapsOut };
}
