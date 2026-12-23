import { RUNTIME_ICONS, type BluetoothStatusState } from "./runtime";

export const VOLUME_STEP = 5;
export const BRIGHTNESS_STEP = 5;
export const OSD_DURATION_MS = 2000;
export const UPTIME_BASE_MINUTES = 13 * 60 + 47;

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

export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function createInitialDesktopState(options: {
  workspaceIds: number[];
  now?: number;
}): DesktopState {
  const now = options.now ?? Date.now();
  const requested = [
    ...new Set(
      options.workspaceIds.filter(
        (id) => Number.isInteger(id) && id > 0,
      ),
    ),
  ].sort((a, b) => a - b);
  const ids = requested.length > 0 ? requested : [1];
  const activeIndex = Math.min(2, ids.length - 1);
  const activeWorkspace = ids[activeIndex]!;
  const occupiedCount = Math.min(3, ids.length);

  const bluetoothOrder: BluetoothStatusState["status"][] = [
    "off",
    "on",
    "connected",
  ];

  return {
    now,
    startedAt: now - UPTIME_BASE_MINUTES * 60_000,
    volume: 42,
    muted: true,
    brightness: 15,
    workspaces: ids.map((id, index) => ({
      id,
      occupied: index < occupiedCount,
    })),
    activeWorkspace,
    notifications: 0,
    dnd: false,
    battery: { capacity: 99, status: "discharging" },
    network: {
      connected: true,
      kind: "wifi",
      essid: "Yuzusoft",
      ifname: "wlan0",
      ipaddr: "100.69.1.23",
      cidr: 24,
      gwaddr: "100.69.1.1",
    },
    bluetooth: { status: bluetoothOrder[0]! },
    powerProfile: "performance",
    cpu: 1,
    memory: 26,
    disk: 41,
    temperature: 44,
    weather: { code: 71, tempC: 4.7 },
    tray: [
      {
        id: "keyboard",
        icon: RUNTIME_ICONS.tray.keyboard,
        title: "Keyboard layout",
      },
      {
        id: "clipboard",
        icon: RUNTIME_ICONS.tray.clipboard,
        title: "Clipboard",
      },
      {
        id: "lock",
        icon: RUNTIME_ICONS.tray.lock,
        title: "Lock session",
      },
    ],
    osd: null,
    osdSeq: 0,
  };
}

function showOsd(
  state: DesktopState,
  osd: Omit<OsdState, "id">,
): DesktopState {
  const id = state.osdSeq + 1;
  return { ...state, osd: { ...osd, id }, osdSeq: id };
}

export function desktopReducer(
  state: DesktopState,
  action: DesktopAction,
): DesktopState {
  switch (action.type) {
    case "tick":
      return { ...state, now: action.now };

    case "volume-up": {
      const volume = clampPercent(state.volume + VOLUME_STEP);
      const next = { ...state, volume, muted: false };
      return showOsd(next, {
        kind: "volume",
        title: "Volume",
        body: `${volume}%`,
        value: volume,
        muted: false,
      });
    }

    case "volume-down": {
      const volume = clampPercent(state.volume - VOLUME_STEP);
      const next = { ...state, volume, muted: false };
      return showOsd(next, {
        kind: "volume",
        title: "Volume",
        body: `${volume}%`,
        value: volume,
        muted: false,
      });
    }

    case "toggle-mute": {
      const muted = !state.muted;
      const next = { ...state, muted };
      return showOsd(next, {
        kind: "volume",
        title: "Volume",
        body: muted ? "Muted" : `${state.volume}%`,
        value: state.volume,
        muted,
      });
    }

    case "brightness-up": {
      const brightness = clampPercent(state.brightness + BRIGHTNESS_STEP);
      return showOsd(
        { ...state, brightness },
        {
          kind: "brightness",
          title: "Brightness",
          body: `${brightness}%`,
          value: brightness,
        },
      );
    }

    case "brightness-down": {
      const brightness = clampPercent(state.brightness - BRIGHTNESS_STEP);
      return showOsd(
        { ...state, brightness },
        {
          kind: "brightness",
          title: "Brightness",
          body: `${brightness}%`,
          value: brightness,
        },
      );
    }

    case "switch-workspace": {
      if (!state.workspaces.some((workspace) => workspace.id === action.id)) {
        return state;
      }
      return { ...state, activeWorkspace: action.id };
    }

    case "move-window": {
      if (!state.workspaces.some((workspace) => workspace.id === action.id)) {
        return state;
      }
      return {
        ...state,
        activeWorkspace: action.id,
        workspaces: state.workspaces.map((workspace) =>
          workspace.id === action.id
            ? { ...workspace, occupied: true }
            : workspace,
        ),
      };
    }

    case "toggle-dnd":
      return { ...state, dnd: !state.dnd };

    case "toggle-notification":
      return {
        ...state,
        notifications: state.notifications > 0 ? 0 : 1,
      };

    case "toggle-bluetooth": {
      const order: BluetoothStatusState["status"][] = [
        "off",
        "on",
        "connected",
      ];
      const current = order.indexOf(state.bluetooth.status);
      const status = order[(current + 1) % order.length]!;
      return {
        ...state,
        bluetooth:
          status === "connected"
            ? { status, alias: "WH-1000XM4" }
            : { status },
      };
    }

    case "toggle-network":
      return {
        ...state,
        network: { ...state.network, connected: !state.network.connected },
      };

    case "hide-osd":
      return state.osd?.id === action.id ? { ...state, osd: null } : state;
  }
}

export function uptimeMinutes(state: DesktopState): number {
  return Math.max(0, Math.floor((state.now - state.startedAt) / 60_000));
}
