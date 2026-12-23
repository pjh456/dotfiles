import { RUNTIME_ICONS, type BluetoothStatusState } from "../runtime";
import { UPTIME_BASE_MINUTES } from "./constants";
import type { DesktopState } from "./types";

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
