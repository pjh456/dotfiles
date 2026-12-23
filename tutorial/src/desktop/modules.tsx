import type { ComponentType, ReactNode } from "react";
import { useDesktop } from "./DesktopContext";
import {
  viewBacklight,
  viewBattery,
  viewBluetooth,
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
  type ModuleView,
} from "./moduleViews";
import { numberField, type ModuleModel } from "./waybarModel";
import { uptimeMinutes } from "./state";

export interface ModuleProps {
  module: ModuleModel;
}

interface BoxProps {
  module: ModuleModel;
  view: ModuleView;
  children?: ReactNode;
}

function ModuleBox({ module, view, children }: BoxProps) {
  return (
    <div
      id={module.id}
      className={view.className}
      title={view.title}
      data-module={module.name}
    >
      {children ?? view.label}
    </div>
  );
}

interface ButtonProps extends BoxProps {
  onClick?: () => void;
  onContextMenu?: () => void;
}

function ModuleButton({
  module,
  view,
  onClick,
  onContextMenu,
  children,
}: ButtonProps) {
  return (
    <button
      type="button"
      id={module.id}
      className={view.className}
      title={view.title}
      data-module={module.name}
      onClick={onClick}
      onContextMenu={
        onContextMenu
          ? (event) => {
              event.preventDefault();
              onContextMenu();
            }
          : undefined
      }
    >
      {children ?? view.label}
    </button>
  );
}

function ClockModule({ module }: ModuleProps) {
  const { state } = useDesktop();
  const view = viewClock(module.config, new Date(state.now));
  return <ModuleBox module={module} view={view} />;
}

function WeatherModule({ module }: ModuleProps) {
  const { state } = useDesktop();
  return <ModuleBox module={module} view={viewWeather(state)} />;
}

function PulseaudioModule({ module }: ModuleProps) {
  const { state, actions } = useDesktop();
  const view = viewPulseaudio(module.config, state);
  return (
    <ModuleButton
      module={module}
      view={view}
      onClick={actions.volumeUp}
      onContextMenu={actions.toggleMute}
    />
  );
}

function BacklightModule({ module }: ModuleProps) {
  const { state, actions } = useDesktop();
  const view = viewBacklight(module.config, state);
  return (
    <ModuleButton
      module={module}
      view={view}
      onClick={actions.brightnessDown}
      onContextMenu={actions.brightnessUp}
    />
  );
}

function UptimeModule({ module }: ModuleProps) {
  const { state } = useDesktop();
  const view = viewUptime(module.config, uptimeMinutes(state));
  return <ModuleBox module={module} view={view} />;
}

function NotificationModule({ module }: ModuleProps) {
  const { state, actions } = useDesktop();
  const view = viewNotification(module.config, state);
  return (
    <ModuleButton
      module={module}
      view={view}
      onClick={actions.toggleDnd}
      onContextMenu={actions.toggleNotification}
    />
  );
}

function LauncherModule({ module }: ModuleProps) {
  const view = viewLauncher(module.config);
  return <ModuleBox module={module} view={view} />;
}

function WorkspacesModule({ module }: ModuleProps) {
  const { state, actions } = useDesktop();
  return (
    <div
      id={module.id}
      data-module={module.name}
      title={`Workspaces (active ${state.activeWorkspace})`}
    >
      {state.workspaces.map((workspace) => {
        const view = viewWorkspaceButton(
          module.config,
          workspace,
          state.activeWorkspace,
        );
        return (
          <button
            key={workspace.id}
            type="button"
            className={view.className}
            title={view.title}
            onClick={() => actions.switchWorkspace(workspace.id)}
            onContextMenu={(event) => {
              event.preventDefault();
              actions.moveWindowToWorkspace(workspace.id);
            }}
          >
            {view.label}
          </button>
        );
      })}
    </div>
  );
}

function CpuModule({ module }: ModuleProps) {
  const { state } = useDesktop();
  return <ModuleBox module={module} view={viewCpu(module.config, state)} />;
}

function MemoryModule({ module }: ModuleProps) {
  const { state } = useDesktop();
  return <ModuleBox module={module} view={viewMemory(module.config, state)} />;
}

function DiskModule({ module }: ModuleProps) {
  const { state } = useDesktop();
  return <ModuleBox module={module} view={viewDisk(module.config, state)} />;
}

function TemperatureModule({ module }: ModuleProps) {
  const { state } = useDesktop();
  return <ModuleBox module={module} view={viewTemperature(state)} />;
}

function NetworkModule({ module }: ModuleProps) {
  const { state } = useDesktop();
  return <ModuleBox module={module} view={viewNetwork(module.config, state)} />;
}

function BluetoothModule({ module }: ModuleProps) {
  const { state, actions } = useDesktop();
  return (
    <ModuleButton
      module={module}
      view={viewBluetooth(state)}
      onClick={actions.toggleBluetooth}
    />
  );
}

function PowerProfileModule({ module }: ModuleProps) {
  const { state } = useDesktop();
  return (
    <ModuleBox
      module={module}
      view={viewPowerProfile(module.config, state)}
    />
  );
}

function BatteryModule({ module }: ModuleProps) {
  const { state } = useDesktop();
  return <ModuleBox module={module} view={viewBattery(module.config, state)} />;
}

function TrayModule({ module }: ModuleProps) {
  const { state } = useDesktop();
  const spacing = numberField(module.config, "spacing");
  return (
    <div
      id={module.id}
      data-module={module.name}
      title={`Tray (${state.tray.length})`}
      style={{ gap: `${spacing}px` }}
    >
      {state.tray.map((item) => (
        <span key={item.id} role="img" title={item.title} aria-label={item.title}>
          {item.icon}
        </span>
      ))}
    </div>
  );
}

function UnknownModule({ module }: ModuleProps) {
  return (
    <div
      id={module.id}
      className="tutorial-unknown-module"
      data-module={module.name}
      title={`No renderer for ${module.name}`}
    >
      {module.name}
    </div>
  );
}

export const moduleRenderers: Record<string, ComponentType<ModuleProps>> = {
  "custom/weather": WeatherModule,
  clock: ClockModule,
  pulseaudio: PulseaudioModule,
  backlight: BacklightModule,
  "custom/uptime": UptimeModule,
  "custom/notification": NotificationModule,
  "custom/launcher": LauncherModule,
  "hyprland/workspaces": WorkspacesModule,
  cpu: CpuModule,
  memory: MemoryModule,
  disk: DiskModule,
  "custom/temperature": TemperatureModule,
  network: NetworkModule,
  "custom/bt-toggle": BluetoothModule,
  "power-profiles-daemon": PowerProfileModule,
  battery: BatteryModule,
  tray: TrayModule,
};

export function renderModule(module: ModuleModel) {
  const Renderer = moduleRenderers[module.name] ?? UnknownModule;
  return <Renderer key={module.id} module={module} />;
}
