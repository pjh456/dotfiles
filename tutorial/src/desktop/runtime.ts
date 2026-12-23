export interface WaybarJsonOutput {
  text: string;
  class: string;
  tooltip?: string;
}

/**
 * Icons and output helpers that emulate the external Waybar commands
 * (dotctl status/weather, bluetooth, tray). These are runtime demo values,
 * not configuration: the Waybar config only carries formats for modules
 * that poll plain text. Glyphs live here so the bundled font subset can be
 * generated from the same source.
 */
export const RUNTIME_ICONS = {
  weather: {
    sun: "\uf185",
    partly: "\ueef0",
    cloud: "\uf0c2",
    fog: "\uef29",
    rain: "\uef1c",
    shower: "\uef1d",
    snow: "\uf2dc",
    thunder: "\uef2c",
    drizzle: "\uf043",
  },
  temperature: {
    normal: "\uf2cb",
    warm: "\uf2c9",
    hot: "\uf2c8",
    "very-hot": "\uf2c7",
    critical: "\ue231",
  },
  bluetooth: "\uf294",
  tray: {
    keyboard: "\uf11c",
    clipboard: "\uf0ea",
    lock: "\uf023",
  },
} as const;

export function weatherIcon(code: number): string {
  const icons = RUNTIME_ICONS.weather;
  if (code === 0) return icons.sun;
  if (code === 1 || code === 2) return icons.partly;
  if (code === 3) return icons.cloud;
  if (code === 45 || code === 48) return icons.fog;
  if (code >= 51 && code <= 57) return icons.drizzle;
  if (code >= 61 && code <= 67) return icons.rain;
  if (code >= 71 && code <= 77) return icons.snow;
  if (code >= 80 && code <= 82) return icons.shower;
  if (code === 85 || code === 86) return icons.snow;
  if (code >= 95 && code <= 99) return icons.thunder;
  return icons.cloud;
}

export function weatherDescription(code: number): string {
  if (code === 0) return "Clear";
  if (code === 1) return "Mainly clear";
  if (code === 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if (code === 45 || code === 48) return "Fog";
  if (code >= 51 && code <= 57) return "Drizzle";
  if (code >= 61 && code <= 67) return "Rain";
  if (code >= 71 && code <= 77) return "Snow";
  if (code >= 80 && code <= 82) return "Rain showers";
  if (code === 85 || code === 86) return "Snow showers";
  if (code >= 95 && code <= 99) return "Thunderstorm";
  return "Unknown";
}

export function weatherOutput(code: number, tempC: number): WaybarJsonOutput {
  const temp = String(tempC);
  return {
    text: ` ${weatherIcon(code)}  ${temp}°C`,
    class: `wmo${code}`,
    tooltip: `${weatherDescription(code)}  ${temp}°C`,
  };
}

export function temperatureOutput(tempC: number): WaybarJsonOutput {
  let className: keyof typeof RUNTIME_ICONS.temperature;
  if (tempC <= 44) className = "normal";
  else if (tempC <= 59) className = "warm";
  else if (tempC <= 74) className = "hot";
  else if (tempC <= 84) className = "very-hot";
  else className = "critical";
  const icon = RUNTIME_ICONS.temperature[className];
  return {
    text: `${icon} ${tempC}°C`,
    class: className,
    tooltip: `${tempC}°C (${className.replace("-", " ")})`,
  };
}

export interface BluetoothStatusState {
  status: "off" | "on" | "connected";
  alias?: string;
}

export function bluetoothOutput(state: BluetoothStatusState): WaybarJsonOutput {
  const icon = RUNTIME_ICONS.bluetooth;
  if (state.status === "off") {
    return { text: `${icon} off`, class: "off", tooltip: "Bluetooth off" };
  }
  if (state.status === "connected") {
    const alias = state.alias ?? "on";
    return {
      text: `${icon} ${alias}`,
      class: "connected",
      tooltip: alias,
    };
  }
  return { text: `${icon} on`, class: "on", tooltip: "Bluetooth on" };
}

export function formatUptime(minutes: number): string {
  const total = Math.max(0, Math.floor(minutes));
  const weeks = Math.floor(total / 10080);
  const days = Math.floor((total % 10080) / 1440);
  const hours = Math.floor((total % 1440) / 60);
  const mins = total % 60;
  const parts: string[] = [];
  if (weeks > 0) parts.push(`${weeks}w`);
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (mins > 0 || parts.length === 0) parts.push(`${mins}m`);
  return parts.join(" ");
}
