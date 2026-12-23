import { describe, expect, test } from "bun:test";
import { exitCapture, isFreshEscape, releaseKeyboardLock } from "./capture";

// DOM fullscreen and navigator.keyboard.lock are not available in bun, so
// these tests cover the predicates and cleanup helpers used by InteractionHud.
describe("keyboard capture", () => {
  test("recognizes only fresh Escape presses", () => {
    expect(
      isFreshEscape({ key: "Escape", code: "Escape", repeat: false }),
    ).toBe(true);
    expect(
      isFreshEscape({ key: "Escape", code: "Escape", repeat: true }),
    ).toBe(false);
    expect(isFreshEscape({ key: "Enter", code: "Enter", repeat: false })).toBe(
      false,
    );
  });

  test("unlocks the keyboard and exits fullscreen when active", async () => {
    let unlocked = 0;
    let exits = 0;
    await exitCapture({
      keyboard: {
        unlock: () => {
          unlocked += 1;
        },
      },
      fullscreen: {
        fullscreenElement: {},
        exitFullscreen: async () => {
          exits += 1;
        },
      },
    });
    expect(unlocked).toBe(1);
    expect(exits).toBe(1);
  });

  test("does not call exitFullscreen when already out of fullscreen", async () => {
    let unlocked = 0;
    let exits = 0;
    await exitCapture({
      keyboard: {
        unlock: () => {
          unlocked += 1;
        },
      },
      fullscreen: {
        fullscreenElement: null,
        exitFullscreen: async () => {
          exits += 1;
        },
      },
    });
    expect(unlocked).toBe(1);
    expect(exits).toBe(0);
  });

  test("swallows unlock and fullscreen exit failures", async () => {
    expect(() =>
      releaseKeyboardLock({
        unlock: () => {
          throw new Error("gone");
        },
      }),
    ).not.toThrow();

    let exits = 0;
    await exitCapture({
      keyboard: {
        unlock: () => {
          throw new Error("gone");
        },
      },
      fullscreen: {
        fullscreenElement: {},
        exitFullscreen: () => {
          exits += 1;
          return Promise.reject(new Error("no fullscreen"));
        },
      },
    });
    expect(exits).toBe(1);
  });
});
