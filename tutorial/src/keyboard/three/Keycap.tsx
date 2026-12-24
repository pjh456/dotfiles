import { memo, useEffect, useMemo } from "react";
import { useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { HINT_STATIC_INTENSITY } from "../model/hintPulse";
import type { KeyDef } from "../model/layout";
import { createLegendMaterial } from "./legends";
import type { KeyboardMaterials } from "./materials";
import {
  KEY_BASE_Y,
  keycapDimensions,
  keycapGeometry,
  legendPlaneGeometry,
  legendPlaneSize,
} from "./geometry";

export type HintMaterials = Map<string, THREE.MeshStandardMaterial>;

export interface KeycapProps {
  keyDef: KeyDef;
  materials: KeyboardMaterials;
  /** Board-local position of the key centre; y is owned by press animation. */
  x: number;
  z: number;
  groupRef: (node: THREE.Group | null) => void;
  onPointerDown: (event: ThreeEvent<PointerEvent>) => void;
  onPointerOver: (event: ThreeEvent<PointerEvent>) => void;
  onPointerOut: (event: ThreeEvent<PointerEvent>) => void;
  hinted: boolean;
  hintColor: string;
  hintMaterials: HintMaterials;
}

/** One sculpted keycap with its textured legend plane and hint glow. */
export const Keycap = memo(function Keycap({
  keyDef,
  materials,
  x,
  z,
  groupRef,
  onPointerDown,
  onPointerOver,
  onPointerOut,
  hinted,
  hintColor,
  hintMaterials,
}: KeycapProps) {
  const { invalidate } = useThree();
  const row = keyDef.row;
  const dims = useMemo(
    () => keycapDimensions(keyDef.width, row),
    [keyDef.width, row],
  );
  const geometry = useMemo(
    () => keycapGeometry(keyDef.width, row),
    [keyDef.width, row],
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
      position={[x, KEY_BASE_Y, z]}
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
});
