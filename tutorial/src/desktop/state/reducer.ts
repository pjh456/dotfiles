import type { BluetoothStatusState } from "../runtime";
import { BRIGHTNESS_STEP, VOLUME_STEP } from "./constants";
import type { DesktopAction, DesktopState, OsdState } from "./types";

export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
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
