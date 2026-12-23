import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  BOARD_COLUMNS,
  BOARD_ROWS,
  KEYBOARD_DECOR,
  KEY_GAP,
  MEDIA_STRIP_DEPTH,
  MEDIA_STRIP_WIDTH,
  ROW_SCULPT_HEIGHT,
  ROW_SCULPT_TOP_SHIFT,
  type KeyDef,
} from "./layout";

export const KEYCAP_BEVEL = 0.035;
export const KEYCAP_TAPER = 0.06;
export const KEYCAP_PLANE_MARGIN = 0.02;

/** Vertical stack of the board (world units, 1u = one key pitch). */
export const CASE_BODY_HEIGHT = 0.34;
export const CASE_DECK_BOTTOM = 0.32;
export const CASE_DECK_HEIGHT = 0.13;
export const CASE_DECK_TOP = CASE_DECK_BOTTOM + CASE_DECK_HEIGHT;
export const PLATE_TOP = 0.345;
export const KEY_BASE_Y = 0.35;
export const PRESS_TRAVEL = 0.125;

export const MEDIA_KEY_HEIGHT_SCALE = 0.82;
export const MEDIA_KEY_BASE_Y = 0.295;

export function roundedRectShape(
  width: number,
  height: number,
  radius: number,
): THREE.Shape {
  const w = width / 2;
  const h = height / 2;
  const r = Math.max(0.001, Math.min(radius, w, h));
  const shape = new THREE.Shape();
  shape.moveTo(-w + r, -h);
  shape.lineTo(w - r, -h);
  shape.quadraticCurveTo(w, -h, w, -h + r);
  shape.lineTo(w, h - r);
  shape.quadraticCurveTo(w, h, w - r, h);
  shape.lineTo(-w + r, h);
  shape.quadraticCurveTo(-w, h, -w, h - r);
  shape.lineTo(-w, -h + r);
  shape.quadraticCurveTo(-w, -h, -w + r, -h);
  shape.closePath();
  return shape;
}

function roundedRectHole(
  width: number,
  height: number,
  radius: number,
): THREE.Path {
  const w = width / 2;
  const h = height / 2;
  const r = Math.max(0.001, Math.min(radius, w, h));
  const path = new THREE.Path();
  path.moveTo(-w + r, -h);
  path.lineTo(w - r, -h);
  path.quadraticCurveTo(w, -h, w, -h + r);
  path.lineTo(w, h - r);
  path.quadraticCurveTo(w, h, w - r, h);
  path.lineTo(-w + r, h);
  path.quadraticCurveTo(-w, h, -w, h - r);
  path.lineTo(-w, -h + r);
  path.quadraticCurveTo(-w, -h, -w + r, -h);
  path.closePath();
  return path;
}

export interface SlabOptions {
  bevel?: number;
  radius?: number;
  bevelSegments?: number;
  curveSegments?: number;
  hole?: { width: number; depth: number; radius: number };
}

/**
 * Extrude a rounded rectangle lying flat in XZ, with its bottom at y = 0 and
 * top at y = height. The final outer footprint matches width x depth.
 */
export function roundedSlabGeometry(
  width: number,
  depth: number,
  height: number,
  options: SlabOptions = {},
): THREE.BufferGeometry {
  const bevel = options.bevel ?? 0.06;
  const radius = options.radius ?? 0.4;
  const bevelSegments = options.bevelSegments ?? 3;
  const curveSegments = options.curveSegments ?? 6;

  const shape = roundedRectShape(
    width - 2 * bevel,
    depth - 2 * bevel,
    radius - bevel,
  );
  if (options.hole) {
    const hole = options.hole;
    shape.holes.push(
      roundedRectHole(
        hole.width + 2 * bevel,
        hole.depth + 2 * bevel,
        hole.radius + bevel,
      ),
    );
  }

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.001, height - 2 * bevel),
    bevelEnabled: true,
    bevelSegments,
    bevelSize: bevel,
    bevelThickness: bevel,
    curveSegments,
  });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, bevel, 0);
  geometry.computeVertexNormals();
  return geometry;
}

export interface KeycapDimensions {
  width: number;
  depth: number;
  height: number;
  topShift: number;
}

export function keycapDimensions(
  widthU: number,
  row: number,
  heightScale = 1,
): KeycapDimensions {
  const rowIndex = Math.max(
    0,
    Math.min(ROW_SCULPT_HEIGHT.length - 1, row),
  );
  return {
    width: widthU - KEY_GAP,
    depth: 1 - KEY_GAP,
    height: ROW_SCULPT_HEIGHT[rowIndex]! * heightScale,
    topShift: ROW_SCULPT_TOP_SHIFT[rowIndex]! * heightScale,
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
  heightScale = 1,
): THREE.BufferGeometry {
  const cacheKey = `${widthU}:${row}:${heightScale}`;
  const cached = keycapGeometryCache.get(cacheKey);
  if (cached) return cached;

  const dims = keycapDimensions(widthU, row, heightScale);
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

export function keycapRowFor(key: KeyDef): number {
  return key.group === "media" ? 4 : key.row;
}

export function keycapHeightScaleFor(key: KeyDef): number {
  return key.group === "media" ? MEDIA_KEY_HEIGHT_SCALE : 1;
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

export interface BoardCaseGeometrySet {
  body: THREE.BufferGeometry;
  deck: THREE.BufferGeometry;
  plate: THREE.BufferGeometry;
  centerZ: number;
  width: number;
  depth: number;
}

let boardCaseCache: BoardCaseGeometrySet | null = null;

export function boardCaseGeometries(): BoardCaseGeometrySet {
  if (boardCaseCache) return boardCaseCache;
  const c = KEYBOARD_DECOR.case;
  const width = BOARD_COLUMNS + c.marginLeft + c.marginRight;
  const depth = BOARD_ROWS + c.marginBack + c.marginFront;
  const centerZ = (c.marginFront - c.marginBack) / 2;
  const deckInset = 0.05;
  const holeWidth = BOARD_COLUMNS + 2 * c.keyAreaPadding;
  const holeDepth = BOARD_ROWS + 2 * c.keyAreaPadding;

  const body = roundedSlabGeometry(width, depth, CASE_BODY_HEIGHT, {
    bevel: 0.08,
    radius: c.cornerRadius,
    bevelSegments: 3,
    curveSegments: 8,
  });
  const deck = roundedSlabGeometry(
    width - 2 * deckInset,
    depth - 2 * deckInset,
    CASE_DECK_HEIGHT,
    {
      bevel: 0.035,
      radius: c.cornerRadius - deckInset,
      bevelSegments: 2,
      curveSegments: 8,
      hole: {
        width: holeWidth,
        depth: holeDepth,
        radius: 0.12,
      },
    },
  );
  deck.translate(0, CASE_DECK_BOTTOM, 0);
  const plate = roundedSlabGeometry(holeWidth + 0.1, holeDepth + 0.1, 0.06, {
    bevel: 0.015,
    radius: 0.08,
    bevelSegments: 1,
    curveSegments: 4,
  });
  plate.translate(0, PLATE_TOP - 0.06, 0);

  body.translate(0, 0, centerZ);
  deck.translate(0, 0, centerZ);
  plate.translate(0, 0, centerZ);

  boardCaseCache = { body, deck, plate, centerZ, width, depth };
  return boardCaseCache;
}

export interface MediaCaseGeometrySet {
  body: THREE.BufferGeometry;
  deck: THREE.BufferGeometry;
  plate: THREE.BufferGeometry;
}

let mediaCaseCache: MediaCaseGeometrySet | null = null;

export function mediaCaseGeometries(): MediaCaseGeometrySet {
  if (mediaCaseCache) return mediaCaseCache;
  const width = MEDIA_STRIP_WIDTH;
  const depth = MEDIA_STRIP_DEPTH;
  const holeWidth = 5 * 1 + 0.24;
  const holeDepth = 1 + 0.24;
  const body = roundedSlabGeometry(width, depth, 0.28, {
    bevel: 0.06,
    radius: 0.28,
    bevelSegments: 3,
    curveSegments: 8,
  });
  const deck = roundedSlabGeometry(
    width - 0.08,
    depth - 0.08,
    0.1,
    {
      bevel: 0.03,
      radius: 0.24,
      bevelSegments: 2,
      curveSegments: 8,
      hole: { width: holeWidth, depth: holeDepth, radius: 0.09 },
    },
  );
  deck.translate(0, 0.22, 0);
  const plate = roundedSlabGeometry(holeWidth + 0.06, holeDepth + 0.06, 0.05, {
    bevel: 0.012,
    radius: 0.07,
    bevelSegments: 1,
    curveSegments: 4,
  });
  plate.translate(0, 0.24, 0);
  mediaCaseCache = { body, deck, plate };
  return mediaCaseCache;
}

/** Media strip key centre in strip-local coordinates (x across, z depth). */
export function mediaKeyLocalCenter(key: KeyDef): { x: number; z: number } {
  return {
    x: key.x + key.width / 2 - MEDIA_STRIP_WIDTH / 2,
    z: -0.03,
  };
}

export function boardKeyLocalCenter(key: KeyDef): { x: number; z: number } {
  return {
    x: key.x + key.width / 2 - BOARD_COLUMNS / 2,
    z: key.row + 0.5 - BOARD_ROWS / 2,
  };
}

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
