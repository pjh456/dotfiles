import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { createKeyboardMaterials } from "./materials";
import { Board, HintPulse, MediaStrip } from "./parts";
import type { KeyboardPressStore } from "./press";

export const KEYBOARD_CAMERA = {
  fov: 29,
  near: 0.5,
  far: 140,
  position: [-4.72, 15.08, 21.23] as [number, number, number],
} as const;

const CAMERA_BASE = new THREE.Vector3(...KEYBOARD_CAMERA.position);
const CAMERA_TARGET = new THREE.Vector3(0.75, 0.12, 0.45);

const BOARD_POSITION: [number, number, number] = [-1.55, 0, -0.35];
const MEDIA_POSITION: [number, number, number] = [7.5, 0, 5.05];

/** Generates a local studio environment map for metal reflections without
 * fetching any remote HDRI. */
function StudioEnvironment() {
  const { gl, scene, invalidate } = useThree();

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const target = pmrem.fromScene(room, 0.04);
    scene.environment = target.texture;
    scene.environmentIntensity = 0.34;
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

/** Very small pointer parallax; respects prefers-reduced-motion. */
function CameraRig() {
  const { camera, gl, invalidate } = useThree();
  const current = useRef({ x: 0, y: 0 });
  const desired = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const reduceMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) return;
    const element = gl.domElement;
    const onMove = (event: PointerEvent) => {
      const rect = element.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = Math.max(
        -1,
        Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1),
      );
      const ny = Math.max(
        -1,
        Math.min(1, ((event.clientY - rect.top) / rect.height) * 2 - 1),
      );
      desired.current.x = nx * 0.42;
      desired.current.y = -ny * 0.16;
      invalidate();
    };
    const onLeave = () => {
      desired.current.x = 0;
      desired.current.y = 0;
      invalidate();
    };
    element.addEventListener("pointermove", onMove);
    element.addEventListener("pointerleave", onLeave);
    return () => {
      element.removeEventListener("pointermove", onMove);
      element.removeEventListener("pointerleave", onLeave);
    };
  }, [gl, invalidate]);

  useFrame((_, delta) => {
    const dt = Math.min(Math.max(delta, 0.001), 0.05);
    const blend = 1 - Math.exp(-5 * dt);
    const nextX =
      current.current.x + (desired.current.x - current.current.x) * blend;
    const nextY =
      current.current.y + (desired.current.y - current.current.y) * blend;
    current.current.x = nextX;
    current.current.y = nextY;
    camera.position.set(
      CAMERA_BASE.x + nextX,
      CAMERA_BASE.y + nextY,
      CAMERA_BASE.z,
    );
    camera.lookAt(CAMERA_TARGET);
    if (
      Math.abs(desired.current.x - nextX) > 0.0005 ||
      Math.abs(desired.current.y - nextY) > 0.0005
    ) {
      invalidate();
    }
  });

  return null;
}

function StudioLights() {
  return (
    <>
      <hemisphereLight args={["#f4eee4", "#4a4238", 0.22]} />
      <directionalLight
        castShadow
        color="#fff1df"
        intensity={1.55}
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
        intensity={0.28}
        position={[11, 8, 5]}
      />
      <directionalLight
        color="#ffe8cf"
        intensity={0.38}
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
      <CameraRig />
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

      {/* Soft contact shadows grounding the board and media strip. */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[BOARD_POSITION[0], 0.004, BOARD_POSITION[2] + 0.18]}
        material={materials.contactShadow}
      >
        <planeGeometry args={[19.4, 9.2]} />
      </mesh>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[MEDIA_POSITION[0], 0.004, MEDIA_POSITION[2]]}
        material={materials.contactShadow}
      >
        <planeGeometry args={[7.2, 3.1]} />
      </mesh>

      <Board
        store={store}
        materials={materials}
        position={BOARD_POSITION}
        rotationY={0.015}
        hintKeyIds={hintKeyIds}
        hintColor={hintColor}
        hintMaterials={hintMaterials}
      />
      <MediaStrip
        store={store}
        materials={materials}
        position={MEDIA_POSITION}
        rotationY={-0.12}
        hintKeyIds={hintKeyIds}
        hintColor={hintColor}
        hintMaterials={hintMaterials}
      />
    </>
  );
}
