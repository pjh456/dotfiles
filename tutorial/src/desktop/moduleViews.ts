import { formatTemplate, resolveIcon } from "./format";
import {
  numberField,
  recordField,
  stringField,
  type ModuleConfig,
} from "./waybarModel";
import {
  bluetoothOutput,
  formatUptime,
  temperatureOutput,
  weatherOutput,
} from "./runtime";
import type { DesktopState, WorkspaceState } from "./state";

export interface ModuleView {
  label: string;
  className?: string;
  title?: string;
}

function makeView(
  label: string,
  className?: string,
  title?: string,
): ModuleView {
  return {
    label,
    ...(className ? { className } : {}),
    ...(title ? { title } : {}),
  };
}

export function viewClock(config: ModuleConfig, date: Date): ModuleView {
  const format = stringField(config, "format") ?? "";
  const title = date.toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  return makeView(formatTemplate(format, { date }), undefined, title);
}

export function viewWeather(state: DesktopState): ModuleView {
  const output = weatherOutput(state.weather.code, state.weather.tempC);
  return makeView(output.text, output.class, output.tooltip);
}

export function viewPulseaudio(
  config: ModuleConfig,
  state: DesktopState,
): ModuleView {
  const icon = resolveIcon(config["format-icons"], state.volume) ?? "";
  const template = state.muted
    ? (stringField(config, "format-muted") ?? stringField(config, "format") ?? "")
    : (stringField(config, "format") ?? "");
  const label = formatTemplate(template, {
    values: { icon, volume: state.volume },
  });
  const title = `Volume ${state.volume}%${state.muted ? " (muted)" : ""} · left-click: volume up, right-click: mute`;
  return makeView(label, state.muted ? "muted" : undefined, title);
}

export function viewBacklight(
  config: ModuleConfig,
  state: DesktopState,
): ModuleView {
  const icon = resolveIcon(config["format-icons"], state.brightness) ?? "";
  const template = stringField(config, "format") ?? "";
  const label = formatTemplate(template, {
    values: { icon, percent: state.brightness },
  });
  const title = `Brightness ${state.brightness}% · left-click: dimmer, right-click: brighter`;
  return makeView(label, undefined, title);
}

export function viewUptime(
  config: ModuleConfig,
  minutes: number,
): ModuleView {
  const template = stringField(config, "format") ?? "";
  const text = formatUptime(minutes);
  return makeView(
    formatTemplate(template, { defaultValue: text }),
    undefined,
    `Uptime ${text}`,
  );
}

export function viewNotification(
  config: ModuleConfig,
  state: DesktopState,
): ModuleView {
  const hasUnread = state.notifications > 0;
  const iconKey = state.dnd
    ? hasUnread
      ? "dnd-notification"
      : "dnd-none"
    : hasUnread
      ? "notification"
      : "none";
  const icon = resolveIcon(config["format-icons"], 0, iconKey) ?? "";
  const template = stringField(config, "format") ?? "";
  const label = formatTemplate(template, { values: { icon } });
  const status = hasUnread ? `${state.notifications} unread notification` : "No notifications";
  const dnd = state.dnd ? " · Do not disturb" : "";
  return makeView(
    label,
    iconKey,
    `${status}${dnd} · left-click: toggle DND, right-click: toggle demo notification`,
  );
}

export function viewLauncher(config: ModuleConfig): ModuleView {
  const template = stringField(config, "format") ?? "";
  return makeView(formatTemplate(template), undefined, "Application menu");
}

export function viewWorkspaceButton(
  config: ModuleConfig,
  workspace: WorkspaceState,
  activeWorkspace: number,
): ModuleView {
  const template = stringField(config, "format") ?? "";
  const label = formatTemplate(template, {
    values: { name: workspace.id, id: workspace.id },
  });
  const active = workspace.id === activeWorkspace;
  const className = `${active ? "active " : ""}${workspace.occupied ? "occupied" : "empty"}`.trim();
  const title = `Workspace ${workspace.id}${active ? " (active)" : ""} · left-click: switch, right-click: move window here`;
  return makeView(label, className, title);
}

export function viewCpu(config: ModuleConfig, state: DesktopState): ModuleView {
  const template = stringField(config, "format") ?? "";
  return makeView(
    formatTemplate(template, { values: { usage: state.cpu } }),
    undefined,
    `CPU ${state.cpu}%`,
  );
}

export function viewMemory(
  config: ModuleConfig,
  state: DesktopState,
): ModuleView {
  const template = stringField(config, "format") ?? "";
  return makeView(
    formatTemplate(template, { defaultValue: state.memory }),
    undefined,
    `Memory ${state.memory}%`,
  );
}

export function viewDisk(config: ModuleConfig, state: DesktopState): ModuleView {
  const template = stringField(config, "format") ?? "";
  return makeView(
    formatTemplate(template, {
      values: { percentage_used: state.disk },
    }),
    undefined,
    `Disk ${state.disk}%`,
  );
}

export function viewTemperature(state: DesktopState): ModuleView {
  const output = temperatureOutput(state.temperature);
  return makeView(output.text, output.class, output.tooltip);
}

export function viewNetwork(
  config: ModuleConfig,
  state: DesktopState,
): ModuleView {
  const network = state.network;
  const values = {
    essid: network.essid,
    ifname: network.ifname,
    ipaddr: network.ipaddr,
    cidr: network.cidr,
    gwaddr: network.gwaddr,
  };
  let template: string | undefined;
  if (!network.connected) {
    template = stringField(config, "format-disconnected");
  } else if (network.kind === "wifi") {
    template = stringField(config, "format-wifi");
  } else {
    template = stringField(config, "format-ethernet");
  }
  template ??= stringField(config, "format");
  const label = formatTemplate(template ?? "", { values });
  const tooltipTemplate = stringField(config, "tooltip-format");
  const title = network.connected && tooltipTemplate
    ? formatTemplate(tooltipTemplate, { values })
    : label;
  return makeView(
    label,
    network.connected ? undefined : "disconnected",
    title,
  );
}

export function viewBluetooth(state: DesktopState): ModuleView {
  const output = bluetoothOutput(state.bluetooth);
  return makeView(
    output.text,
    output.class,
    `${output.tooltip ?? output.text} · left-click: toggle Bluetooth`,
  );
}

export function viewPowerProfile(
  config: ModuleConfig,
  state: DesktopState,
): ModuleView {
  const icon = resolveIcon(config["format-icons"], 0, state.powerProfile) ?? "";
  const template = stringField(config, "format") ?? "";
  const label = formatTemplate(template, {
    values: { icon, profile: state.powerProfile },
  });
  return makeView(label, state.powerProfile, `Power profile: ${state.powerProfile}`);
}

export function viewBattery(
  config: ModuleConfig,
  state: DesktopState,
): ModuleView {
  const { capacity, status } = state.battery;
  const format =
    status === "charging"
      ? (stringField(config, "format-charging") ?? stringField(config, "format") ?? "")
      : status === "plugged"
        ? (stringField(config, "format-plugged") ?? stringField(config, "format") ?? "")
        : (stringField(config, "format") ?? "");
  const icon = resolveIcon(config["format-icons"], capacity) ?? "";
  const label = formatTemplate(format, { values: { icon, capacity } });

  const thresholds = recordField(config, "states");
  const warning = thresholds ? numberField(thresholds, "warning", -1) : -1;
  const critical = thresholds ? numberField(thresholds, "critical", -1) : -1;
  let className: string | undefined;
  if (critical >= 0 && capacity <= critical) className = "critical";
  else if (warning >= 0 && capacity <= warning) className = "warning";
  else if (status === "charging") className = "charging";

  return makeView(
    label,
    className,
    `Battery ${capacity}% (${status})`,
  );
}
