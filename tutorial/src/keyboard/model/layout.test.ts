import { describe, expect, test } from "bun:test";
import { bundle } from "../../data/bundle";
import {
  BOARD_COLUMNS,
  BOARD_KEYS,
  BOARD_KEY_COUNT,
  BOARD_ROWS,
  KEYBOARD_DECOR,
  keyCenterUnits,
  keyRect,
  keyboardDecorLayout,
  layoutWidth,
  type KeyDef,
} from "./layout";
import {
  ALL_KEYS,
  getKeysByToken,
  keyIdForCode,
  keyIdForToken,
  keyIdsForToken,
  normalizeToken,
  parseBindingKeys,
  resolveKeyCode,
  resolveKeyIds,
  tokenForKeyCode,
  tokenForKeyId,
} from "./tokens";

function assertNoOverlap(keys: readonly KeyDef[]) {
  const rects = keys.map((key) => ({ key, rect: keyRect(key) }));
  for (let i = 0; i < rects.length; i += 1) {
    for (let j = i + 1; j < rects.length; j += 1) {
      const a = rects[i]!.rect;
      const b = rects[j]!.rect;
      const overlapX = a.left < b.right - 1e-9 && b.left < a.right - 1e-9;
      const overlapY = a.top < b.bottom - 1e-9 && b.top < a.bottom - 1e-9;
      expect(
        overlapX && overlapY,
        `${rects[i]!.key.id} overlaps ${rects[j]!.key.id}`,
      ).toBe(false);
    }
  }
}

describe("keyboard layout", () => {
  test("models the 80-key 16u x 6u 75% board with no media strip", () => {
    expect(BOARD_KEYS).toHaveLength(BOARD_KEY_COUNT);
    expect(BOARD_KEY_COUNT).toBe(80);
    expect(ALL_KEYS).toHaveLength(BOARD_KEY_COUNT);
    expect(ALL_KEYS.every((key) => !key.id.startsWith("media-"))).toBe(true);
    expect(layoutWidth(BOARD_KEYS)).toBe(BOARD_COLUMNS);
    expect(BOARD_COLUMNS).toBe(16);
    expect(BOARD_ROWS).toBe(6);
  });

  test("declares the photo's key widths and right-side layout", () => {
    const byId = new Map(BOARD_KEYS.map((key) => [key.id, key]));
    const width = (id: string) => byId.get(id)?.width;
    expect(width("space")).toBe(6.25);
    expect(width("backspace")).toBe(2);
    expect(width("tab")).toBe(1.5);
    expect(width("backslash")).toBe(1.5);
    expect(width("caps-lock")).toBe(1.75);
    expect(width("return")).toBe(2.25);
    expect(width("shift-left")).toBe(2.25);
    expect(width("shift-right")).toBe(1.75);
    expect(width("ctrl-left")).toBe(1.25);
    expect(width("super-left")).toBe(1.25);
    expect(width("alt-left")).toBe(1.25);
    expect(width("alt-right")).toBe(1);
    expect(width("fn")).toBe(1);
    expect(width("ctrl-right")).toBe(1);
    expect(byId.get("space")?.role).toBe("accent");
    expect(byId.get("return")?.role).toBe("accent");
    expect(byId.get("escape")?.role).toBe("accent");
    expect(byId.get("arrow-up")?.role).toBe("accent");
    expect(byId.get("f5")?.role).toBe("mod");
    expect(byId.get("f1")?.role).toBe("alpha");
    expect(byId.get("f9")?.role).toBe("alpha");
    expect(byId.get("home")?.x).toBe(15);
    expect(byId.get("end")?.row).toBe(2);
    expect(byId.get("arrow-up")?.x).toBe(14);
    expect(byId.get("arrow-down")?.x).toBe(14);
    expect(byId.get("arrow-down")?.row).toBe(5);
    expect(byId.get("super-left")?.legend).toBe("Super");
    // Every physical key has a legend or an icon, except the blank spacebar.
    for (const key of BOARD_KEYS) {
      if (key.id === "space") {
        expect(key.legendStyle).toBe("none");
      } else {
        expect(Boolean(key.legend || key.icon)).toBe(true);
      }
    }
  });

  test("has unique ids and only shared-modifier tokens repeat", () => {
    const ids = ALL_KEYS.map((key) => key.id);
    expect(new Set(ids).size).toBe(ids.length);

    const tokens = ALL_KEYS.map((key) => normalizeToken(key.token));
    const counts = new Map<string, number>();
    for (const token of tokens) counts.set(token, (counts.get(token) ?? 0) + 1);
    for (const [token, count] of counts) {
      if (["SHIFT", "CTRL", "ALT"].includes(token)) {
        expect(count, token).toBe(2);
      } else if (token === "SUPER") {
        expect(count, token).toBe(1);
      } else {
        expect(count, token).toBe(1);
      }
    }
    for (const token of ["SHIFT", "CTRL", "ALT"]) {
      expect(keyIdsForToken(token)).toHaveLength(2);
    }
    expect(keyIdsForToken("SUPER")).toHaveLength(1);
  });

  test("keys stay in bounds and never overlap", () => {
    assertNoOverlap(BOARD_KEYS);
    for (const key of BOARD_KEYS) {
      expect(key.x).toBeGreaterThanOrEqual(0);
      expect(key.x + key.width).toBeLessThanOrEqual(BOARD_COLUMNS + 1e-9);
      expect(key.row).toBeGreaterThanOrEqual(0);
      expect(key.row + 1).toBeLessThanOrEqual(BOARD_ROWS);
    }

    // Rows fill the 16u width except for the knob cell (row 0) and the
    // right-column badge cell (rows 3 and 4). The F row also has 3 gaps.
    for (let row = 0; row < BOARD_ROWS; row += 1) {
      const sum = BOARD_KEYS.filter((key) => key.row === row).reduce(
        (total, key) => total + key.width,
        0,
      );
      const expected = row === 0 ? 14 : row === 3 || row === 4 ? 15 : 16;
      expect(sum).toBe(expected);
    }
  });

  test("derives centred coordinates and decorative pieces", () => {
    const escape = BOARD_KEYS.find((key) => key.id === "escape")!;
    expect(keyCenterUnits(escape)).toEqual({ x: 0.5, z: -2.5 });
    const right = BOARD_KEYS.find((key) => key.id === "arrow-right")!;
    expect(keyCenterUnits(right)).toEqual({ x: 15.5, z: 2.5 });

    const decor = keyboardDecorLayout();
    expect(decor.knob.x).toBe(7.5);
    expect(decor.knob.z).toBe(-2.5);
    expect(decor.badge.x).toBe(7.5);
    expect(decor.badge.z).toBe(1);
    expect(decor.boardWidth).toBeCloseTo(
      BOARD_COLUMNS +
        KEYBOARD_DECOR.case.marginLeft +
        KEYBOARD_DECOR.case.marginRight,
    );
  });

  test("every non-media binding token resolves to a visible key", () => {
    const mediaTokens = new Set([
      "XF86AudioRaiseVolume",
      "XF86AudioLowerVolume",
      "XF86AudioMute",
      "XF86MonBrightnessUp",
      "XF86MonBrightnessDown",
    ]);
    const tokens = new Set<string>();
    for (const binding of bundle.bindings.bindings) {
      for (const token of parseBindingKeys(binding.keys)) tokens.add(token);
    }
    for (const submap of Object.values(bundle.bindings.submaps)) {
      for (const binding of submap.bindings) {
        for (const token of parseBindingKeys(binding.keys)) tokens.add(token);
      }
    }

    // Sanity-check the expected binding vocabulary from bindings.lua.
    for (const expected of [
      "SUPER",
      "SHIFT",
      "CTRL",
      "ALT",
      "Return",
      "Space",
      "Escape",
      "Left",
      "Right",
      "Up",
      "Down",
      ".",
      "F",
      "F5",
      "Q",
      "V",
      "W",
      "N",
      "R",
      "L",
      "Tab",
      "1",
      "2",
      "3",
      "4",
      "5",
      "XF86AudioRaiseVolume",
      "XF86AudioLowerVolume",
      "XF86AudioMute",
      "XF86MonBrightnessUp",
      "XF86MonBrightnessDown",
    ]) {
      expect(tokens.has(expected), expected).toBe(true);
    }
    expect(tokens.size).toBeGreaterThan(25);

    for (const token of tokens) {
      if (mediaTokens.has(token)) {
        // Media bindings stay config-driven but have no visual keycap.
        expect(getKeysByToken(token)).toEqual([]);
        expect(resolveKeyIds(token)).toEqual([]);
        continue;
      }
      const resolved = getKeysByToken(token);
      expect(resolved.length, token).toBeGreaterThan(0);
      for (const key of resolved) {
        expect(tokenForKeyId(key.id), token).toBe(token);
      }
    }
    for (const mediaToken of mediaTokens) {
      expect(tokens.has(mediaToken), mediaToken).toBe(true);
    }
  });
});

describe("key token mapping", () => {
  test("round-trips ids and tokens and maps modifier sides", () => {
    for (const key of ALL_KEYS) {
      const token = tokenForKeyId(key.id);
      expect(token).toBe(normalizeToken(key.token));
      expect(keyIdsForToken(token!)).toContain(key.id);
    }
    expect(keyIdsForToken("SHIFT")).toEqual(["shift-left", "shift-right"]);
    expect(keyIdsForToken("CTRL")).toEqual(["ctrl-left", "ctrl-right"]);
    expect(keyIdsForToken("ALT")).toEqual(["alt-left", "alt-right"]);
    expect(keyIdsForToken("SUPER")).toEqual(["super-left"]);
    expect(keyIdForToken("Shift")).toBe("shift-left");
    expect(keyIdForToken("super")).toBe("super-left");
    expect(keyIdForToken("Escape")).toBe("escape");
    expect(keyIdForToken("Return")).toBe("return");
    expect(keyIdForToken("XF86AudioMute")).toBeUndefined();
    expect(keyIdsForToken("XF86AudioMute")).toEqual([]);
    // Media keys still resolve from physical DOM codes without a keycap.
    expect(resolveKeyCode("AudioVolumeMute")).toEqual({
      keyId: "media-mute",
      token: "XF86AudioMute",
    });

    expect(normalizeToken("Ctrl")).toBe("CTRL");
    expect(normalizeToken("Alt")).toBe("ALT");
    expect(normalizeToken("Shift")).toBe("SHIFT");
    expect(parseBindingKeys("SUPER + Shift + 1")).toEqual([
      "SUPER",
      "SHIFT",
      "1",
    ]);
    expect(parseBindingKeys("Ctrl + Alt + A")).toEqual(["CTRL", "ALT", "A"]);
  });

  test("maps DOM keyboard codes for Phase 6 capture", () => {
    expect(resolveKeyCode("KeyQ")).toEqual({ keyId: "key-q", token: "Q" });
    expect(resolveKeyCode("Digit1")).toEqual({
      keyId: "digit-1",
      token: "1",
    });
    expect(resolveKeyCode("Period")).toEqual({
      keyId: "period",
      token: ".",
    });
    expect(resolveKeyCode("Enter")).toEqual({
      keyId: "return",
      token: "Return",
    });
    expect(resolveKeyCode("ShiftLeft")).toEqual({
      keyId: "shift-left",
      token: "SHIFT",
    });
    expect(resolveKeyCode("ShiftRight")).toEqual({
      keyId: "shift-right",
      token: "SHIFT",
    });
    expect(resolveKeyCode("MetaLeft")).toEqual({
      keyId: "super-left",
      token: "SUPER",
    });
    expect(resolveKeyCode("AltRight")).toEqual({
      keyId: "alt-right",
      token: "ALT",
    });
    expect(resolveKeyCode("AudioVolumeUp")).toEqual({
      keyId: "media-volume-up",
      token: "XF86AudioRaiseVolume",
    });
    expect(resolveKeyCode("BrightnessDown")).toEqual({
      keyId: "media-brightness-down",
      token: "XF86MonBrightnessDown",
    });
    expect(keyIdForCode("F5")).toBe("f5");
    expect(tokenForKeyCode("Escape")).toBe("Escape");
    expect(resolveKeyCode("KeyDoesNotExist")).toBeUndefined();
    for (const code of [
      "KeyA",
      "ShiftLeft",
      "ControlRight",
      "ArrowLeft",
      "AudioVolumeMute",
    ]) {
      const resolved = resolveKeyCode(code);
      expect(resolved).toBeDefined();
      expect(tokenForKeyId(resolved!.keyId)).toBe(resolved!.token);
    }
  });
});
