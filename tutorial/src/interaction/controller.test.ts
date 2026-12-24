import { describe, expect, test } from "bun:test";
import { bundle } from "../data/bundle";
import { InteractionController } from "./controller";
import { buildBindingModel } from "./model";

const model = buildBindingModel(bundle.bindings);

function create() {
  const effects: string[] = [];
  const controller = new InteractionController(model, (binding) => {
    effects.push(binding.keys);
  });
  return { controller, effects };
}

function bindingByKeys(keys: string) {
  const binding = model.global.find((item) => item.keys === keys);
  if (!binding) throw new Error(`missing binding: ${keys}`);
  return binding;
}

describe("interaction controller", () => {
  test("tracks physical modifier sides while matching canonical tokens", () => {
    const { controller } = create();
    controller.keyDown("ShiftLeft");
    expect(controller.getSnapshot().heldTokens).toEqual(new Set(["SHIFT"]));
    expect(controller.getSnapshot().pressedTokens).toEqual(
      new Set(["shift-left"]),
    );

    controller.keyDown("ShiftRight");
    expect(controller.getSnapshot().pressedTokens).toEqual(
      new Set(["shift-left", "shift-right"]),
    );
    controller.keyUp("ShiftLeft");
    expect(controller.getSnapshot().pressedTokens).toEqual(
      new Set(["shift-right"]),
    );
    controller.keyUp("ShiftRight");
    expect(controller.getSnapshot().heldTokens.size).toBe(0);
  });

  test("triggers Super+1 and Super+Shift+1 as distinct exact combos", () => {
    const { controller, effects } = create();
    controller.keyDown("MetaLeft");
    controller.keyDown("Digit1");
    expect(controller.getSnapshot().overlay?.keys).toBe("SUPER + 1");
    expect(effects).toEqual(["SUPER + 1"]);

    controller.keyUp("Digit1");
    controller.keyUp("MetaLeft");
    controller.closeOverlay();
    expect(controller.getSnapshot().overlay).toBeNull();

    controller.keyDown("MetaLeft");
    controller.keyDown("ShiftLeft");
    controller.keyDown("Digit1");
    expect(controller.getSnapshot().overlay?.keys).toBe("SUPER + Shift + 1");
    expect(effects).toEqual(["SUPER + 1", "SUPER + Shift + 1"]);
  });

  test("ignores unmapped codes and duplicate keydowns", () => {
    const { controller, effects } = create();
    expect(controller.keyDown("Nope")).toEqual({ type: "ignored" });
    controller.keyDown("Digit1");
    expect(controller.keyDown("Digit1")).toEqual({ type: "ignored" });
    expect(effects).toEqual([]);
    controller.keyUp("Digit1");
    expect(controller.getSnapshot().pressedTokens.size).toBe(0);
  });

  test("clicks on modifier keycaps toggle sticky locks on the clicked side", () => {
    const { controller } = create();
    expect(controller.pointerDown("SUPER")).toEqual({
      type: "toggled",
      modifier: "SUPER",
      locked: true,
    });
    expect(controller.getSnapshot().heldTokens).toEqual(new Set(["SUPER"]));
    expect(controller.getSnapshot().pressedTokens).toEqual(
      new Set(["super-left"]),
    );
    // The pointer release must not clear the lock.
    controller.pointerUp("SUPER");
    expect(controller.getSnapshot().stickyModifiers).toEqual(
      new Set(["SUPER"]),
    );

    expect(controller.pointerDown("SUPER")).toEqual({
      type: "toggled",
      modifier: "SUPER",
      locked: false,
    });
    expect(controller.getSnapshot().heldTokens.size).toBe(0);
    expect(controller.getSnapshot().pressedTokens.size).toBe(0);
  });

  test("sticky modifier locks highlight only the clicked side and switch sides", () => {
    const { controller, effects } = create();
    expect(controller.pointerDown("SHIFT", "shift-right")).toEqual({
      type: "toggled",
      modifier: "SHIFT",
      locked: true,
    });
    expect(controller.getSnapshot().pressedTokens).toEqual(
      new Set(["shift-right"]),
    );
    expect(controller.getSnapshot().heldTokens).toEqual(new Set(["SHIFT"]));
    expect(controller.getSnapshot().stickyModifiers).toEqual(
      new Set(["SHIFT"]),
    );

    // Clicking the other side moves the single sticky lock to that side.
    expect(controller.pointerDown("SHIFT", "shift-left")).toEqual({
      type: "toggled",
      modifier: "SHIFT",
      locked: true,
    });
    expect(controller.getSnapshot().pressedTokens).toEqual(
      new Set(["shift-left"]),
    );
    expect(controller.getSnapshot().stickyModifiers).toEqual(
      new Set(["SHIFT"]),
    );

    // Matching stays canonical, so a shortcut still sees SHIFT.
    controller.pointerDown("SUPER", "super-left");
    expect(controller.pointerDown("1", "digit-1")).toEqual({
      type: "triggered",
      binding: bindingByKeys("SUPER + Shift + 1"),
    });
    expect(effects).toEqual(["SUPER + Shift + 1"]);
    expect(controller.getSnapshot().pressedTokens).toEqual(
      new Set(["super-left", "shift-left", "digit-1"]),
    );
    controller.pointerUp("1", "digit-1");
    controller.closeOverlay();
    controller.pointerDown("SUPER", "super-left");

    // Clicking either side toggles the one lock off without leaking tokens.
    expect(controller.pointerDown("SHIFT", "shift-right")).toEqual({
      type: "toggled",
      modifier: "SHIFT",
      locked: true,
    });
    expect(controller.pointerDown("SHIFT", "shift-right")).toEqual({
      type: "toggled",
      modifier: "SHIFT",
      locked: false,
    });
    const snapshot = controller.getSnapshot();
    expect(snapshot.pressedTokens.size).toBe(0);
    expect(snapshot.heldTokens.size).toBe(0);
    expect(snapshot.stickyModifiers.size).toBe(0);

    // Mismatched key ids fall back to the token's primary physical key.
    expect(controller.pointerDown("SHIFT", "alt-left")).toEqual({
      type: "toggled",
      modifier: "SHIFT",
      locked: true,
    });
    expect(controller.getSnapshot().pressedTokens).toEqual(
      new Set(["shift-left"]),
    );
    controller.pointerDown("SHIFT", "shift-left");
  });

  test("a sticky lock unions with physical modifiers and survives keyup", () => {
    const { controller } = create();
    controller.pointerDown("SUPER", "super-left");
    controller.keyDown("MetaLeft");
    controller.keyUp("MetaLeft");
    expect(controller.getSnapshot().heldTokens).toEqual(new Set(["SUPER"]));
    expect(controller.getSnapshot().stickyModifiers).toEqual(
      new Set(["SUPER"]),
    );

    controller.keyDown("MetaLeft");
    // The lock and the physical press share one key id, so it appears once.
    expect([...controller.getSnapshot().pressedTokens]).toEqual([
      "super-left",
    ]);
  });

  test("pointer taps trigger combos once and media codes trigger hidden bindings", () => {
    const { controller, effects } = create();
    controller.pointerDown("SUPER");
    expect(controller.pointerDown("Return")).toEqual({
      type: "triggered",
      binding: bindingByKeys("SUPER + Return"),
    });
    expect(controller.getSnapshot().overlay?.title.zh).toBe("终端");
    // Repeating the tap while the card is open is ignored.
    expect(controller.pointerDown("Return")).toEqual({ type: "ignored" });
    controller.pointerUp("Return");
    expect(controller.getSnapshot().overlay?.keys).toBe("SUPER + Return");
    controller.closeOverlay();
    controller.pointerUp("SUPER");
    // The sticky Super lock survives closing until clicked again.
    expect(controller.pointerDown("SUPER")).toEqual({
      type: "toggled",
      modifier: "SUPER",
      locked: false,
    });
    controller.pointerUp("SUPER");
    // Media tokens have no visual keycap, so pointer taps are ignored.
    expect(controller.pointerDown("XF86AudioRaiseVolume")).toEqual({
      type: "ignored",
    });
    // Physical media key codes still trigger the hidden binding path.
    expect(controller.keyDown("AudioVolumeUp")).toEqual({
      type: "triggered",
      binding: bindingByKeys("XF86AudioRaiseVolume"),
    });
    expect(effects).toEqual(["SUPER + Return", "XF86AudioRaiseVolume"]);
    controller.keyUp("AudioVolumeUp");
  });

  test("Enter closes the card and consumes the closing press until keyup", () => {
    const { controller, effects } = create();
    controller.pointerDown("SUPER");
    controller.keyDown("Enter");
    expect(controller.getSnapshot().overlay?.keys).toBe("SUPER + Return");
    controller.keyUp("Enter");

    expect(controller.keyDown("Enter")).toEqual({ type: "closed" });
    expect(controller.getSnapshot().overlay).toBeNull();
    // Close keeps the sticky modifier lock.
    expect(controller.getSnapshot().stickyModifiers).toEqual(
      new Set(["SUPER"]),
    );
    // Auto-repeat and a duplicate event without keyup cannot reopen.
    expect(controller.keyDown("Enter", { repeat: true })).toEqual({
      type: "ignored",
    });
    expect(controller.getSnapshot().overlay).toBeNull();
    expect(controller.keyDown("Enter")).toEqual({ type: "ignored" });
    expect(controller.getSnapshot().overlay).toBeNull();

    // A fresh press cycle reopens normally.
    controller.keyUp("Enter");
    expect(controller.keyDown("Enter")).toEqual({
      type: "triggered",
      binding: bindingByKeys("SUPER + Return"),
    });
    expect(effects).toEqual(["SUPER + Return", "SUPER + Return"]);
  });

  test("closing with OK keeps sticky locks and clears transient presses", () => {
    const { controller } = create();
    controller.pointerDown("SUPER");
    controller.keyDown("Enter");
    controller.keyDown("KeyQ");
    expect(controller.getSnapshot().overlay?.keys).toBe("SUPER + Return");
    controller.closeOverlay();
    expect(controller.getSnapshot().overlay).toBeNull();
    expect(controller.getSnapshot().stickyModifiers).toEqual(
      new Set(["SUPER"]),
    );
    expect(controller.getSnapshot().pressedTokens).toEqual(
      new Set(["super-left"]),
    );
    expect(controller.getSnapshot().heldTokens).toEqual(new Set(["SUPER"]));
  });

  test("overlay is modal: other triggers and actions are ignored", () => {
    const { controller, effects } = create();
    controller.pointerDown("SUPER");
    controller.keyDown("Enter");
    const overlayId = controller.getSnapshot().overlay?.id;

    expect(controller.keyDown("Digit1")).toEqual({ type: "ignored" });
    expect(controller.keyDown("Escape")).toEqual({ type: "ignored" });
    expect(controller.pointerDown("KeyQ")).toEqual({ type: "ignored" });
    // Modifier clicks are ignored too while the card is open.
    expect(controller.pointerDown("ALT")).toEqual({ type: "ignored" });
    expect(controller.getSnapshot().overlay?.id).toBe(overlayId);
    expect(effects).toEqual(["SUPER + Return"]);

    controller.closeOverlay();
    expect(controller.keyDown("Digit1", { repeat: false })).toEqual({
      type: "triggered",
      binding: bindingByKeys("SUPER + 1"),
    });
    expect(controller.keyUp).toBeDefined();
    controller.keyUp("Digit1");
    expect(effects).toEqual(["SUPER + Return", "SUPER + 1"]);
  });

  test("repeating media keys fire effects without reopening the card", () => {
    const { controller, effects } = create();
    controller.keyDown("AudioVolumeUp");
    const overlay = controller.getSnapshot().overlay;
    expect(overlay?.keys).toBe("XF86AudioRaiseVolume");
    expect(effects).toEqual(["XF86AudioRaiseVolume"]);

    expect(controller.keyDown("AudioVolumeUp", { repeat: true })).toEqual({
      type: "repeat",
      binding: bindingByKeys("XF86AudioRaiseVolume"),
    });
    expect(controller.keyDown("AudioVolumeUp", { repeat: true })).toEqual({
      type: "repeat",
      binding: bindingByKeys("XF86AudioRaiseVolume"),
    });
    expect(effects).toEqual([
      "XF86AudioRaiseVolume",
      "XF86AudioRaiseVolume",
      "XF86AudioRaiseVolume",
    ]);
    expect(controller.getSnapshot().overlay).toBe(overlay);
  });

  test("non-repeating bindings ignore repeat keydowns", () => {
    const { controller, effects } = create();
    controller.keyDown("MetaLeft");
    controller.keyDown("Enter");
    controller.keyUp("Enter");
    // Overlay is open; repeats of Enter are ignored, not repeated actions.
    expect(controller.keyDown("Enter", { repeat: true })).toEqual({
      type: "ignored",
    });
    expect(effects).toEqual(["SUPER + Return"]);
  });

  test("repeating media keys stop after the card closes and keys are consumed", () => {
    const { controller, effects } = create();
    controller.keyDown("AudioVolumeUp");
    controller.closeOverlay();
    controller.keyDown("AudioVolumeUp", { repeat: true });
    expect(effects).toEqual(["XF86AudioRaiseVolume"]);
  });

  test("submap transitions: resize arrows, reset by Escape/Super+R", () => {
    const { controller, effects } = create();
    controller.keyDown("MetaLeft");
    controller.keyDown("KeyR");
    expect(controller.getSnapshot().overlay?.keys).toBe("SUPER + R");
    expect(controller.getSnapshot().activeSubmap).toBe("resize");
    controller.keyUp("KeyR");
    controller.keyUp("MetaLeft");
    expect(controller.keyDown("Enter")).toEqual({ type: "closed" });
    controller.keyUp("Enter");

    expect(controller.getSnapshot().activeSubmap).toBe("resize");
    expect([...controller.getSnapshot().hints].sort()).toEqual([
      "Down",
      "Escape",
      "Left",
      "Right",
      "Up",
    ]);

    controller.keyDown("ArrowLeft");
    expect(controller.getSnapshot().overlay?.keys).toBe("Left");
    expect(controller.getSnapshot().overlay?.title.zh).toBe("向左缩放");
    controller.keyUp("ArrowLeft");
    controller.closeOverlay();

    controller.keyDown("Escape");
    expect(controller.getSnapshot().activeSubmap).toBeNull();
    expect(controller.getSnapshot().overlay?.title.zh).toBe("退出缩放模式");
    controller.keyUp("Escape");
    controller.closeOverlay();
    expect(controller.getSnapshot().hints.size).toBe(0);

    // Sticky Super enters resize mode; that lock is consumed by the submap
    // transition so arrows and Escape breathe once the card closes.
    controller.pointerDown("SUPER");
    controller.keyDown("KeyR");
    expect(controller.getSnapshot().activeSubmap).toBe("resize");
    expect(controller.getSnapshot().stickyModifiers.size).toBe(0);
    controller.keyUp("KeyR");
    expect(controller.keyDown("Enter")).toEqual({ type: "closed" });
    controller.keyUp("Enter");
    expect(controller.getSnapshot().activeSubmap).toBe("resize");
    expect(controller.getSnapshot().stickyModifiers.size).toBe(0);
    expect(controller.getSnapshot().heldTokens.size).toBe(0);
    expect([...controller.getSnapshot().hints].sort()).toEqual([
      "Down",
      "Escape",
      "Left",
      "Right",
      "Up",
    ]);

    // A fresh sticky Super resets the submap with R and keeps its lock.
    controller.pointerDown("SUPER");
    controller.keyDown("KeyR");
    expect(controller.getSnapshot().activeSubmap).toBeNull();
    expect(controller.getSnapshot().overlay?.keys).toBe("SUPER + R");
    controller.keyUp("KeyR");
    controller.closeOverlay();
    expect(controller.getSnapshot().stickyModifiers).toEqual(
      new Set(["SUPER"]),
    );
    controller.pointerDown("SUPER");
    expect(controller.getSnapshot().stickyModifiers.size).toBe(0);
    expect(effects.length).toBeGreaterThanOrEqual(5);
  });

  test("sticky Super + R + Enter leaves resize submap hints reachable", () => {
    const { controller } = create();
    controller.pointerDown("SUPER", "super-left");
    controller.pointerUp("SUPER");
    controller.keyDown("KeyR");
    expect(controller.getSnapshot().overlay?.keys).toBe("SUPER + R");
    controller.keyUp("KeyR");
    controller.keyDown("Enter");
    controller.keyUp("Enter");

    expect(controller.getSnapshot().overlay).toBeNull();
    expect(controller.getSnapshot().activeSubmap).toBe("resize");
    expect(controller.getSnapshot().stickyModifiers.size).toBe(0);
    expect([...controller.getSnapshot().hints].sort()).toEqual([
      "Down",
      "Escape",
      "Left",
      "Right",
      "Up",
    ]);
  });

  test("blur clears physical, pointer, sticky and suppressed state", () => {
    const { controller } = create();
    controller.pointerDown("SUPER");
    controller.keyDown("MetaLeft");
    controller.keyDown("Enter");
    controller.closeOverlay();
    controller.clearAll();
    const snapshot = controller.getSnapshot();
    expect(snapshot.heldTokens.size).toBe(0);
    expect(snapshot.pressedTokens.size).toBe(0);
    expect(snapshot.stickyModifiers.size).toBe(0);
    expect(snapshot.hints.size).toBe(0);
    // No stuck suppression after blur.
    controller.keyDown("Enter");
    expect(controller.getSnapshot().pressedTokens.has("return")).toBe(true);
  });

  test("publishes immutable snapshots and notifies subscribers", () => {
    const { controller } = create();
    let calls = 0;
    const unsubscribe = controller.subscribe(() => {
      calls += 1;
    });
    const first = controller.getSnapshot();
    controller.keyDown("ShiftLeft");
    expect(calls).toBe(1);
    expect(controller.getSnapshot()).not.toBe(first);
    unsubscribe();
    controller.keyUp("ShiftLeft");
    expect(calls).toBe(1);
  });
});
