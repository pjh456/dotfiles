import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  KEY_GAP,
  ROW_SCULPT_HEIGHT,
  ROW_SCULPT_TOP_SHIFT,
} from "../../model/layout";
import {
  KEYCAP_BEVEL,
  KEYCAP_PLANE_MARGIN,
  KEYCAP_TAPER,
} from "./constants";
import { roundedRectShape } from "./slab";

export interface KeycapDimensions {
  width: number;
  depth: number;
  height: number;
  topShift: number;
}

export function keycapDimensions(
  widthU: number,
  row: number,
): KeycapDimensions {
  const rowIndex = Math.max(
    0,
    Math.min(ROW_SCULPT_HEIGHT.length - 1, row),
  );
  return {
    width: widthU - KEY_GAP,
    depth: 1 - KEY_GAP,
    height: ROW_SCULPT_HEIGHT[rowIndex]!,
    topShift: ROW_SCULPT_TOP_SHIFT[rowIndex]!,
  };
}

/**
 * Sculpted keycap: a beveled rounded box tapered toward a smaller top face,
 * with a slight front/back tilt per row. The geometry is cached because
 * keycaps share shapes across keys of the same width and row.
 */
const keycapGeometryCache = new Map<string, THREE.BufferGeometry>();

export function keycapGeometry(
  widthU: number,
  row: number,
): THREE.BufferGeometry {
  const cacheKey = `${widthU}:${row}`;
  const cached = keycapGeometryCache.get(cacheKey);
  if (cached) return cached;

  const dims = keycapDimensions(widthU, row);
  const { width, depth, height, topShift } = dims;
  const bevel = KEYCAP_BEVEL;
  const shape = roundedRectShape(
    width - 2 * bevel,
    depth - 2 * bevel,
    0.09,
  );
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: height - 2 * bevel,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: bevel,
    bevelThickness: bevel,
    curveSegments: 4,
  });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, bevel, 0);

  const position = geometry.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i += 1) {
    const y = position.getY(i);
    const t = Math.max(0, Math.min(1, y / height));
    const scaleX = 1 - (2 * KEYCAP_TAPER * t) / width;
    const scaleZ = 1 - (2 * KEYCAP_TAPER * t) / depth;
    position.setX(i, position.getX(i) * scaleX);
    position.setZ(i, position.getZ(i) * scaleZ + topShift * t);
  }
  position.needsUpdate = true;

  const merged = mergeVertices(geometry, 1e-4);
  geometry.dispose();
  merged.computeVertexNormals();
  keycapGeometryCache.set(cacheKey, merged);
  return merged;
}

export function legendPlaneSize(dims: KeycapDimensions): {
  width: number;
  depth: number;
  aspect: number;
} {
  const inset = 2 * KEYCAP_BEVEL + 2 * KEYCAP_TAPER + KEYCAP_PLANE_MARGIN;
  const width = Math.max(0.1, dims.width - inset);
  const depth = Math.max(0.1, dims.depth - inset);
  return { width, depth, aspect: width / depth };
}

const planeGeometryCache = new Map<string, THREE.PlaneGeometry>();

export function legendPlaneGeometry(
  width: number,
  depth: number,
): THREE.PlaneGeometry {
  const cacheKey = `${width.toFixed(4)}:${depth.toFixed(4)}`;
  const cached = planeGeometryCache.get(cacheKey);
  if (cached) return cached;
  const geometry = new THREE.PlaneGeometry(width, depth);
  planeGeometryCache.set(cacheKey, geometry);
  return geometry;
}
