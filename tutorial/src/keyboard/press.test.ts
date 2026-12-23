import { describe, expect, test } from "bun:test";
import { BOARD_KEYS, MEDIA_STRIP_KEYS } from "./layout";
import { KeyboardPressStore } from "./press";

const space = BOARD_KEYS.find((key) => key.id === "space")!;
const shiftLeft = BOARD_KEYS.find((key) => key.id === "shift-left")!;
const shiftRight = BOARD_KEYS.find((key) => key.id === "shift-right")!;
const mute = MEDIA_STRIP_KEYS.find((key) => key.token === "XF86AudioMute")!;

describe("keyboard press store", () => {
  test("tracks pointer presses and releases through callbacks", () => {
    const store = new KeyboardPressStore();
    const events: string[] = [];
    let invalidated = 0;
    store.invalidate = () => {
      invalidated += 1;
    };
    store.setCallbacks({
      onKeyPointerDown: (token, keyId) =>
        events.push(`down:${token}:${keyId}`),
      onKeyPointerUp: (token, keyId) => events.push(`up:${token}:${keyId}`),
    });

    store.pointerDown(space, 1);
    expect(store.isPressed("space")).toBe(true);
    expect(events).toEqual(["down:Space:space"]);
    expect(invalidated).toBe(1);

    // Pressing another key with the same pointer releases the previous one.
    store.pointerDown(shiftLeft, 1);
    expect(store.isPressed("space")).toBe(false);
    expect(store.isPressed("shift-left")).toBe(true);
    expect(events).toEqual([
      "down:Space:space",
      "up:Space:space",
      "down:SHIFT:shift-left",
    ]);

    store.pointerUp(1);
    expect(store.isPressed("shift-left")).toBe(false);
    expect(events).toEqual([
      "down:Space:space",
      "up:Space:space",
      "down:SHIFT:shift-left",
      "up:SHIFT:shift-left",
    ]);

    // Unknown pointer ids are harmless.
    store.pointerUp(99);
  });

  test("passes the clicked physical key id for both modifier sides", () => {
    const store = new KeyboardPressStore();
    const events: string[] = [];
    store.setCallbacks({
      onKeyPointerDown: (token, keyId) => events.push(`${token}:${keyId}`),
    });
    store.pointerDown(shiftLeft, 1);
    store.pointerDown(shiftRight, 2);
    expect(events).toEqual(["SHIFT:shift-left", "SHIFT:shift-right"]);
    // Token-only callbacks remain compatible because token stays the first arg.
    const tokens: string[] = [];
    store.setCallbacks({ onKeyPointerDown: (token) => tokens.push(token) });
    store.pointerDown(shiftRight, 3);
    expect(tokens).toEqual(["SHIFT"]);
    store.clearPointers();
  });

  test("clears stuck pointers on blur and handles shared keys", () => {
    const store = new KeyboardPressStore();
    const releases: string[] = [];
    store.setCallbacks({
      onKeyPointerUp: (token) => releases.push(token),
    });
    store.pointerDown(space, 1);
    store.pointerDown(space, 2);
    store.pointerUp(1);
    expect(store.isPressed("space")).toBe(true);
    store.clearPointers();
    expect(store.isPressed("space")).toBe(false);
    expect(releases).toEqual(["Space", "Space"]);
    expect(store.activePointers.size).toBe(0);
  });

  test("supports controlled token sets, including media and both modifier sides", () => {
    const store = new KeyboardPressStore();
    let invalidated = 0;
    store.invalidate = () => {
      invalidated += 1;
    };

    store.setControlled(new Set(["SHIFT", "XF86AudioMute", "key-q"]));
    expect(store.isPressed(shiftLeft.id)).toBe(true);
    expect(store.isPressed(shiftRight.id)).toBe(true);
    expect(store.isPressed(mute.id)).toBe(true);
    expect(store.isPressed("key-q")).toBe(true);
    expect(store.isPressed("space")).toBe(false);
    expect(invalidated).toBe(1);

    // Same contents in a new Set do not wake the render loop again.
    store.setControlled(new Set(["key-q", "SHIFT", "XF86AudioMute"]));
    expect(invalidated).toBe(1);

    store.setControlled(new Set());
    expect(store.isPressed(shiftLeft.id)).toBe(false);
    expect(invalidated).toBe(2);
  });

  test("imperative press/release expands tokens and ignores unknown targets", () => {
    const store = new KeyboardPressStore();
    let invalidated = 0;
    store.invalidate = () => {
      invalidated += 1;
    };

    expect(store.press("SHIFT")).toBe(true);
    expect(store.isPressed(shiftLeft.id)).toBe(true);
    expect(store.isPressed(shiftRight.id)).toBe(true);
    expect(store.press("SHIFT")).toBe(false);
    expect(invalidated).toBe(1);

    expect(store.press("key-q")).toBe(true);
    expect(store.isPressed("key-q")).toBe(true);

    expect(store.press("NotAKey")).toBe(false);
    expect(store.release("NotAKey")).toBe(false);

    expect(store.release("SHIFT")).toBe(true);
    expect(store.isPressed(shiftLeft.id)).toBe(false);
    store.clearImperative();
    expect(store.isPressed("key-q")).toBe(false);
    expect(store.isPressed("space")).toBe(false);
  });
});
