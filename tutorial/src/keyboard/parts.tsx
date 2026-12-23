import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import {
  badgeFrameGeometry,
  badgeGlassGeometry,
  boardCaseGeometries,
  boardKeyLocalCenter,
  CASE_DECK_BOTTOM,
  CASE_DECK_TOP,
  KEY_BASE_Y,
  keycapDimensions,
  keycapGeometry,
  keycapHeightScaleFor,
  keycapRowFor,
  knobBodyGeometry,
  legendPlaneGeometry,
  legendPlaneSize,
  mediaCaseGeometries,
  MEDIA_KEY_BASE_Y,
  mediaKeyLocalCenter,
  PRESS_TRAVEL,
} from "./geometry";
import {
  BOARD_KEYS,
  KEYBOARD_DECOR,
  MEDIA_STRIP_KEYS,
  type KeyDef,
} from "./layout";
import { createLegendMaterial } from "./legends";
import type { KeyboardMaterials } from "./materials";
import {
  PRESS_SPRING_DAMPING,
  PRESS_SPRING_STIFFNESS,
  type KeyboardPressStore,
} from "./press";

export const HINT_PULSE_PERIOD_SECONDS = 2.2;
export const HINT_PULSE_MIN_INTENSITY = 0.24;
export const HINT_PULSE_MAX_INTENSITY = 1.0;
export const HINT_STATIC_INTENSITY = 0.46;

type HintMaterials = Map<string, THREE.MeshStandardMaterial>;

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () =>
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener?.("change", update);
    return () => query.removeEventListener?.("change", update);
  }, []);

  return reduced;
}

/**
 * Drives the gentle breathing highlight on hinted keycaps. With hints present
 * the render loop stays awake via invalidate; when hints disappear or for
 * reduced motion only a single wake-up frame is requested.
 */
export function HintPulse({
  hintMaterials,
  active,
}: {
  hintMaterials: HintMaterials;
  active: boolean;
}) {
  const { invalidate } = useThree();
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    invalidate();
  }, [active, reduced, invalidate]);

  useFrame(({ clock }) => {
    if (!active) return;
    if (reduced) {
      for (const material of hintMaterials.values()) {
        material.emissiveIntensity = HINT_STATIC_INTENSITY;
      }
      return;
    }
    const phase =
      (clock.elapsedTime % HINT_PULSE_PERIOD_SECONDS) /
      HINT_PULSE_PERIOD_SECONDS;
    const wave = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2);
    const intensity =
      HINT_PULSE_MIN_INTENSITY +
      wave * (HINT_PULSE_MAX_INTENSITY - HINT_PULSE_MIN_INTENSITY);
    for (const material of hintMaterials.values()) {
      material.emissiveIntensity = intensity;
    }
    invalidate();
  });

  return null;
}

type KeyRefs = RefObject<Map<string, THREE.Group>>;

interface SpringState {
  offset: number;
  velocity: number;
}

/**
 * Single render-loop pass driving the press animation of a group of keycaps.
 * Keys settle at y = baseY or baseY - PRESS_TRAVEL and the loop asks R3F for
 * another frame only while a spring is moving.
 */
function usePressedAnimation(
  store: KeyboardPressStore,
  refs: KeyRefs,
  baseY: number,
) {
  const { invalidate } = useThree();
  const springs = useRef(new Map<string, SpringState>());

  useFrame((_, delta) => {
    const dt = Math.min(Math.max(delta, 0.001), 0.04);
    const substeps = Math.max(1, Math.ceil(dt / 0.008));
    const step = dt / substeps;
    let animating = false;

    for (const [keyId, group] of refs.current) {
      let spring = springs.current.get(keyId);
      if (!spring) {
        spring = { offset: 0, velocity: 0 };
        springs.current.set(keyId, spring);
      }
      const target = store.isPressed(keyId) ? 1 : 0;
      if (spring.offset === target && spring.velocity === 0) {
        group.position.y = baseY - PRESS_TRAVEL * target;
        continue;
      }

      for (let i = 0; i < substeps; i += 1) {
        const force =
          -PRESS_SPRING_STIFFNESS * (spring.offset - target) -
          PRESS_SPRING_DAMPING * spring.velocity;
        spring.velocity += force * step;
        spring.offset += spring.velocity * step;
      }
      if (
        Math.abs(spring.offset - target) < 0.0006 &&
        Math.abs(spring.velocity) < 0.02
      ) {
        spring.offset = target;
        spring.velocity = 0;
      } else {
        animating = true;
      }
      group.position.y = baseY - PRESS_TRAVEL * spring.offset;
    }

    if (animating) invalidate();
  });
}

interface KeycapProps {
  keyDef: KeyDef;
  materials: KeyboardMaterials;
  position: [number, number, number];
  groupRef: (node: THREE.Group | null) => void;
  onPointerDown: (event: ThreeEvent<PointerEvent>) => void;
  onPointerOver: (event: ThreeEvent<PointerEvent>) => void;
  onPointerOut: (event: ThreeEvent<PointerEvent>) => void;
  hinted: boolean;
  hintColor: string;
  hintMaterials: HintMaterials;
}

function Keycap({
  keyDef,
  materials,
  position,
  groupRef,
  onPointerDown,
  onPointerOver,
  onPointerOut,
  hinted,
  hintColor,
  hintMaterials,
}: KeycapProps) {
  const { invalidate } = useThree();
  const row = keycapRowFor(keyDef);
  const heightScale = keycapHeightScaleFor(keyDef);
  const dims = useMemo(
    () => keycapDimensions(keyDef.width, row, heightScale),
    [keyDef.width, row, heightScale],
  );
  const geometry = useMemo(
    () => keycapGeometry(keyDef.width, row, heightScale),
    [keyDef.width, row, heightScale],
  );
  const plane = useMemo(() => legendPlaneSize(dims), [dims]);
  const legendGeometry = useMemo(
    () =>
      keyDef.legendStyle === "none"
        ? null
        : legendPlaneGeometry(plane.width, plane.depth),
    [keyDef.legendStyle, plane.width, plane.depth],
  );
  const legendMaterial = useMemo(
    () => createLegendMaterial(keyDef, plane.aspect),
    [keyDef, plane.aspect],
  );
  const baseCapMaterial = materials[keyDef.role];
  const capMaterial = useMemo(() => {
    if (!hinted) return baseCapMaterial;
    const clone = baseCapMaterial.clone();
    clone.emissive = new THREE.Color(hintColor);
    clone.emissiveIntensity = HINT_STATIC_INTENSITY;
    return clone;
  }, [hinted, baseCapMaterial, hintColor]);

  useEffect(() => {
    if (!hinted) return;
    const material = capMaterial as THREE.MeshStandardMaterial;
    hintMaterials.set(keyDef.id, material);
    invalidate();
    return () => {
      if (hintMaterials.get(keyDef.id) === material) {
        hintMaterials.delete(keyDef.id);
      }
      invalidate();
      if (material !== baseCapMaterial) material.dispose();
    };
  }, [
    hinted,
    capMaterial,
    baseCapMaterial,
    hintMaterials,
    keyDef.id,
    invalidate,
  ]);

  return (
    <group
      ref={groupRef}
      position={position}
      onPointerDown={onPointerDown}
      onPointerOver={onPointerOver}
      onPointerOut={onPointerOut}
    >
      <mesh
        geometry={geometry}
        material={capMaterial}
        castShadow
        receiveShadow
      />
      {legendGeometry && legendMaterial ? (
        <mesh
          geometry={legendGeometry}
          material={legendMaterial}
          position={[0, dims.height + 0.0025, dims.topShift]}
          rotation={[-Math.PI / 2, 0, 0]}
          raycast={() => null}
        />
      ) : null}
    </group>
  );
}

interface BoardProps {
  store: KeyboardPressStore;
  materials: KeyboardMaterials;
  position: [number, number, number];
  rotationY?: number;
  hintKeyIds?: ReadonlySet<string>;
  hintColor: string;
  hintMaterials: HintMaterials;
}

export function Board({
  store,
  materials,
  position,
  rotationY = 0,
  hintKeyIds,
  hintColor,
  hintMaterials,
}: BoardProps) {
  const { gl } = useThree();
  const refs = useRef(new Map<string, THREE.Group>());
  usePressedAnimation(store, refs, KEY_BASE_Y);

  const caseGeos = useMemo(() => boardCaseGeometries(), []);
  const badgeFrame = useMemo(() => badgeFrameGeometry(), []);
  const badgeGlass = useMemo(() => badgeGlassGeometry(), []);
  const knobBody = useMemo(() => knobBodyGeometry(), []);
  const decor = useMemo(
    () => ({
      knobX: KEYBOARD_DECOR.knob.centerX - 8,
      knobZ: KEYBOARD_DECOR.knob.centerRow - 3,
      badgeX: KEYBOARD_DECOR.badge.x + KEYBOARD_DECOR.badge.width / 2 - 8,
      badgeZ: KEYBOARD_DECOR.badge.row + KEYBOARD_DECOR.badge.height / 2 - 3,
    }),
    [],
  );

  useEffect(() => {
    return () => {
      gl.domElement.style.cursor = "";
    };
  }, [gl]);

  const pointerProps = (keyDef: KeyDef) => ({
    onPointerDown: (event: ThreeEvent<PointerEvent>) => {
      if (event.button !== 0) return;
      event.stopPropagation();
      store.pointerDown(keyDef, event.pointerId);
    },
    onPointerOver: (event: ThreeEvent<PointerEvent>) => {
      event.stopPropagation();
      gl.domElement.style.cursor = "pointer";
    },
    onPointerOut: () => {
      gl.domElement.style.cursor = "";
    },
  });

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Case: lower body, rounded top deck with a key recess, dark plate. */}
      <mesh
        geometry={caseGeos.body}
        material={materials.case}
        position={[0, 0, caseGeos.centerZ]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={caseGeos.deck}
        material={materials.case}
        position={[0, 0, caseGeos.centerZ]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={caseGeos.plate}
        material={materials.plate}
        position={[0, 0, caseGeos.centerZ]}
        receiveShadow
      />

      {/* Top-right rotary knob in a circular recess. */}
      <group position={[decor.knobX, CASE_DECK_TOP, decor.knobZ]}>
        <mesh
          material={materials.case}
          position={[0, -(CASE_DECK_TOP - CASE_DECK_BOTTOM) / 2, 0]}
          castShadow
          receiveShadow
        >
          <cylinderGeometry
            args={[
              KEYBOARD_DECOR.knob.baseRadius,
              KEYBOARD_DECOR.knob.baseRadius,
              CASE_DECK_TOP - CASE_DECK_BOTTOM,
              48,
            ]}
          />
        </mesh>
        <mesh
          material={materials.knobRecess}
          position={[0, 0.002, 0]}
          receiveShadow
        >
          <cylinderGeometry
            args={[
              KEYBOARD_DECOR.knob.radius + 0.03,
              KEYBOARD_DECOR.knob.radius + 0.03,
              0.012,
              48,
            ]}
          />
        </mesh>
        <group position={[0, 0.008, 0]}>
          <mesh geometry={knobBody} material={materials.knob} castShadow />
          <mesh
            material={materials.knob}
            position={[0, KEYBOARD_DECOR.knob.height + 0.004, 0]}
            castShadow
          >
            <cylinderGeometry args={[0.37, 0.395, 0.018, 64]} />
          </mesh>
          {[0.285, 0.185, 0.095].map((radius, index) => (
            <mesh
              key={radius}
              material={materials.knobRim}
              position={[0, KEYBOARD_DECOR.knob.height + 0.0145, 0]}
              rotation={[Math.PI / 2, 0, 0]}
            >
              <torusGeometry
                args={[radius, index === 0 ? 0.0065 : 0.0045, 6, 64]}
              />
            </mesh>
          ))}
        </group>
      </group>

      {/* Dark glossy inset badge framed in light metal, right column. */}
      <mesh
        geometry={badgeFrame}
        material={materials.badgeFrame}
        position={[decor.badgeX, 0.335, decor.badgeZ]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={badgeGlass}
        material={materials.badgeGlass}
        position={[decor.badgeX, 0.448, decor.badgeZ]}
        receiveShadow
      />

      {/* Keycaps. */}
      {BOARD_KEYS.map((keyDef) => {
        const center = boardKeyLocalCenter(keyDef);
        return (
          <Keycap
            key={keyDef.id}
            keyDef={keyDef}
            materials={materials}
            position={[center.x, KEY_BASE_Y, center.z]}
            groupRef={(node) => {
              if (node) refs.current.set(keyDef.id, node);
              else refs.current.delete(keyDef.id);
            }}
            {...pointerProps(keyDef)}
            hinted={hintKeyIds?.has(keyDef.id) ?? false}
            hintColor={hintColor}
            hintMaterials={hintMaterials}
          />
        );
      })}
    </group>
  );
}

interface MediaStripProps {
  store: KeyboardPressStore;
  materials: KeyboardMaterials;
  position: [number, number, number];
  rotationY?: number;
  hintKeyIds?: ReadonlySet<string>;
  hintColor: string;
  hintMaterials: HintMaterials;
}

export function MediaStrip({
  store,
  materials,
  position,
  rotationY = 0,
  hintKeyIds,
  hintColor,
  hintMaterials,
}: MediaStripProps) {
  const { gl } = useThree();
  const refs = useRef(new Map<string, THREE.Group>());
  usePressedAnimation(store, refs, MEDIA_KEY_BASE_Y);
  const caseGeos = useMemo(() => mediaCaseGeometries(), []);

  useEffect(() => {
    return () => {
      gl.domElement.style.cursor = "";
    };
  }, [gl]);

  const pointerProps = (keyDef: KeyDef) => ({
    onPointerDown: (event: ThreeEvent<PointerEvent>) => {
      if (event.button !== 0) return;
      event.stopPropagation();
      store.pointerDown(keyDef, event.pointerId);
    },
    onPointerOver: (event: ThreeEvent<PointerEvent>) => {
      event.stopPropagation();
      gl.domElement.style.cursor = "pointer";
    },
    onPointerOut: () => {
      gl.domElement.style.cursor = "";
    },
  });

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh
        geometry={caseGeos.body}
        material={materials.case}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={caseGeos.deck}
        material={materials.case}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={caseGeos.plate}
        material={materials.plate}
        receiveShadow
      />
      {MEDIA_STRIP_KEYS.map((keyDef) => {
        const center = mediaKeyLocalCenter(keyDef);
        return (
          <Keycap
            key={keyDef.id}
            keyDef={keyDef}
            materials={materials}
            position={[center.x, MEDIA_KEY_BASE_Y, center.z]}
            groupRef={(node) => {
              if (node) refs.current.set(keyDef.id, node);
              else refs.current.delete(keyDef.id);
            }}
            {...pointerProps(keyDef)}
            hinted={hintKeyIds?.has(keyDef.id) ?? false}
            hintColor={hintColor}
            hintMaterials={hintMaterials}
          />
        );
      })}
    </group>
  );
}
