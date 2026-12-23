import type { DesktopBundle, LocalizedText } from "./types";

export interface SubmapSummary {
  id: string;
  title: LocalizedText;
  bindingCount: number;
}

export interface BarSummary {
  name: string;
  position: string;
  height: number;
  modulesLeft: string[];
  modulesCenter: string[];
  modulesRight: string[];
  moduleCount: number;
}

export interface DesktopFacts {
  bindingCount: number;
  submaps: SubmapSummary[];
  bars: BarSummary[];
  layout: string;
  gapsIn: number;
  gapsOut: number;
  rounding: number;
}

export function summarizeDesktop(bundle: DesktopBundle): DesktopFacts {
  const { bindings, appearance, waybar } = bundle;
  return {
    bindingCount: bindings.bindings.length,
    submaps: Object.entries(bindings.submaps).map(([id, submap]) => ({
      id,
      title: submap.title,
      bindingCount: submap.bindings.length,
    })),
    bars: waybar.config.map((bar) => ({
      name: bar.name,
      position: bar.position,
      height: bar.height,
      modulesLeft: [...bar["modules-left"]],
      modulesCenter: [...bar["modules-center"]],
      modulesRight: [...bar["modules-right"]],
      moduleCount:
        bar["modules-left"].length +
        bar["modules-center"].length +
        bar["modules-right"].length,
    })),
    layout: appearance.general.layout,
    gapsIn: appearance.general.gaps_in,
    gapsOut: appearance.general.gaps_out,
    rounding: appearance.decoration.rounding,
  };
}
