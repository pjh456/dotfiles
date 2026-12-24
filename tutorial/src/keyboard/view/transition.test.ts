import { describe, expect, test } from "bun:test";
import {
  deriveViewLayers,
  finishViewTransition,
  initialViewTransition,
  markThreeReady,
  reconcileViewTransition,
  shouldFallbackOnReadyTimeout,
  shouldReportRenderFailure,
  type ViewTransitionState,
} from "./transition";

function settle(state: ViewTransitionState): ViewTransitionState {
  return finishViewTransition(state);
}

describe("keyboard view transition state machine", () => {
  test("starts in a steady layer with no outgoing layer", () => {
    const flat = initialViewTransition("flat");
    expect(flat).toEqual({ view: "flat", previous: null, pending3d: false });
    expect(deriveViewLayers(flat)).toEqual({
      show3d: false,
      showFlat: true,
      threePhase: "is-exiting",
      flatPhase: "is-steady",
    });

    const three = initialViewTransition("3d");
    expect(deriveViewLayers(three)).toEqual({
      show3d: true,
      showFlat: false,
      threePhase: "is-steady",
      flatPhase: "is-exiting",
    });
  });

  test("leaves steady state untouched when the mode matches", () => {
    const state = initialViewTransition("3d");
    const result = reconcileViewTransition(state, "3d");
    expect(result.state).toBe(state);
    expect(result.startExitTimer).toBe(false);
    const again = reconcileViewTransition(settle(state), "3d");
    expect(again.state).toBe(state);
  });

  test("flat to 3d waits for readiness before starting the transition", () => {
    const flat = initialViewTransition("flat");
    const pending = reconcileViewTransition(flat, "3d");
    expect(pending).toEqual({
      state: { view: "flat", previous: null, pending3d: true },
      startExitTimer: false,
    });
    expect(deriveViewLayers(pending.state)).toEqual({
      show3d: true,
      showFlat: true,
      threePhase: "is-pending",
      flatPhase: "is-steady",
    });

    const ready = markThreeReady(pending.state, "3d");
    expect(ready).toEqual({
      state: { view: "3d", previous: "flat", pending3d: false },
      startExitTimer: true,
    });
    expect(deriveViewLayers(ready!.state)).toEqual({
      show3d: true,
      showFlat: true,
      threePhase: "is-entering",
      flatPhase: "is-exiting",
    });

    const done = settle(ready!.state);
    expect(done).toEqual({ view: "3d", previous: null, pending3d: false });
    expect(deriveViewLayers(done)).toEqual({
      show3d: true,
      showFlat: false,
      threePhase: "is-steady",
      flatPhase: "is-exiting",
    });
  });

  test("3d to flat starts immediately and drops the canvas after the timer", () => {
    const three = initialViewTransition("3d");
    const switching = reconcileViewTransition(three, "flat");
    expect(switching).toEqual({
      state: { view: "flat", previous: "3d", pending3d: false },
      startExitTimer: true,
    });
    expect(deriveViewLayers(switching.state)).toEqual({
      show3d: true,
      showFlat: true,
      threePhase: "is-exiting",
      flatPhase: "is-entering",
    });

    const done = settle(switching.state);
    expect(done).toEqual({ view: "flat", previous: null, pending3d: false });
    expect(deriveViewLayers(done)).toEqual({
      show3d: false,
      showFlat: true,
      threePhase: "is-exiting",
      flatPhase: "is-steady",
    });
  });

  test("cancelling a pending 3d request drops it without a transition", () => {
    const pending = reconcileViewTransition(
      initialViewTransition("flat"),
      "3d",
    ).state;
    expect(pending.pending3d).toBe(true);
    expect(markThreeReady(pending, "flat")).toBeNull();

    const cancelled = reconcileViewTransition(pending, "flat");
    expect(cancelled).toEqual({
      state: { view: "flat", previous: null, pending3d: false },
      startExitTimer: false,
    });
    expect(deriveViewLayers(cancelled.state).show3d).toBe(false);
  });

  test("a ready canvas re-enters 3d without a pending phase", () => {
    const flat = settle(
      reconcileViewTransition(initialViewTransition("3d"), "flat").state,
    );
    const result = reconcileViewTransition(flat, "3d", true);
    expect(result).toEqual({
      state: { view: "3d", previous: "flat", pending3d: false },
      startExitTimer: true,
    });
    expect(deriveViewLayers(result.state)).toEqual({
      show3d: true,
      showFlat: true,
      threePhase: "is-entering",
      flatPhase: "is-exiting",
    });
  });

  test("requesting 3d while pending is a no-op", () => {
    const pending = reconcileViewTransition(
      initialViewTransition("flat"),
      "3d",
    ).state;
    const result = reconcileViewTransition(pending, "3d");
    expect(result.state).toBe(pending);
    expect(result.startExitTimer).toBe(false);
  });

  test("reverses an in-flight 3d to flat transition without remounting", () => {
    const switching = reconcileViewTransition(
      initialViewTransition("3d"),
      "flat",
    ).state;
    expect(switching).toEqual({
      view: "flat",
      previous: "3d",
      pending3d: false,
    });

    const reversed = reconcileViewTransition(switching, "3d");
    expect(reversed).toEqual({
      state: { view: "3d", previous: "flat", pending3d: false },
      startExitTimer: true,
    });
    expect(deriveViewLayers(reversed.state)).toEqual({
      show3d: true,
      showFlat: true,
      threePhase: "is-entering",
      flatPhase: "is-exiting",
    });

    const done = settle(reversed.state);
    expect(done.previous).toBeNull();
    expect(deriveViewLayers(done)).toEqual({
      show3d: true,
      showFlat: false,
      threePhase: "is-steady",
      flatPhase: "is-exiting",
    });
  });

  test("reverses an in-flight flat to 3d transition back to flat", () => {
    const pending = reconcileViewTransition(
      initialViewTransition("flat"),
      "3d",
    ).state;
    const switching = markThreeReady(pending, "3d")!.state;
    const reversed = reconcileViewTransition(switching, "flat");
    expect(reversed).toEqual({
      state: { view: "flat", previous: "3d", pending3d: false },
      startExitTimer: true,
    });
    expect(deriveViewLayers(reversed.state).flatPhase).toBe("is-entering");
  });

  test("markThreeReady ignores stale readiness", () => {
    const flat = initialViewTransition("flat");
    expect(markThreeReady(flat, "3d")).toBeNull();
    const pending = reconcileViewTransition(flat, "3d").state;
    expect(markThreeReady(pending, "flat")).toBeNull();
    expect(markThreeReady(pending, "3d")).not.toBeNull();
    expect(
      markThreeReady({ ...pending, view: "3d" }, "3d"),
    ).toBeNull();
  });

  test("ready timeout only fires while a 3d canvas is pending", () => {
    const flat = initialViewTransition("flat");
    const pending = reconcileViewTransition(flat, "3d").state;
    expect(shouldFallbackOnReadyTimeout(flat, "3d")).toBe(false);
    expect(shouldFallbackOnReadyTimeout(pending, "flat")).toBe(false);
    expect(shouldFallbackOnReadyTimeout(pending, "3d")).toBe(true);
  });

  test("render failures only count while 3d is requested", () => {
    expect(shouldReportRenderFailure("3d")).toBe(true);
    expect(shouldReportRenderFailure("flat")).toBe(false);
  });

  test("finishing a settled state is a no-op", () => {
    const state = initialViewTransition("3d");
    expect(finishViewTransition(state)).toBe(state);
    const leaving = { ...state, previous: "flat" as const };
    expect(finishViewTransition(leaving)).toEqual({
      view: "3d",
      previous: null,
      pending3d: false,
    });
  });
});
