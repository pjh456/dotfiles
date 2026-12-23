import { describe, expect, test } from "bun:test";
import { computeStageScale, STAGE_HEIGHT, STAGE_WIDTH } from "./stage";

describe("logical design stage", () => {
  test("scales the 1600x1000 stage to fit the viewport", () => {
    expect(computeStageScale(STAGE_WIDTH * 2, STAGE_HEIGHT * 2)).toBe(2);
    expect(computeStageScale(800, 1000)).toBe(0.5);
    expect(computeStageScale(1600, 500)).toBe(0.5);
    expect(computeStageScale(0, 0)).toBe(1);
  });
});
