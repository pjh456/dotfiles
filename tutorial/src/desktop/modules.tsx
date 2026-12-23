import type { ComponentType } from "react";
import {
  BacklightModule,
  BatteryModule,
  BluetoothModule,
  ClockModule,
  CpuModule,
  DiskModule,
  LauncherModule,
  MemoryModule,
  NetworkModule,
  NotificationModule,
  PowerProfileModule,
  PulseaudioModule,
  TemperatureModule,
  TrayModule,
  UnknownModule,
  UptimeModule,
  WeatherModule,
  WorkspacesModule,
  type ModuleProps,
} from "./moduleComponents";
import type { ModuleModel } from "./waybarModel";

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
