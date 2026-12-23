import { describe, expect, test } from "bun:test";
import { bundle } from "../data/bundle";
import { computeHints } from "./hints";
import { buildBindingModel } from "./model";

const model = buildBindingModel(bundle.bindings);

function hints(
  held: string[],
  activeSubmap: string | null = null,
  overlayOpen = false,
) {
  return [...computeHints(model, {
    activeSubmap,
    heldTokens: new Set(held),
    overlayOpen,
  })].sort();
}

describe("breathing hints", () => {
  test("stays calm without a modifier or active submap", () => {
    expect(hints([])).toEqual([]);
    // A bare media key (no modifiers) does not make anything breathe.
    expect(hints(["XF86AudioRaiseVolume"])).toEqual([]);
  });

  test("holding Super hints completable keys and missing Shift", () => {
    const superHints = hints(["SUPER"]);
    for (const token of [
      "Return",
      "Q",
      "Space",
      ".",
      "L",
      "V",
      "W",
      "N",
      "F5",
      "F",
      "Left",
      "Right",
      "Up",
      "Down",
      "1",
      "2",
      "3",
      "4",
      "5",
      "R",
      "Escape",
      "SHIFT",
    ]) {
      expect(superHints).toContain(token);
    }
    // Keys from Super+Shift+1..5 are not hinted until Shift is held; only
    // the missing modifier Shift breathes. Shift itself is a modifier hint.
    expect(superHints).not.toContain("SUPER");
    expect(superHints.filter((token) => token === "SHIFT")).toHaveLength(1);
    expect(superHints).toHaveLength(22);
  });

  test("Super+Shift hints only the shifted workspace keys", () => {
    expect(hints(["SUPER", "SHIFT"])).toEqual(["1", "2", "3", "4", "5"]);
  });

  test("Ctrl hints Alt, and Ctrl+Alt hints A", () => {
    expect(hints(["CTRL"])).toEqual(["ALT"]);
    expect(hints(["CTRL", "ALT"])).toEqual(["A"]);
  });

  test("Alt hints Tab and the missing Ctrl for Ctrl+Alt+A", () => {
    expect(hints(["ALT"])).toEqual(["CTRL", "Tab"]);
  });

  test("resize submap hints arrows and Escape without modifiers", () => {
    expect(hints([], "resize")).toEqual([
      "Down",
      "Escape",
      "Left",
      "Right",
      "Up",
    ]);
  });

  test("holding Super in the resize submap hints R", () => {
    expect(hints(["SUPER"], "resize")).toEqual(["R"]);
  });

  test("pauses while an overlay card is open", () => {
    expect(hints(["SUPER"], null, true)).toEqual([]);
    expect(hints([], "resize", true)).toEqual([]);
  });

  test("never hints keys that are already held", () => {
    expect(hints(["CTRL", "ALT", "A"])).toEqual([]);
    expect(hints(["SUPER", "Return"])).not.toContain("Return");
  });
});
