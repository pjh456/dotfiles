import * as THREE from "three";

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
