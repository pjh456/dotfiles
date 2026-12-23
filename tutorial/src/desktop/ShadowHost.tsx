import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

export interface ShadowHostProps {
  css: string;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

export function ShadowHost({ css, className, style, children }: ShadowHostProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [root, setRoot] = useState<ShadowRoot | null>(null);

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const shadow = host.shadowRoot ?? host.attachShadow({ mode: "open" });
    setRoot(shadow);
  }, []);

  return (
    <div ref={hostRef} className={className} style={style}>
      {root
        ? createPortal(
            <>
              <style>{css}</style>
              {children}
            </>,
            root,
          )
        : null}
    </div>
  );
}
