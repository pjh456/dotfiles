export interface LocalizedText {
  en: string;
  zh: string;
}

export interface BindingAction {
  type: string;
  cmd?: string;
  path?: string;
  name?: string;
  args?: Record<string, unknown> | string;
  [key: string]: unknown;
}

export interface KeyBinding {
  keys: string;
  group: string;
  title: LocalizedText;
  desc: LocalizedText;
  action: BindingAction;
  options: Record<string, unknown>;
}

export interface Submap {
  title: LocalizedText;
  desc: LocalizedText;
  bindings: KeyBinding[];
}

export interface BindingsBundle {
  bindings: KeyBinding[];
  submaps: Record<string, Submap>;
}

export interface GradientBorder {
  angle: number;
  colors: string[];
}

export interface GeneralAppearance {
  border_size: number;
  gaps_in: number;
  gaps_out: number;
  layout: string;
  col: {
    active_border: GradientBorder;
    inactive_border: string;
  };
}

export interface BlurDecoration {
  enabled: boolean;
  size: number;
  passes: number;
  [key: string]: unknown;
}

export interface ShadowDecoration {
  enabled: boolean;
  range: number;
  render_power: number;
  color: string;
  color_inactive: string;
  [key: string]: unknown;
}

export interface DecorationAppearance {
  rounding: number;
  dim_inactive: boolean;
  dim_strength: number;
  blur: BlurDecoration;
  shadow: ShadowDecoration;
}

export interface Appearance {
  general: GeneralAppearance;
  decoration: DecorationAppearance;
}

export interface WaybarBar {
  name: string;
  position: string;
  height: number;
  "modules-left": string[];
  "modules-center": string[];
  "modules-right": string[];
  [key: string]: unknown;
}

export interface WaybarBundle {
  config: WaybarBar[];
  styleCss: string;
}

export interface SwayncBundle {
  styleCss: string;
}

export interface DesktopBundle {
  bindings: BindingsBundle;
  appearance: Appearance;
  waybar: WaybarBundle;
  swaync: SwayncBundle;
}
