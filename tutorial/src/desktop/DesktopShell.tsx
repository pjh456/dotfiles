import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { bundle } from "../data/bundle";
import { deriveDesktopTheme, themeCssVariables } from "./theme";
import { buildBarModel, frameInsets } from "./waybarModel";
import { WaybarBarView } from "./WaybarBar";
import { HyprlandFrame } from "./HyprlandFrame";
import { OsdOverlay } from "./OsdOverlay";
import { KeyboardView } from "../keyboard/KeyboardView";
import { useKeyboardViewMode } from "../keyboard/useKeyboardViewMode";
import {
  InteractionHud,
  ShortcutCardOverlay,
} from "../interaction/InteractionUI";
import { useKeyboardInteraction } from "../interaction/useKeyboardInteraction";
import { computeStageScale, STAGE_HEIGHT, STAGE_WIDTH } from "./stage";

function useStageScale(): number {
  const [scale, setScale] = useState(() =>
    typeof window === "undefined"
      ? 1
      : computeStageScale(window.innerWidth, window.innerHeight),
  );

  useEffect(() => {
    const update = () => {
      setScale(computeStageScale(window.innerWidth, window.innerHeight));
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  return scale;
}

export function DesktopShell() {
  const scale = useStageScale();
  const theme = useMemo(() => deriveDesktopTheme(bundle), []);
  const vars = useMemo(() => themeCssVariables(theme), [theme]);
  const barModels = useMemo(
    () => bundle.waybar.config.map(buildBarModel),
    [],
  );
  const insets = useMemo(
    () => frameInsets(bundle.waybar.config, bundle.appearance.general.gaps_out),
    [],
  );
  const interaction = useKeyboardInteraction();
  const keyboardView = useKeyboardViewMode();

  const stageStyle = {
    "--stage-scale": String(scale),
    "--stage-width": `${STAGE_WIDTH}px`,
    "--stage-height": `${STAGE_HEIGHT}px`,
  } as CSSProperties;

  return (
    <main className="desktop" style={vars as CSSProperties}>
      <h1 className="visually-hidden">Hyprland Dotfiles 交互式教程</h1>
      <div className="desktop__viewport">
        <div className="desktop__stage" style={stageStyle}>
          <HyprlandFrame insets={insets}>
            <KeyboardView
              mode={keyboardView.mode}
              pressedTokens={interaction.pressedTokens}
              hintTokens={interaction.hintTokens}
              hintColor={interaction.hintColor}
              onKeyPointerDown={interaction.onKeyPointerDown}
              onKeyPointerUp={interaction.onKeyPointerUp}
              onRenderFailure={keyboardView.fallbackToFlat}
            />
          </HyprlandFrame>
          {barModels.map((model) => (
            <WaybarBarView key={model.name} model={model} />
          ))}
          <OsdOverlay />
          <InteractionHud
            submapHint={interaction.submapHint}
            viewMode={keyboardView.mode}
            webglSupported={keyboardView.webglSupported}
            onToggleViewMode={keyboardView.toggleMode}
            notice={keyboardView.notice}
          />
          <ShortcutCardOverlay
            binding={interaction.overlay}
            onClose={interaction.closeOverlay}
          />
        </div>
      </div>
    </main>
  );
}
