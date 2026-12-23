import { bundle } from "../data/bundle";
import { buildOsdShadowCss } from "./css";
import { useDesktop } from "./DesktopContext";
import { fontFaceCss } from "./fonts";
import { ShadowHost } from "./ShadowHost";

export function OsdOverlay() {
  const { state } = useDesktop();
  const osd = state.osd;
  if (!osd) return null;

  const value = Math.max(0, Math.min(100, osd.value));
  const css = `${fontFaceCss}\n${buildOsdShadowCss(
    bundle.swaync.styleCss,
    bundle.appearance,
  )}`;

  return (
    <ShadowHost key={osd.id} className="osd-host" css={css}>
      <div className="notification-row osd-row">
        <div className="notification-background">
          <div className="notification" role="status" aria-live="polite">
            <div className="notification-default-action">
              <div className="notification-content">
                <div className="title">{osd.title}</div>
                <div className="body">{osd.body}</div>
                <div className="osd-progressbar">
                  <div className="osd-trough">
                    <div
                      className="osd-progress"
                      style={{ width: `${value}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </ShadowHost>
  );
}
