import { describe, expect, test } from "bun:test";
import { BOARD_COLUMNS, BOARD_KEYS, BOARD_ROWS, KEYBOARD_DECOR } from "../model/layout";
import {
  flatBoardMetrics,
  flatKeyRect,
  resolveKeyIdSet,
} from "./flatLayout";

describe("flat keyboard layout mapping", () => {
  test("places every visual keycap inside the key field without overlap", () => {
    const metrics = flatBoardMetrics();
    const rects = BOARD_KEYS.map((key) => ({ key, rect: flatKeyRect(key) }));
    for (const { key, rect } of rects) {
      expect(rect.width, key.id).toBeGreaterThan(0);
      expect(rect.depth, key.id).toBeGreaterThan(0);
      expect(rect.x, key.id).toBeGreaterThanOrEqual(
        metrics.keyField.x - 1e-9,
      );
      expect(rect.y, key.id).toBeGreaterThanOrEqual(
        metrics.keyField.y - 1e-9,
      );
      expect(rect.x + rect.width, key.id).toBeLessThanOrEqual(
        metrics.keyField.x + metrics.keyField.width + 1e-9,
      );
      expect(rect.y + rect.depth, key.id).toBeLessThanOrEqual(
        metrics.keyField.y + metrics.keyField.depth + 1e-9,
      );
    }
    for (let i = 0; i < rects.length; i += 1) {
      for (let j = i + 1; j < rects.length; j += 1) {
        const a = rects[i]!.rect;
        const b = rects[j]!.rect;
        const overlapX = a.x < b.x + b.width - 1e-9 && b.x < a.x + a.width - 1e-9;
        const overlapY =
          a.y < b.y + b.depth - 1e-9 && b.y < a.y + a.depth - 1e-9;
        expect(
          overlapX && overlapY,
          `${rects[i]!.key.id} overlaps ${rects[j]!.key.id}`,
        ).toBe(false);
      }
    }
  });

  test("derives case and viewBox bounds from the shared case margins", () => {
    const metrics = flatBoardMetrics();
    const c = KEYBOARD_DECOR.case;
    expect(metrics.caseRect).toEqual({
      x: -c.marginLeft,
      y: -c.marginBack,
      width: BOARD_COLUMNS + c.marginLeft + c.marginRight,
      depth: BOARD_ROWS + c.marginBack + c.marginFront,
    });
    expect(metrics.caseRect.x).toBeLessThanOrEqual(metrics.keyField.x);
    expect(metrics.caseRect.y).toBeLessThanOrEqual(metrics.keyField.y);
    expect(metrics.viewBox.x).toBeLessThan(metrics.caseRect.x);
    expect(metrics.viewBox.y).toBeLessThan(metrics.caseRect.y);
    expect(metrics.viewBox.x + metrics.viewBox.width).toBeGreaterThan(
      metrics.caseRect.x + metrics.caseRect.width,
    );
    expect(metrics.viewBox.y + metrics.viewBox.depth).toBeGreaterThan(
      metrics.caseRect.y + metrics.caseRect.depth,
    );
  });

  test("resolves visual key ids and drops hidden media tokens", () => {
    expect(
      [...resolveKeyIdSet(new Set(["SUPER", "key-q", "Return"]))].sort(),
    ).toEqual(["key-q", "return", "super-left"]);
    expect(resolveKeyIdSet(new Set(["XF86AudioRaiseVolume"])).size).toBe(0);
    expect(resolveKeyIdSet(undefined).size).toBe(0);
    expect(resolveKeyIdSet(new Set(["SHIFT"]))).toEqual(
      new Set(["shift-left", "shift-right"]),
    );
  });
});
