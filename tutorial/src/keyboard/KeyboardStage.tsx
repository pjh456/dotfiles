import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import { KeyboardScene, KEYBOARD_CAMERA } from "./KeyboardScene";
import { KeyboardPressStore } from "./press";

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
   * Controlled pressed keys by token (e.g. "SUPER", "SHIFT"). Both physical
   * keys of a shared modifier token press together.
   */
  pressedTokens?: ReadonlySet<string>;
  onKeyPointerDown?: (token: string) => void;
  onKeyPointerUp?: (token: string) => void;
}

/**
 * Interactive 3D mechanical keyboard scene rendered inside the Hyprland
 * window frame. Pointer presses are tracked internally; Phase 6 can drive
 * keys through `pressedTokens` or the imperative handle.
 */
export const KeyboardStage = forwardRef<KeyboardStageHandle, KeyboardStageProps>(
  function KeyboardStage(
    { pressedTokens, onKeyPointerDown, onKeyPointerUp },
    ref,
  ) {
    const storeRef = useRef<KeyboardPressStore | null>(null);
    if (!storeRef.current) storeRef.current = new KeyboardPressStore();
    const store = storeRef.current;

    store.callbacks = { onKeyPointerDown, onKeyPointerUp };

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
        className="keyboard-stage"
        role="img"
        aria-label="3D model of a cream 75% mechanical keyboard with a rotary knob and a detached five-key media strip"
      >
        <Canvas
          shadows
          dpr={[1, 2]}
          frameloop="demand"
          gl={{
            antialias: true,
            alpha: false,
            powerPreference: "high-performance",
          }}
          camera={{
            fov: KEYBOARD_CAMERA.fov,
            near: KEYBOARD_CAMERA.near,
            far: KEYBOARD_CAMERA.far,
            position: KEYBOARD_CAMERA.position,
          }}
          onCreated={({ gl }) => {
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.0;
            gl.outputColorSpace = THREE.SRGBColorSpace;
            gl.shadowMap.type = THREE.PCFShadowMap;
          }}
        >
          <KeyboardScene store={store} />
        </Canvas>
        <div className="keyboard-stage__vignette" aria-hidden="true" />
      </div>
    );
  },
);
