import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  type ReactNode,
} from "react";
import { bundle } from "../data/bundle";
import {
  createInitialDesktopState,
  desktopReducer,
  OSD_DURATION_MS,
  type DesktopAction,
  type DesktopState,
} from "./state";

export interface DesktopActions {
  dispatch(action: DesktopAction): void;
  volumeUp(): void;
  volumeDown(): void;
  toggleMute(): void;
  brightnessUp(): void;
  brightnessDown(): void;
  switchWorkspace(id: number): void;
  moveWindowToWorkspace(id: number): void;
  toggleDnd(): void;
  toggleNotification(): void;
  toggleBluetooth(): void;
  toggleNetwork(): void;
  hideOsd(id: number): void;
}

export interface DesktopContextValue {
  state: DesktopState;
  actions: DesktopActions;
}

const DesktopContext = createContext<DesktopContextValue | null>(null);
const DesktopActionsContext = createContext<DesktopActions | null>(null);

interface ProviderArgs {
  workspaceIds: number[];
  initialNow?: number;
}

function initDesktopState(args: ProviderArgs): DesktopState {
  return createInitialDesktopState({
    workspaceIds: args.workspaceIds,
    now: args.initialNow,
  });
}

export interface DesktopProviderProps {
  workspaceIds: number[];
  initialNow?: number;
  children: ReactNode;
}

export function DesktopProvider({
  workspaceIds,
  initialNow,
  children,
}: DesktopProviderProps) {
  const [state, dispatch] = useReducer(desktopReducer, {
    workspaceIds,
    initialNow,
  }, initDesktopState);

  useEffect(() => {
    // Clock/uptime only display minutes unless a bar's clock format asks for
    // seconds, so waking React on every second is wasted work on an idle or
    // animated page. Align ticks to the next needed boundary.
    const hasSeconds = bundle.waybar.config.some((config) => {
      const clock = config.clock as { format?: unknown } | undefined;
      return (
        typeof clock?.format === "string" && clock.format.includes("%S")
      );
    });
    const step = hasSeconds ? 1000 : 60_000;
    let timer: number | undefined;

    const schedule = () => {
      const delay = step - (Date.now() % step) + 20;
      timer = window.setTimeout(() => {
        dispatch({ type: "tick", now: Date.now() });
        schedule();
      }, delay);
    };

    const onVisibility = () => {
      if (document.hidden) return;
      dispatch({ type: "tick", now: Date.now() });
      if (timer !== undefined) window.clearTimeout(timer);
      schedule();
    };

    schedule();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const osdId = state.osd?.id;
  useEffect(() => {
    if (osdId === undefined) return;
    const timer = window.setTimeout(() => {
      dispatch({ type: "hide-osd", id: osdId });
    }, OSD_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [osdId]);

  const actions = useMemo<DesktopActions>(
    () => ({
      dispatch,
      volumeUp: () => dispatch({ type: "volume-up" }),
      volumeDown: () => dispatch({ type: "volume-down" }),
      toggleMute: () => dispatch({ type: "toggle-mute" }),
      brightnessUp: () => dispatch({ type: "brightness-up" }),
      brightnessDown: () => dispatch({ type: "brightness-down" }),
      switchWorkspace: (id) => dispatch({ type: "switch-workspace", id }),
      moveWindowToWorkspace: (id) => dispatch({ type: "move-window", id }),
      toggleDnd: () => dispatch({ type: "toggle-dnd" }),
      toggleNotification: () => dispatch({ type: "toggle-notification" }),
      toggleBluetooth: () => dispatch({ type: "toggle-bluetooth" }),
      toggleNetwork: () => dispatch({ type: "toggle-network" }),
      hideOsd: (id) => dispatch({ type: "hide-osd", id }),
    }),
    [],
  );

  const value = useMemo(() => ({ state, actions }), [state, actions]);
  return (
    <DesktopContext.Provider value={value}>
      <DesktopActionsContext.Provider value={actions}>
        {children}
      </DesktopActionsContext.Provider>
    </DesktopContext.Provider>
  );
}

export function useDesktop(): DesktopContextValue {
  const value = useContext(DesktopContext);
  if (!value) {
    throw new Error("useDesktop must be used inside DesktopProvider");
  }
  return value;
}

export function useDesktopActions(): DesktopActions {
  const actions = useContext(DesktopActionsContext);
  if (!actions) {
    throw new Error("useDesktopActions must be used inside DesktopProvider");
  }
  return actions;
}
