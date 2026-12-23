import * as THREE from "three";
import { KEYBOARD_DECOR } from "../../model/layout";
import { roundedSlabGeometry } from "./slab";

let badgeFrameGeometryCache: THREE.BufferGeometry | null = null;
let badgeGlassGeometryCache: THREE.BufferGeometry | null = null;

export function badgeFrameGeometry(): THREE.BufferGeometry {
  if (badgeFrameGeometryCache) return badgeFrameGeometryCache;
  const { width, height } = KEYBOARD_DECOR.badge;
  badgeFrameGeometryCache = roundedSlabGeometry(width, height, 0.12, {
    bevel: 0.022,
    radius: 0.1,
    bevelSegments: 2,
    curveSegments: 5,
  });
  return badgeFrameGeometryCache;
}

export function badgeGlassGeometry(): THREE.BufferGeometry {
  if (badgeGlassGeometryCache) return badgeGlassGeometryCache;
  const { width, height } = KEYBOARD_DECOR.badge;
  badgeGlassGeometryCache = roundedSlabGeometry(
    width - 0.16,
    height - 0.16,
    0.035,
    {
      bevel: 0.008,
      radius: 0.06,
      bevelSegments: 1,
      curveSegments: 5,
    },
  );
  return badgeGlassGeometryCache;
}

let knobGeometryCache: THREE.BufferGeometry | null = null;

export function knobBodyGeometry(): THREE.BufferGeometry {
  if (knobGeometryCache) return knobGeometryCache;
  const { radius, height } = KEYBOARD_DECOR.knob;
  const teeth = 44;
  const grooveDepth = 0.019;
  const bevel = 0.02;
  const shape = new THREE.Shape();
  for (let i = 0; i < teeth * 2; i += 1) {
    const angle = (i / (teeth * 2)) * Math.PI * 2;
    const r = i % 2 === 0 ? radius : radius - grooveDepth;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: height - 2 * bevel,
    bevelEnabled: true,
    bevelSegments: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
    curveSegments: 1,
  });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, bevel, 0);
  geometry.computeVertexNormals();
  knobGeometryCache = geometry;
  return geometry;
}
