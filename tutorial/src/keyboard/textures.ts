import * as THREE from "three";
import { KEYBOARD_PALETTE } from "./palette";

/**
 * Procedural studio-desk textures: a warm neutral radial pool of light with a
 * faint matte grain, plus a soft baked contact shadow used to ground the
 * board and the detached media strip.
 */
let deskTexture: THREE.CanvasTexture | null = null;
let contactShadowTexture: THREE.CanvasTexture | null = null;

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

function makeCanvas(size: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  return { canvas, ctx };
}

export function getDeskTexture(): THREE.CanvasTexture | null {
  if (deskTexture) return deskTexture;
  const size = 512;
  const made = makeCanvas(size);
  if (!made) return null;
  const { canvas, ctx } = made;

  const gradient = ctx.createRadialGradient(
    size * 0.48,
    size * 0.46,
    size * 0.03,
    size * 0.5,
    size * 0.5,
    size * 0.66,
  );
  gradient.addColorStop(0, KEYBOARD_PALETTE.deskHighlight);
  gradient.addColorStop(0.42, KEYBOARD_PALETTE.desk);
  gradient.addColorStop(1, KEYBOARD_PALETTE.deskShadow);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  // Faint grain so the surface reads as a matte studio mat rather than a
  // flat gradient.
  const image = ctx.getImageData(0, 0, size, size);
  const random = seededRandom(0x5eed);
  for (let i = 0; i < image.data.length; i += 4) {
    const grain = (random() - 0.5) * 4;
    image.data[i] = Math.max(0, Math.min(255, image.data[i]! + grain));
    image.data[i + 1] = Math.max(
      0,
      Math.min(255, image.data[i + 1]! + grain),
    );
    image.data[i + 2] = Math.max(
      0,
      Math.min(255, image.data[i + 2]! + grain),
    );
  }
  ctx.putImageData(image, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  deskTexture = texture;
  return texture;
}

export function getContactShadowTexture(): THREE.CanvasTexture | null {
  if (contactShadowTexture) return contactShadowTexture;
  const size = 256;
  const made = makeCanvas(size);
  if (!made) return null;
  const { canvas, ctx } = made;
  const gradient = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.06,
    size / 2,
    size / 2,
    size * 0.5,
  );
  gradient.addColorStop(0, "rgba(0, 0, 0, 0.72)");
  gradient.addColorStop(0.55, "rgba(0, 0, 0, 0.34)");
  gradient.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  contactShadowTexture = texture;
  return texture;
}
