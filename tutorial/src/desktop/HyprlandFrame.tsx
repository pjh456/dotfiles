import type { CSSProperties, ReactNode } from "react";
import type { FrameInsets } from "./waybarModel";

export function HyprlandFrame({
  insets,
  children,
}: {
  insets: FrameInsets;
  children: ReactNode;
}) {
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
        {children}
      </div>
    </section>
  );
}
