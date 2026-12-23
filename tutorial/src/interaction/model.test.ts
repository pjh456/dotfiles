import { describe, expect, test } from "bun:test";
import { bundle } from "../data/bundle";
import {
  activeBindings,
  buildBindingModel,
  formatBindingLabel,
  formatBindingTokens,
  formatKeyToken,
  matchBinding,
  submapStatusLabel,
} from "./model";

const model = buildBindingModel(bundle.bindings);

function tokens(...items: string[]): Set<string> {
  return new Set(items);
}

describe("binding model", () => {
  test("normalizes all global bindings and the resize submap once", () => {
    expect(model.global).toHaveLength(bundle.bindings.bindings.length);
    expect(model.global).toHaveLength(33);
    expect(Object.keys(model.submaps)).toEqual(["resize"]);
    expect(model.submaps.resize!.bindings).toHaveLength(6);

    const superReturn = model.global.find((b) => b.keys === "SUPER + Return")!;
    expect(superReturn.tokens).toEqual(["SUPER", "Return"]);
    expect(superReturn.modifiers).toEqual(["SUPER"]);
    expect(superReturn.key).toBe("Return");
    expect(superReturn.repeating).toBe(false);

    const superShiftOne = model.global.find(
      (b) => b.keys === "SUPER + Shift + 1",
    )!;
    expect(superShiftOne.tokens).toEqual(["SUPER", "SHIFT", "1"]);
    expect(superShiftOne.modifiers).toEqual(["SUPER", "SHIFT"]);
    expect(superShiftOne.key).toBe("1");

    const media = model.global.find(
      (b) => b.keys === "XF86AudioRaiseVolume",
    )!;
    expect(media.modifiers).toEqual([]);
    expect(media.key).toBe("XF86AudioRaiseVolume");
    expect(media.repeating).toBe(true);

    const reset = model.submaps.resize!.bindings.find(
      (b) => b.keys === "Escape",
    )!;
    expect(reset.key).toBe("Escape");
    expect(reset.scope).toBe("submap");
    expect(reset.submap).toBe("resize");
  });

  test("matches exact held token sets only", () => {
    expect(matchBinding(model, null, tokens("SUPER", "1"))?.keys).toBe(
      "SUPER + 1",
    );
    expect(
      matchBinding(model, null, tokens("SUPER", "SHIFT", "1"))?.keys,
    ).toBe("SUPER + Shift + 1");
    expect(matchBinding(model, null, tokens("ALT", "Tab"))?.keys).toBe(
      "Alt + Tab",
    );
    expect(
      matchBinding(model, null, tokens("CTRL", "ALT", "A"))?.keys,
    ).toBe("Ctrl + Alt + A");
    expect(
      matchBinding(model, null, tokens("XF86AudioRaiseVolume"))?.keys,
    ).toBe("XF86AudioRaiseVolume");

    // Missing or extra modifiers never match.
    expect(matchBinding(model, null, tokens("META", "ALT", "A"))).toBeNull();
    expect(
      matchBinding(model, null, tokens("SUPER", "ALT", "Tab")),
    ).toBeNull();
    expect(
      matchBinding(model, null, tokens("SUPER", "SHIFT", "1", "2")),
    ).toBeNull();
    expect(matchBinding(model, null, tokens("1"))).toBeNull();
    expect(matchBinding(model, null, tokens("SUPER", "A"))).toBeNull();
  });

  test("only submap bindings are matchable while a submap is active", () => {
    expect(
      activeBindings(model, "resize").every((b) => b.scope === "submap"),
    ).toBe(true);
    expect(matchBinding(model, "resize", tokens("Left"))?.title.zh).toBe(
      "向左缩放",
    );
    expect(matchBinding(model, "resize", tokens("SUPER", "R"))?.title.zh).toBe(
      "退出缩放模式",
    );
    expect(matchBinding(model, "resize", tokens("Escape"))?.title.zh).toBe(
      "退出缩放模式",
    );
    // Global bindings are unreachable inside the submap.
    expect(matchBinding(model, "resize", tokens("SUPER", "Return"))).toBeNull();
    expect(
      matchBinding(model, "resize", tokens("XF86AudioRaiseVolume")),
    ).toBeNull();
  });

  test("formats readable labels and submap status from bundle data", () => {
    const superReturn = model.global.find((b) => b.keys === "SUPER + Return")!;
    expect(formatBindingTokens(superReturn)).toEqual(["Super", "Enter"]);
    expect(formatBindingLabel(superReturn)).toBe("Super + Enter");
    expect(formatKeyToken("SHIFT")).toBe("Shift");
    expect(formatKeyToken("Left")).toBe("←");
    expect(formatKeyToken("XF86AudioLowerVolume")).toBe("Volume down");

    const resizeMode = model.global.find(
      (b) => b.keys === "SUPER + R",
    )!;
    expect(formatBindingLabel(resizeMode)).toBe("Super + R");
    expect(submapStatusLabel(model, "resize")).toBe(
      "缩放模式 · Esc 退出",
    );
    expect(submapStatusLabel(model, null)).toBeNull();
    expect(submapStatusLabel(model, "missing")).toBeNull();
  });
});
