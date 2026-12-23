import { describe, expect, test } from "bun:test";
import { bundle } from "../data/bundle";
import { formatTemplate } from "./format";
import { moduleRenderers } from "./modules";
import {
  viewBacklight,
  viewBattery,
  viewClock,
  viewCpu,
  viewDisk,
  viewLauncher,
  viewMemory,
  viewNetwork,
  viewNotification,
  viewPowerProfile,
  viewPulseaudio,
  viewTemperature,
  viewUptime,
  viewWeather,
  viewWorkspaceButton,
} from "./moduleViews";
import { RUNTIME_ICONS, weatherOutput } from "./runtime";
import { createInitialDesktopState } from "./state";
import { buildBarModel, workspaceIdsFromBars } from "./waybarModel";

const fixedNow = 1_700_000_000_000;
const initialState = () =>
  createInitialDesktopState({
    workspaceIds: workspaceIdsFromBars(bundle.waybar.config),
    now: fixedNow,
  });

const topModel = buildBarModel(bundle.waybar.config[0]!);
const bottomModel = buildBarModel(bundle.waybar.config[1]!);
const topConfig = (name: string) =>
  topModel.regions.left
    .concat(topModel.regions.center, topModel.regions.right)
    .find((module) => module.name === name)!.config;
const bottomConfig = (name: string) =>
  bottomModel.regions.left
    .concat(bottomModel.regions.center, bottomModel.regions.right)
    .find((module) => module.name === name)!.config;

describe("module renderers and views", () => {
  test("every configured module has a renderer", () => {
    const configured = [
      ...new Set(
        bundle.waybar.config.flatMap((bar) => [
          ...bar["modules-left"],
          ...bar["modules-center"],
          ...bar["modules-right"],
        ]),
      ),
    ].sort();
    expect(Object.keys(moduleRenderers).sort()).toEqual(configured);
    for (const name of configured) {
      expect(typeof moduleRenderers[name]).toBe("function");
    }
  });

  test("formats modules from their own config and simulated state", () => {
    const state = initialState();
    const date = new Date(state.now);

    expect(viewPulseaudio(topConfig("pulseaudio"), state)).toEqual({
      label: "  Muted",
      className: "muted",
      title: expect.stringContaining("Volume 42%"),
    });
    expect(viewBacklight(topConfig("backlight"), state).label).toBe("󰃝 15%");
    expect(viewClock(topConfig("clock"), date).label).toBe(
      formatTemplate(topConfig("clock").format as string, { date }),
    );
    expect(viewUptime(topConfig("custom/uptime"), 827).label).toBe(
      " 13h 47m",
    );
    expect(viewNotification(topConfig("custom/notification"), state)).toEqual({
      label: "󰂚",
      className: "none",
      title: expect.stringContaining("No notifications"),
    });
    expect(viewLauncher(bottomConfig("custom/launcher")).label).toBe("  Menu");
    expect(viewCpu(bottomConfig("cpu"), state).label).toBe(" 1%");
    expect(viewMemory(bottomConfig("memory"), state).label).toBe(" 26%");
    expect(viewDisk(bottomConfig("disk"), state).label).toBe(" 41%");
    expect(viewTemperature(state)).toEqual({
      label: `${RUNTIME_ICONS.temperature.normal} 44°C`,
      className: "normal",
      title: expect.stringContaining("44°C"),
    });
    expect(viewNetwork(bottomConfig("network"), state).label).toBe(
      " Yuzusoft",
    );
    expect(viewNetwork(bottomConfig("network"), state).title).toBe(
      formatTemplate(bottomConfig("network")["tooltip-format"] as string, {
        values: {
          essid: state.network.essid,
          ifname: state.network.ifname,
          ipaddr: state.network.ipaddr,
          cidr: state.network.cidr,
          gwaddr: state.network.gwaddr,
        },
      }),
    );
    expect(
      viewPowerProfile(bottomConfig("power-profiles-daemon"), state),
    ).toEqual({
      label: " performance",
      className: "performance",
      title: "Power profile: performance",
    });
    expect(viewBattery(bottomConfig("battery"), state)).toEqual({
      label: "󰁹 99%",
      title: "Battery 99% (discharging)",
    });
    expect(viewWeather(state)).toEqual({
      label: ` ${RUNTIME_ICONS.weather.snow}  4.7°C`,
      className: "wmo71",
      title: expect.stringContaining("4.7°C"),
    });
  });

  test("renders workspace buttons and runtime outputs from state", () => {
    const state = initialState();
    const workspaceConfig = bottomConfig("hyprland/workspaces");
    const activeView = viewWorkspaceButton(
      workspaceConfig,
      state.workspaces[2]!,
      state.activeWorkspace,
    );
    expect(activeView).toEqual({
      label: "3",
      className: "active occupied",
      title: expect.stringContaining("Workspace 3 (active)"),
    });
    const emptyView = viewWorkspaceButton(
      workspaceConfig,
      state.workspaces[4]!,
      state.activeWorkspace,
    );
    expect(emptyView.className).toBe("empty");
    expect(weatherOutput(71, 4.7)).toEqual({
      text: ` ${RUNTIME_ICONS.weather.snow}  4.7°C`,
      class: "wmo71",
      tooltip: "Snow  4.7°C",
    });
  });
});
