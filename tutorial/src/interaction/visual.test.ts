import { describe, expect, test } from "bun:test";
import { bundle } from "../data/bundle";
import { hintAccentColor } from "./visual";

describe("hint accent color", () => {
  test("derives an opaque rgb color from the bundle active border", () => {
    expect(hintAccentColor(bundle.appearance)).toBe("rgb(137, 180, 250)");
  });
});
