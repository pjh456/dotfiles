import { describe, expect, test } from "bun:test";
import { bundle } from "../data/bundle";
import {
  applyDesktopEffect,
  resolveDesktopEffect,
  type DesktopEffect,
  type DesktopEffectSink,
} from "./effects";

function actionForKeys(keys: string) {
  const found = bundle.bindings.bindings.find((binding) => binding.keys === keys);
  if (!found) throw new Error(`missing binding: ${keys}`);
  return found.action;
}

function resizeAction(keys: string) {
  const found = bundle.bindings.submaps.resize!.bindings.find(
    (binding) => binding.keys === keys,
  );
  if (!found) throw new Error(`missing resize binding: ${keys}`);
  return found.action;
}

describe("desktop action effects", () => {
  test("maps dotctl OSD commands to volume and brightness effects", () => {
    expect(resolveDesktopEffect(actionForKeys("XF86AudioRaiseVolume"))).toEqual({
      type: "volume-up",
    });
    expect(resolveDesktopEffect(actionForKeys("XF86AudioLowerVolume"))).toEqual({
      type: "volume-down",
    });
    expect(resolveDesktopEffect(actionForKeys("XF86AudioMute"))).toEqual({
      type: "toggle-mute",
    });
    expect(resolveDesktopEffect(actionForKeys("XF86MonBrightnessUp"))).toEqual({
      type: "brightness-up",
    });
    expect(
      resolveDesktopEffect(actionForKeys("XF86MonBrightnessDown")),
    ).toEqual({ type: "brightness-down" });

    // Surrounding shell operators do not hide the OSD command.
    expect(
      resolveDesktopEffect({
        type: "exec",
        cmd: "~/.local/bin/dotctl osd volume up && notify-send done",
      }),
    ).toEqual({ type: "volume-up" });
  });

  test("maps workspace focus and move DSP actions", () => {
    expect(resolveDesktopEffect(actionForKeys("SUPER + 1"))).toEqual({
      type: "switch-workspace",
      workspace: 1,
    });
    expect(resolveDesktopEffect(actionForKeys("SUPER + 5"))).toEqual({
      type: "switch-workspace",
      workspace: 5,
    });
    expect(resolveDesktopEffect(actionForKeys("SUPER + Shift + 4"))).toEqual({
      type: "move-window",
      workspace: 4,
    });
    expect(
      resolveDesktopEffect({
        type: "dsp",
        path: "focus",
        args: { workspace: "2" },
      }),
    ).toBeNull();
    expect(
      resolveDesktopEffect({ type: "dsp", path: "focus", args: { direction: "left" } }),
    ).toBeNull();
  });

  test("maps the swaync toggle to DND", () => {
    expect(resolveDesktopEffect(actionForKeys("SUPER + N"))).toEqual({
      type: "toggle-dnd",
    });
  });

  test("leaves unrelated bindings without a desktop effect", () => {
    expect(resolveDesktopEffect(actionForKeys("SUPER + Return"))).toBeNull();
    expect(resolveDesktopEffect(actionForKeys("SUPER + ."))).toBeNull();
    expect(resolveDesktopEffect(actionForKeys("SUPER + Q"))).toBeNull();
    expect(resolveDesktopEffect(actionForKeys("SUPER + R"))).toBeNull();
    expect(resolveDesktopEffect(actionForKeys("Alt + Tab"))).toBeNull();
    expect(resolveDesktopEffect(actionForKeys("Ctrl + Alt + A"))).toBeNull();
    expect(resolveDesktopEffect(resizeAction("Left"))).toBeNull();
    expect(resolveDesktopEffect(resizeAction("Escape"))).toBeNull();
  });

  test("applies each effect through the desktop action sink", () => {
    const calls: string[] = [];
    const sink: DesktopEffectSink = {
      volumeUp: () => calls.push("volumeUp"),
      volumeDown: () => calls.push("volumeDown"),
      toggleMute: () => calls.push("toggleMute"),
      brightnessUp: () => calls.push("brightnessUp"),
      brightnessDown: () => calls.push("brightnessDown"),
      switchWorkspace: (id) => calls.push(`switchWorkspace:${id}`),
      moveWindowToWorkspace: (id) => calls.push(`moveWindow:${id}`),
      toggleDnd: () => calls.push("toggleDnd"),
    };

    const effects: DesktopEffect[] = [
      { type: "volume-up" },
      { type: "volume-down" },
      { type: "toggle-mute" },
      { type: "brightness-up" },
      { type: "brightness-down" },
      { type: "switch-workspace", workspace: 3 },
      { type: "move-window", workspace: 4 },
      { type: "toggle-dnd" },
    ];
    for (const effect of effects) applyDesktopEffect(sink, effect);
    expect(calls).toEqual([
      "volumeUp",
      "volumeDown",
      "toggleMute",
      "brightnessUp",
      "brightnessDown",
      "switchWorkspace:3",
      "moveWindow:4",
      "toggleDnd",
    ]);
  });
});
