import type { BluetoothStatusState } from "../runtime";

export interface WorkspaceState {
  id: number;
  occupied: boolean;
}

export interface WeatherState {
  code: number;
  tempC: number;
}

export interface NetworkState {
  connected: boolean;
  kind: "wifi" | "ethernet";
  essid: string;
  ifname: string;
  ipaddr: string;
  cidr: number;
  gwaddr: string;
}

export interface BatteryState {
  capacity: number;
  status: "discharging" | "charging" | "plugged";
}

export interface TrayItem {
  id: string;
  icon: string;
  title: string;
}

export type PowerProfile = "power-saver" | "balanced" | "performance";

export interface OsdState {
  id: number;
  kind: "volume" | "brightness";
  title: string;
  body: string;
  value: number;
  muted?: boolean;
}

export interface DesktopState {
  now: number;
  startedAt: number;
  volume: number;
  muted: boolean;
  brightness: number;
  workspaces: WorkspaceState[];
  activeWorkspace: number;
  notifications: number;
  dnd: boolean;
  battery: BatteryState;
  network: NetworkState;
  bluetooth: BluetoothStatusState;
  powerProfile: PowerProfile;
  cpu: number;
  memory: number;
  disk: number;
  temperature: number;
  weather: WeatherState;
  tray: TrayItem[];
  osd: OsdState | null;
  osdSeq: number;
}

export type DesktopAction =
  | { type: "tick"; now: number }
  | { type: "volume-up" }
  | { type: "volume-down" }
  | { type: "toggle-mute" }
  | { type: "brightness-up" }
  | { type: "brightness-down" }
  | { type: "switch-workspace"; id: number }
  | { type: "move-window"; id: number }
  | { type: "toggle-dnd" }
  | { type: "toggle-notification" }
  | { type: "toggle-bluetooth" }
  | { type: "toggle-network" }
  | { type: "hide-osd"; id: number };
