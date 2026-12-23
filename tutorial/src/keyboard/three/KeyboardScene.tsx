import { useEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { createKeyboardMaterials } from "./materials";
import { Board, HintPulse } from "./parts";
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

/** Generates a local studio environment map for metal reflections without
 * fetching any remote HDRI. */
function StudioEnvironment() {
  const { gl, scene, invalidate } = useThree();

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const target = pmrem.fromScene(room, 0.04);
    scene.environment = target.texture;
    scene.environmentIntensity = 0.32;
    invalidate();
    return () => {
      if (scene.environment === target.texture) scene.environment = null;
      target.dispose();
      pmrem.dispose();
      room.dispose();
    };
  }, [gl, scene, invalidate]);

  return null;
}

function StudioLights() {
  return (
    <>
      <hemisphereLight args={["#f4eee4", "#4a4238", 0.2]} />
      <directionalLight
        castShadow
        color="#fff1df"
        intensity={1.35}
        position={[-9, 14, 8]}
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-16}
        shadow-camera-right={16}
        shadow-camera-top={14}
        shadow-camera-bottom={-14}
        shadow-camera-near={1}
        shadow-camera-far={44}
        shadow-bias={-0.0004}
        shadow-normalBias={0.025}
      />
      <directionalLight
        color="#dfe8f4"
        intensity={0.26}
        position={[11, 8, 5]}
      />
      <directionalLight
        color="#ffe8cf"
        intensity={0.34}
        position={[1, 8, -9]}
      />
    </>
  );
}

/** Exposes R3F's invalidate hook so pointer and imperative press changes
 * wake the demand render loop. */
function PressInvalidator({ store }: { store: KeyboardPressStore }) {
  const { invalidate } = useThree();
  useEffect(() => {
    store.invalidate = invalidate;
    return () => {
      if (store.invalidate === invalidate) store.invalidate = null;
    };
  }, [store, invalidate]);
  return null;
}

export interface KeyboardSceneProps {
  store: KeyboardPressStore;
  /** Key ids that should breathe as shortcut hints. */
  hintKeyIds?: ReadonlySet<string>;
  /** Accent color (CSS rgb) derived from the active border for hints. */
  hintColor?: string;
}

const NO_HINT_KEYS: ReadonlySet<string> = new Set();

export function KeyboardScene({
  store,
  hintKeyIds = NO_HINT_KEYS,
  hintColor = "#ffffff",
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
      <PressInvalidator store={store} />
      <StudioEnvironment />
      <color attach="background" args={["#27231f"]} />
      <StudioLights />
      <HintPulse hintMaterials={hintMaterials} active={hintKeyIds.size > 0} />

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
        position={BOARD_POSITION}
        hintKeyIds={hintKeyIds}
        hintColor={hintColor}
        hintMaterials={hintMaterials}
      />
    </>
  );
}
