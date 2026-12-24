import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
} from "react";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import { KeyboardScene, KEYBOARD_CAMERA } from "./KeyboardScene";
import { KeyboardPressStore } from "../model/press";
import { resolveKeyIds } from "../model/tokens";

const NO_HINT_KEYS: ReadonlySet<string> = new Set();

export interface KeyboardStageHandle {
  /** Press a key by canonical token or key id. */
  press(target: string): void;
  /** Release a key pressed through the imperative API. */
  release(target: string): void;
  /** Release all imperatively pressed keys. */
  clearPressed(): void;
}

export interface KeyboardStageProps {
  /**
   * Controlled pressed keys by canonical token (e.g. "SUPER", "SHIFT") or
   * physical key id (e.g. "shift-left"). Tokens press every physical key of
   * a shared modifier; key ids press only that side.
   */
  pressedTokens?: ReadonlySet<string>;
  /** Canonical key tokens that should breathe as shortcut hints. */
  hintTokens?: ReadonlySet<string>;
  /** Accent color for the breathing hint glow. */
  hintColor?: string;
  onKeyPointerDown?: (token: string, keyId?: string) => void;
  onKeyPointerUp?: (token: string, keyId?: string) => void;
  /** Fired once the WebGL renderer has been created and the first frame is queued. */
  onReady?: () => void;
  /** Fired when the browser loses the WebGL context so callers can fall back. */
  onContextLost?: () => void;
}

/**
 * Interactive 3D mechanical keyboard scene rendered inside the Hyprland
 * window frame. Pointer presses are tracked internally; keys can also be
 * driven through `pressedTokens`, `hintTokens` or the imperative handle.
 */
export const KeyboardStage = forwardRef<KeyboardStageHandle, KeyboardStageProps>(
  function KeyboardStage(
    {
      pressedTokens,
      hintTokens,
      hintColor,
      onKeyPointerDown,
      onKeyPointerUp,
      onReady,
      onContextLost,
    },
    ref,
  ) {
    const containerRef = useRef<HTMLDivElement>(null);
    const readyCalledRef = useRef(false);
    const readyFrameRef = useRef<number | null>(null);
    const storeRef = useRef<KeyboardPressStore | null>(null);
    if (!storeRef.current) storeRef.current = new KeyboardPressStore();
    const store = storeRef.current;
    const hintKeyIds = useMemo(() => {
      if (!hintTokens || hintTokens.size === 0) return NO_HINT_KEYS;
      const ids = new Set<string>();
      for (const token of hintTokens) {
        for (const keyId of resolveKeyIds(token)) ids.add(keyId);
      }
      return ids;
    }, [hintTokens]);

    store.callbacks = { onKeyPointerDown, onKeyPointerUp };

    useEffect(
      () => () => {
        readyCalledRef.current = true;
        if (readyFrameRef.current !== null) {
          cancelAnimationFrame(readyFrameRef.current);
          readyFrameRef.current = null;
        }
      },
      [],
    );

    useEffect(() => {
      store.setControlled(pressedTokens);
    }, [store, pressedTokens]);

    useEffect(() => {
      const onPointerUp = (event: PointerEvent) => {
        store.pointerUp(event.pointerId);
      };
      const onPointerCancel = (event: PointerEvent) => {
        store.pointerUp(event.pointerId);
      };
      const onBlur = () => {
        store.clearPointers();
      };
      const onVisibility = () => {
        if (document.hidden) store.clearPointers();
      };
      window.addEventListener("pointerup", onPointerUp);
      window.addEventListener("pointercancel", onPointerCancel);
      window.addEventListener("blur", onBlur);
      document.addEventListener("visibilitychange", onVisibility);
      return () => {
        window.removeEventListener("pointerup", onPointerUp);
        window.removeEventListener("pointercancel", onPointerCancel);
        window.removeEventListener("blur", onBlur);
        document.removeEventListener("visibilitychange", onVisibility);
        store.clearPointers();
      };
    }, [store]);

    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;
      const onLost = () => {
        onContextLost?.();
      };
      container.addEventListener("webglcontextlost", onLost, true);
      return () => {
        container.removeEventListener("webglcontextlost", onLost, true);
      };
    }, [onContextLost]);

    useImperativeHandle(
      ref,
      () => ({
        press(target: string) {
          store.press(target);
        },
        release(target: string) {
          store.release(target);
        },
        clearPressed() {
          store.clearImperative();
        },
      }),
      [store],
    );

    return (
      <div
        ref={containerRef}
        className="keyboard-stage"
        role="img"
        aria-label="奶油色 75% 配列机械键盘的 3D 模型，带右上角旋钮和深色铭牌"
      >
        <Canvas
          shadows
          dpr={[1, 1.5]}
          frameloop="demand"
          resize={{ offsetSize: true }}
          gl={{
            // On dense HiDPI displays the extra pixels already smooth edges;
            // MSAA on top of them is the most expensive part of each frame.
            antialias:
              typeof window === "undefined" ||
              (window.devicePixelRatio || 1) < 1.5,
            alpha: false,
            stencil: false,
            powerPreference: "high-performance",
          }}
          camera={{
            fov: KEYBOARD_CAMERA.fov,
            near: KEYBOARD_CAMERA.near,
            far: KEYBOARD_CAMERA.far,
            position: KEYBOARD_CAMERA.position,
          }}
          onCreated={({ gl, camera }) => {
            // Static straight high top-down view: no pointer parallax or yaw.
            camera.position.set(
              KEYBOARD_CAMERA.position[0],
              KEYBOARD_CAMERA.position[1],
              KEYBOARD_CAMERA.position[2],
            );
            camera.lookAt(
              KEYBOARD_CAMERA.target[0],
              KEYBOARD_CAMERA.target[1],
              KEYBOARD_CAMERA.target[2],
            );
            camera.updateMatrixWorld();
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.0;
            gl.outputColorSpace = THREE.SRGBColorSpace;
            gl.shadowMap.type = THREE.PCFShadowMap;
            if (!readyCalledRef.current && readyFrameRef.current === null) {
              readyFrameRef.current = requestAnimationFrame(() => {
                readyFrameRef.current = null;
                if (readyCalledRef.current) return;
                readyCalledRef.current = true;
                onReady?.();
              });
            }
          }}
        >
          <KeyboardScene
            store={store}
            hintKeyIds={hintKeyIds}
            hintColor={hintColor}
          />
        </Canvas>
        <div className="keyboard-stage__vignette" aria-hidden="true" />
      </div>
    );
  },
);
