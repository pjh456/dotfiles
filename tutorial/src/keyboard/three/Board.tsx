import { memo, useEffect, useMemo, useRef } from "react";
import { useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { BOARD_COLUMNS, BOARD_KEYS, BOARD_ROWS, KEYBOARD_DECOR } from "../model/layout";
import type { KeyboardMaterials } from "./materials";
import type { KeyboardPressStore } from "../model/press";
import {
  badgeFrameGeometry,
  badgeGlassGeometry,
  boardCaseGeometries,
  boardKeyLocalCenter,
  CASE_DECK_BOTTOM,
  CASE_DECK_TOP,
  KEY_BASE_Y,
  knobBodyGeometry,
} from "./geometry";
import { Keycap, type HintMaterials, type KeycapProps } from "./Keycap";
import { usePressedAnimation } from "./usePressedAnimation";

export interface BoardProps {
  store: KeyboardPressStore;
  materials: KeyboardMaterials;
  active?: boolean;
  position: [number, number, number];
  hintKeyIds?: ReadonlySet<string>;
  hintColor: string;
  hintMaterials: HintMaterials;
}

/** Case, knob, badge and the full set of interactive keycaps. */
export const Board = memo(function Board({
  store,
  materials,
  active = true,
  position,
  hintKeyIds,
  hintColor,
  hintMaterials,
}: BoardProps) {
  const { gl } = useThree();
  const refs = useRef(new Map<string, THREE.Group>());
  usePressedAnimation(store, refs, KEY_BASE_Y, active);

  const caseGeos = useMemo(() => boardCaseGeometries(), []);
  const badgeFrame = useMemo(() => badgeFrameGeometry(), []);
  const badgeGlass = useMemo(() => badgeGlassGeometry(), []);
  const knobBody = useMemo(() => knobBodyGeometry(), []);
  const decor = useMemo(
    () => ({
      knobX: KEYBOARD_DECOR.knob.centerX - BOARD_COLUMNS / 2,
      knobZ: KEYBOARD_DECOR.knob.centerRow - BOARD_ROWS / 2,
      badgeX:
        KEYBOARD_DECOR.badge.x +
        KEYBOARD_DECOR.badge.width / 2 -
        BOARD_COLUMNS / 2,
      badgeZ:
        KEYBOARD_DECOR.badge.row +
        KEYBOARD_DECOR.badge.height / 2 -
        BOARD_ROWS / 2,
    }),
    [],
  );

  useEffect(() => {
    return () => {
      gl.domElement.style.cursor = "";
    };
  }, [gl]);

  // Stable per-key handlers and refs so memoized keycaps skip work when a
  // press or hint change only touches a few keys.
  const groupRefs = useMemo(() => {
    const callbacks = new Map<string, (node: THREE.Group | null) => void>();
    for (const keyDef of BOARD_KEYS) {
      callbacks.set(keyDef.id, (node) => {
        if (node) refs.current.set(keyDef.id, node);
        else refs.current.delete(keyDef.id);
      });
    }
    return callbacks;
  }, []);

  const keyHandlers = useMemo(() => {
    const handlers = new Map<
      string,
      Pick<KeycapProps, "onPointerDown" | "onPointerOver" | "onPointerOut">
    >();
    for (const keyDef of BOARD_KEYS) {
      handlers.set(keyDef.id, {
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
    }
    return handlers;
  }, [store, gl]);

  return (
    <group position={position}>
      {/* Case: lower body, rounded top deck with a key recess, light plate. */}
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
        position={[decor.badgeX, CASE_DECK_TOP - 0.115, decor.badgeZ]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={badgeGlass}
        material={materials.badgeGlass}
        position={[decor.badgeX, CASE_DECK_TOP - 0.002, decor.badgeZ]}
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
            x={center.x}
            z={center.z}
            groupRef={groupRefs.get(keyDef.id)!}
            {...keyHandlers.get(keyDef.id)!}
            hinted={hintKeyIds?.has(keyDef.id) ?? false}
            hintColor={hintColor}
            hintMaterials={hintMaterials}
          />
        );
      })}
    </group>
  );
});
