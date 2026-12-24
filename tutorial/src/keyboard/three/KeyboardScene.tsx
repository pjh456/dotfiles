import { memo, useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { createKeyboardMaterials } from "./materials";
import { Board } from "./Board";
import { HintPulse } from "./HintPulse";
import { StudioEnvironment, StudioLights } from "./studio";
import type { KeyboardPressStore } from "../model/press";
import { BOARD_COLUMNS, BOARD_ROWS, KEYBOARD_DECOR } from "../model/layout";

/**
 * Straight, high top-down camera: x is centred on the board so rows stay
 * level and the left/right sides are symmetrical, with a slight front offset
 * so the thick front lip and keycap rows remain readable.
 */
export const KEYBOARD_CAMERA = {
  fov: 29,
  near: 0.5,
  far: 140,
  position: [0, 23.6, 10.2] as [number, number, number],
  target: [0, 0.25, 0] as [number, number, number],
} as const;

const CASE = KEYBOARD_DECOR.case;
const CASE_WIDTH = BOARD_COLUMNS + CASE.marginLeft + CASE.marginRight;
const CASE_DEPTH = BOARD_ROWS + CASE.marginBack + CASE.marginFront;
const CASE_CENTER_Z = (CASE.marginFront - CASE.marginBack) / 2;
/** Board group offset so the case footprint is centred on the camera target. */
const BOARD_POSITION: [number, number, number] = [0, 0, -CASE_CENTER_Z];

/** Exposes R3F's invalidate hook so pointer and imperative press changes
 * wake the demand render loop while the 3D layer is active. */
function PressInvalidator({
  store,
  active,
}: {
  store: KeyboardPressStore;
  active: boolean;
}) {
  const { invalidate } = useThree();
  useEffect(() => {
    if (!active) {
      if (store.invalidate === invalidate) store.invalidate = null;
      return;
    }
    store.invalidate = invalidate;
    invalidate();
    return () => {
      if (store.invalidate === invalidate) store.invalidate = null;
    };
  }, [store, invalidate, active]);
  return null;
}

/** Signals readiness after the first complete frame, not just renderer setup. */
function ReadyProbe({ onReady }: { onReady?: () => void }) {
  const firedRef = useRef(false);
  const frameRef = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
    },
    [],
  );
  useFrame(() => {
    if (firedRef.current || !onReady) return;
    firedRef.current = true;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null;
      onReady();
    });
  });
  return null;
}

/**
 * The studio lighting and keycap positions (apart from sub-pixel press
 * travel) never move, so the shadow map only needs to be rendered once.
 * Keeping it static removes a 2048px shadow pass from every pulse/press
 * frame while preserving the same soft lighting.
 */
function StaticShadows() {
  const { gl, invalidate } = useThree();
  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    invalidate();
    return () => {
      gl.shadowMap.autoUpdate = true;
    };
  }, [gl, invalidate]);
  return null;
}

export interface KeyboardSceneProps {
  store: KeyboardPressStore;
  /** Whether the 3D layer is visible and allowed to drive frames. */
  active?: boolean;
  /** Key ids that should breathe as shortcut hints. */
  hintKeyIds?: ReadonlySet<string>;
  /** Accent color (CSS rgb) derived from the active border for hints. */
  hintColor?: string;
  onReady?: () => void;
}

const NO_HINT_KEYS: ReadonlySet<string> = new Set();

export const KeyboardScene = memo(function KeyboardScene({
  store,
  active = true,
  hintKeyIds = NO_HINT_KEYS,
  hintColor = "#ffffff",
  onReady,
}: KeyboardSceneProps) {
  const materials = useMemo(() => createKeyboardMaterials(), []);
  const hintMaterials = useMemo(
    () => new Map<string, THREE.MeshStandardMaterial>(),
    [],
  );

  useEffect(() => {
    return () => {
      materials.dispose();
      hintMaterials.clear();
    };
  }, [materials, hintMaterials]);

  return (
    <>
      <PressInvalidator store={store} active={active} />
      <ReadyProbe onReady={onReady} />
      <StudioEnvironment />
      <color attach="background" args={["#27231f"]} />
      <StudioLights />
      <HintPulse
        hintMaterials={hintMaterials}
        active={active && hintKeyIds.size > 0}
      />

      {/* Warm neutral studio desk. */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, 0.5]}
        material={materials.desk}
        receiveShadow
      >
        <planeGeometry args={[64, 42]} />
      </mesh>

      {/* Soft contact shadow grounding the centred board. */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.004, 0]}
        material={materials.contactShadow}
      >
        <planeGeometry args={[CASE_WIDTH + 2.6, CASE_DEPTH + 2.2]} />
      </mesh>

      <Board
        store={store}
        materials={materials}
        active={active}
        position={BOARD_POSITION}
        hintKeyIds={hintKeyIds}
        hintColor={hintColor}
        hintMaterials={hintMaterials}
      />
      <StaticShadows />
    </>
  );
});
