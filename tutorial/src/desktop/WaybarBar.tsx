import type { CSSProperties } from "react";
import { bundle } from "../data/bundle";
import { buildWaybarShadowCss } from "./css";
import { fontFaceCss } from "./fonts";
import { renderModule } from "./modules";
import { ShadowHost } from "./ShadowHost";
import type { BarModel } from "./waybarModel";

export function WaybarBarView({ model }: { model: BarModel }) {
  const hostStyle: CSSProperties = {
    left: `${model.margins.left}px`,
    right: `${model.margins.right}px`,
    height: `${model.height}px`,
    ...(model.position === "bottom"
      ? { bottom: `${model.margins.bottom}px` }
      : { top: `${model.margins.top}px` }),
  };
  const css = `${fontFaceCss}\n${buildWaybarShadowCss(
    bundle.waybar.styleCss,
    bundle.appearance,
  )}`;

  return (
    <ShadowHost className="waybar-host" style={hostStyle} css={css}>
      <div id="waybar" className={model.name}>
        <div className="modules-left">
          {model.regions.left.map((module) => renderModule(module))}
        </div>
        <div className="modules-center">
          {model.regions.center.map((module) => renderModule(module))}
        </div>
        <div className="modules-right">
          {model.regions.right.map((module) => renderModule(module))}
        </div>
      </div>
    </ShadowHost>
  );
}
