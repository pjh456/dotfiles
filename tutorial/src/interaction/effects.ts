import type { BindingAction } from "../data/types";

export type DesktopEffect =
  | { type: "volume-up" }
  | { type: "volume-down" }
  | { type: "toggle-mute" }
  | { type: "brightness-up" }
  | { type: "brightness-down" }
  | { type: "switch-workspace"; workspace: number }
  | { type: "move-window"; workspace: number }
  | { type: "toggle-dnd" };

const DOTCTL_OSD =
  /(?:^|[\s/])dotctl\s+osd\s+(volume|brightness)\s+(up|down|mute)\b/;
const SWAYNC_TOGGLE = /(?:^|[\s/])swaync-client\s+-t(?:\s|$)/;

function workspaceArg(action: BindingAction): number | null {
  const args = action.args;
  if (!args || typeof args !== "object" || Array.isArray(args)) return null;
  const workspace = args.workspace;
  if (typeof workspace !== "number" || !Number.isInteger(workspace)) {
    return null;
  }
  return workspace;
}

/**
 * Map a bundle action onto the simulated desktop state. Matching is done on
 * the action payload, never on a key combination or binding title.
 */
export function resolveDesktopEffect(
  action: BindingAction,
): DesktopEffect | null {
  if (action.type === "exec" && typeof action.cmd === "string") {
    const osd = DOTCTL_OSD.exec(action.cmd);
    if (osd) {
      const [, kind, direction] = osd;
      if (kind === "volume") {
        if (direction === "up") return { type: "volume-up" };
        if (direction === "down") return { type: "volume-down" };
        if (direction === "mute") return { type: "toggle-mute" };
      }
      if (kind === "brightness") {
        if (direction === "up") return { type: "brightness-up" };
        if (direction === "down") return { type: "brightness-down" };
      }
    }
    if (SWAYNC_TOGGLE.test(action.cmd)) {
      return { type: "toggle-dnd" };
    }
    return null;
  }

  if (action.type === "dsp") {
    if (action.path === "focus") {
      const workspace = workspaceArg(action);
      return workspace === null ? null : { type: "switch-workspace", workspace };
    }
    if (action.path === "window.move") {
      const workspace = workspaceArg(action);
      return workspace === null ? null : { type: "move-window", workspace };
    }
  }

  return null;
}

export interface DesktopEffectSink {
  volumeUp(): void;
  volumeDown(): void;
  toggleMute(): void;
  brightnessUp(): void;
  brightnessDown(): void;
  switchWorkspace(id: number): void;
  moveWindowToWorkspace(id: number): void;
  toggleDnd(): void;
}

export function applyDesktopEffect(
  sink: DesktopEffectSink,
  effect: DesktopEffect,
): void {
  switch (effect.type) {
    case "volume-up":
      sink.volumeUp();
      break;
    case "volume-down":
      sink.volumeDown();
      break;
    case "toggle-mute":
      sink.toggleMute();
      break;
    case "brightness-up":
      sink.brightnessUp();
      break;
    case "brightness-down":
      sink.brightnessDown();
      break;
    case "switch-workspace":
      sink.switchWorkspace(effect.workspace);
      break;
    case "move-window":
      sink.moveWindowToWorkspace(effect.workspace);
      break;
    case "toggle-dnd":
      sink.toggleDnd();
      break;
  }
}
