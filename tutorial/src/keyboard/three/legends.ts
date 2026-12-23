import * as THREE from "three";
import type { KeyDef } from "../model/layout";
import { KEYBOARD_PALETTE } from "../model/palette";
import {
  canvasWidthForAspect,
  drawLegend,
  legendTextureHeight,
} from "./legendCanvas";

export { legendTextureHeight } from "./legendCanvas";

/** Legend textures and materials are cached by glyph content and color. */
const textureCache = new Map<string, THREE.CanvasTexture>();

export function createLegendTexture(
  key: KeyDef,
  aspect: number,
): THREE.CanvasTexture | null {
  if (key.legendStyle === "none") return null;
  const roundedAspect = Math.round(aspect * 1000) / 1000;
  const cacheKey = [
    "__legend-v1",
    roundedAspect,
    key.legendStyle,
    key.icon ?? "",
    key.legend ?? "",
    key.shifted ?? "",
  ].join("|");
  const cached = textureCache.get(cacheKey);
  if (cached) return cached;
  if (typeof document === "undefined") return null;

  const height = legendTextureHeight();
  const width = canvasWidthForAspect(roundedAspect);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.clearRect(0, 0, width, height);
  drawLegend(ctx, width, height, key);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  textureCache.set(cacheKey, texture);
  return texture;
}

const legendMaterialCache = new Map<string, THREE.MeshStandardMaterial>();

export function createLegendMaterial(key: KeyDef, aspect: number) {
  if (key.legendStyle === "none") return null;
  const texture = createLegendTexture(key, aspect);
  if (!texture) return null;
  const color =
    key.role === "accent"
      ? KEYBOARD_PALETTE.legendLight
      : KEYBOARD_PALETTE.legendDark;
  const cacheKey = `${texture.uuid}|${color}`;
  const cached = legendMaterialCache.get(cacheKey);
  if (cached) return cached;
  const material = new THREE.MeshStandardMaterial({
    map: texture,
    color,
    transparent: true,
    alphaTest: 0.04,
    depthWrite: false,
    roughness: 0.82,
    metalness: 0,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  legendMaterialCache.set(cacheKey, material);
  return material;
}
