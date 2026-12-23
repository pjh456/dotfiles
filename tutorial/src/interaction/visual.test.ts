import { describe, expect, test } from "bun:test";
import { bundle } from "../data/bundle";
import { hintAccentColor, softenHintColor } from "./visual";

describe("hint accent color", () => {
  test("derives an opaque rgb color from the bundle active border", () => {
    expect(hintAccentColor(bundle.appearance)).toBe("rgb(137, 180, 250)");
  });

  test("softens the accent toward a cool white for the breathing glow", () => {
    expect(softenHintColor("rgb(137, 180, 250)")).toBe("rgb(180, 206, 249)");
    expect(softenHintColor("rgb(137, 180, 250)", 0)).toBe(
      "rgb(137, 180, 250)",
    );
    expect(softenHintColor("rgb(137, 180, 250)", 1)).toBe(
      "rgb(232, 238, 248)",
    );
    expect(softenHintColor("#ffffff")).toBe("#ffffff");
  });
});
