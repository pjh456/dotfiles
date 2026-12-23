import type { CSSProperties } from "react";
import type { FrameInsets } from "./waybarModel";

export function HyprlandFrame({ insets }: { insets: FrameInsets }) {
  const style: CSSProperties = {
    top: `${insets.top}px`,
    right: `${insets.right}px`,
    bottom: `${insets.bottom}px`,
    left: `${insets.left}px`,
  };

  return (
    <section
      className="hypr-frame"
      style={style}
      aria-label="Desktop window area"
    >
      <div className="hypr-frame__surface">
        <p className="stage-hint">3D keyboard arrives in Phase 5</p>
      </div>
    </section>
  );
}
