import { useMemo } from "react";
import { bundle } from "./data/bundle";
import { DesktopProvider } from "./desktop/DesktopContext";
import { DesktopShell } from "./desktop/DesktopShell";
import { workspaceIdsFromBars } from "./desktop/waybarModel";

export function App() {
  const workspaceIds = useMemo(
    () => workspaceIdsFromBars(bundle.waybar.config),
    [],
  );

  return (
    <DesktopProvider workspaceIds={workspaceIds}>
      <DesktopShell />
    </DesktopProvider>
  );
}
