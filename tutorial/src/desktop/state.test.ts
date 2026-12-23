import { describe, expect, test } from "bun:test";
import { bundle } from "../data/bundle";
import { weatherOutput, formatUptime, temperatureOutput, bluetoothOutput } from "./runtime";
import {
  BRIGHTNESS_STEP,
  createInitialDesktopState,
  desktopReducer,
  OSD_DURATION_MS,
  uptimeMinutes,
  VOLUME_STEP,
  type DesktopState,
} from "./state";
import { workspaceIdsFromBars } from "./waybarModel";

const NOW = 1_700_000_000_000;
const state = (): DesktopState =>
  createInitialDesktopState({
    workspaceIds: workspaceIdsFromBars(bundle.waybar.config),
    now: NOW,
  });

describe("initial simulated desktop state", () => {
  test("matches the reference desktop snapshot", () => {
    const initial = state();
    expect(initial.weather).toEqual({ code: 71, tempC: 4.7 });
    expect(weatherOutput(initial.weather.code, initial.weather.tempC).text).toContain(
      "4.7°C",
    );
    expect(initial.volume).toBe(42);
    expect(initial.muted).toBe(true);
    expect(initial.brightness).toBe(15);
    expect(initial.activeWorkspace).toBe(3);
    expect(
      initial.workspaces.map((workspace) => [
        workspace.id,
        workspace.occupied,
      ]),
    ).toEqual([
      [1, true],
      [2, true],
      [3, true],
      [4, false],
      [5, false],
    ]);
    expect(initial.cpu).toBe(1);
    expect(initial.memory).toBe(26);
    expect(initial.disk).toBe(41);
    expect(initial.temperature).toBe(44);
    expect(initial.battery).toEqual({ capacity: 99, status: "discharging" });
    expect(initial.network.connected).toBe(true);
    expect(initial.network.kind).toBe("wifi");
    expect(initial.network.essid).toBe("Yuzusoft");
    expect(initial.bluetooth).toEqual({ status: "off" });
    expect(initial.powerProfile).toBe("performance");
    expect(initial.notifications).toBe(0);
    expect(initial.dnd).toBe(false);
    expect(initial.tray).toHaveLength(3);
    expect(initial.osd).toBeNull();
    expect(uptimeMinutes(initial)).toBe(13 * 60 + 47);
  });
});

describe("volume and brightness actions", () => {
  test("volume up/down clamp 0..100, unmute and show an OSD", () => {
    const initial = state();
    const up = desktopReducer(initial, { type: "volume-up" });
    expect(up.volume).toBe(initial.volume + VOLUME_STEP);
    expect(up.muted).toBe(false);
    expect(up.osd).toEqual({
      id: 1,
      kind: "volume",
      title: "Volume",
      body: `${initial.volume + VOLUME_STEP}%`,
      value: initial.volume + VOLUME_STEP,
      muted: false,
    });

    const down = desktopReducer(up, { type: "volume-down" });
    expect(down.volume).toBe(initial.volume);
    expect(down.osd?.id).toBe(2);

    const high = { ...initial, volume: 99, muted: false };
    const maxed = desktopReducer(high, { type: "volume-up" });
    expect(maxed.volume).toBe(100);
    expect(desktopReducer(maxed, { type: "volume-up" }).volume).toBe(100);

    const low = { ...initial, volume: 1, muted: false };
    const minned = desktopReducer(low, { type: "volume-down" });
    expect(minned.volume).toBe(0);
    expect(desktopReducer(minned, { type: "volume-down" }).volume).toBe(0);
  });

  test("mute toggles the flag and reflects it in the OSD body", () => {
    const initial = state();
    const unmuted = desktopReducer(initial, { type: "toggle-mute" });
    expect(unmuted.muted).toBe(false);
    expect(unmuted.osd).toMatchObject({
      kind: "volume",
      title: "Volume",
      body: "42%",
      value: 42,
      muted: false,
    });
    const muted = desktopReducer(unmuted, { type: "toggle-mute" });
    expect(muted.muted).toBe(true);
    expect(muted.osd).toMatchObject({
      body: "Muted",
      value: 42,
      muted: true,
    });
  });

  test("brightness up/down clamp 0..100 and show an OSD", () => {
    const initial = state();
    const down = desktopReducer(initial, { type: "brightness-down" });
    expect(down.brightness).toBe(15 - BRIGHTNESS_STEP);
    expect(down.osd).toMatchObject({
      kind: "brightness",
      title: "Brightness",
      body: `${15 - BRIGHTNESS_STEP}%`,
      value: 15 - BRIGHTNESS_STEP,
    });
    const up = desktopReducer(down, { type: "brightness-up" });
    expect(up.brightness).toBe(15);
    expect(up.osd?.id).toBeGreaterThan(down.osd!.id);

    const high = { ...initial, brightness: 98 };
    expect(desktopReducer(high, { type: "brightness-up" }).brightness).toBe(100);
    const low = { ...initial, brightness: 2 };
    expect(desktopReducer(low, { type: "brightness-down" }).brightness).toBe(0);
  });

  test("stale OSD timers do not hide a newer OSD", () => {
    const initial = state();
    const first = desktopReducer(initial, { type: "volume-up" });
    const second = desktopReducer(first, { type: "brightness-up" });
    expect(desktopReducer(second, { type: "hide-osd", id: first.osd!.id })).toBe(
      second,
    );
    const hidden = desktopReducer(second, {
      type: "hide-osd",
      id: second.osd!.id,
    });
    expect(hidden.osd).toBeNull();
    expect(hidden.osdSeq).toBe(second.osdSeq);
    expect(OSD_DURATION_MS).toBe(2000);
  });
});

describe("workspace and notification actions", () => {
  test("switches the active workspace and ignores unknown ids", () => {
    const initial = state();
    const switched = desktopReducer(initial, {
      type: "switch-workspace",
      id: 5,
    });
    expect(switched.activeWorkspace).toBe(5);
    expect(switched.workspaces).toBe(initial.workspaces);
    expect(
      desktopReducer(initial, { type: "switch-workspace", id: 99 }),
    ).toBe(initial);
  });

  test("moving a window occupies and focuses the target workspace", () => {
    const initial = state();
    const moved = desktopReducer(initial, { type: "move-window", id: 5 });
    expect(moved.activeWorkspace).toBe(5);
    expect(moved.workspaces.find((workspace) => workspace.id === 5)).toEqual({
      id: 5,
      occupied: true,
    });
    expect(
      desktopReducer(initial, { type: "move-window", id: 99 }),
    ).toBe(initial);
  });

  test("toggles DND, notifications, Bluetooth and network state", () => {
    const initial = state();
    const dnd = desktopReducer(initial, { type: "toggle-dnd" });
    expect(dnd.dnd).toBe(true);
    expect(desktopReducer(dnd, { type: "toggle-dnd" }).dnd).toBe(false);

    const notified = desktopReducer(initial, { type: "toggle-notification" });
    expect(notified.notifications).toBe(1);
    expect(
      desktopReducer(notified, { type: "toggle-notification" }).notifications,
    ).toBe(0);

    const btOn = desktopReducer(initial, { type: "toggle-bluetooth" });
    expect(btOn.bluetooth).toEqual({ status: "on" });
    const btConnected = desktopReducer(btOn, { type: "toggle-bluetooth" });
    expect(btConnected.bluetooth).toEqual({
      status: "connected",
      alias: "WH-1000XM4",
    });
    expect(
      desktopReducer(btConnected, { type: "toggle-bluetooth" }).bluetooth,
    ).toEqual({ status: "off" });

    const offline = desktopReducer(initial, { type: "toggle-network" });
    expect(offline.network.connected).toBe(false);
    expect(
      desktopReducer(offline, { type: "toggle-network" }).network.connected,
    ).toBe(true);
  });
});

describe("clock and runtime output helpers", () => {
  test("tick advances time and uptime", () => {
    const initial = state();
    const ticked = desktopReducer(initial, {
      type: "tick",
      now: NOW + 60_000,
    });
    expect(ticked.now).toBe(NOW + 60_000);
    expect(uptimeMinutes(ticked)).toBe(uptimeMinutes(initial) + 1);
  });

  test("formats uptime, temperature classes and Bluetooth output", () => {
    expect(formatUptime(0)).toBe("0m");
    expect(formatUptime(827)).toBe("13h 47m");
    expect(formatUptime(60 * 24 + 5)).toBe("1d 5m");
    expect(temperatureOutput(44)).toMatchObject({
      class: "normal",
      text: expect.stringContaining("44°C"),
    });
    expect(temperatureOutput(45).class).toBe("warm");
    expect(temperatureOutput(60).class).toBe("hot");
    expect(temperatureOutput(75).class).toBe("very-hot");
    expect(temperatureOutput(85).class).toBe("critical");
    expect(bluetoothOutput({ status: "off" })).toEqual({
      text: expect.stringContaining("off"),
      class: "off",
      tooltip: "Bluetooth off",
    });
    expect(bluetoothOutput({ status: "connected", alias: "Headset" })).toEqual({
      text: expect.stringContaining("Headset"),
      class: "connected",
      tooltip: "Headset",
    });
  });
});
