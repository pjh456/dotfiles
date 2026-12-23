import * as THREE from "three";
import type { KeyDef, KeyIcon } from "./layout";
import { KEYBOARD_PALETTE } from "./palette";

/**
 * Procedural legend textures drawn onto a canvas at load time and cached.
 * No external fonts or image assets are fetched: glyphs use a system sans
 * stack and icons are simple vector strokes.
 */
const LEGEND_BASE_HEIGHT = 192;
const FONT_STACK =
  '"DejaVu Sans", "Liberation Sans", "Helvetica Neue", Arial, sans-serif';

const textureCache = new Map<string, THREE.CanvasTexture>();

export function legendTextureHeight(): number {
  return LEGEND_BASE_HEIGHT;
}

function canvasWidthForAspect(aspect: number): number {
  return Math.max(64, Math.round(LEGEND_BASE_HEIGHT * aspect));
}

type GlyphContext = CanvasRenderingContext2D;

function drawText(
  ctx: GlyphContext,
  text: string,
  x: number,
  y: number,
  sizePx: number,
  align: CanvasTextAlign,
  weight: number,
  baseline: CanvasTextBaseline = "middle",
) {
  ctx.save();
  ctx.font = `${weight} ${sizePx}px ${FONT_STACK}`;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillStyle = "#ffffff";
  ctx.fillText(text, x, y);
  ctx.restore();
}

function drawIconGlyph(
  ctx: GlyphContext,
  icon: KeyIcon,
  cx: number,
  cy: number,
  size: number,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(size, size);
  ctx.strokeStyle = "#ffffff";
  ctx.fillStyle = "#ffffff";
  ctx.lineWidth = 0.085;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const arrow = (angle: number) => {
    ctx.save();
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, 0.32);
    ctx.lineTo(0, -0.10);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-0.24, -0.02);
    ctx.lineTo(0, -0.34);
    ctx.lineTo(0.24, -0.02);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  const plusMinus = (sign: "plus" | "minus" | "cross") => {
    if (sign === "cross") {
      ctx.beginPath();
      ctx.moveTo(0.16, -0.12);
      ctx.lineTo(0.38, 0.12);
      ctx.moveTo(0.38, -0.12);
      ctx.lineTo(0.16, 0.12);
      ctx.stroke();
      return;
    }
    ctx.beginPath();
    ctx.moveTo(0.14, 0);
    ctx.lineTo(0.40, 0);
    if (sign === "plus") {
      ctx.moveTo(0.27, -0.13);
      ctx.lineTo(0.27, 0.13);
    }
    ctx.stroke();
  };

  switch (icon) {
    case "arrow-up":
      arrow(0);
      break;
    case "arrow-right":
      arrow(Math.PI / 2);
      break;
    case "arrow-down":
      arrow(Math.PI);
      break;
    case "arrow-left":
      arrow(-Math.PI / 2);
      break;
    case "return": {
      ctx.beginPath();
      ctx.moveTo(0.26, -0.30);
      ctx.lineTo(0.26, 0.05);
      ctx.quadraticCurveTo(0.26, 0.20, 0.10, 0.20);
      ctx.lineTo(-0.14, 0.20);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0.02, 0.04);
      ctx.lineTo(-0.24, 0.20);
      ctx.lineTo(0.02, 0.36);
      ctx.stroke();
      break;
    }
    case "backspace": {
      ctx.beginPath();
      ctx.moveTo(0.34, 0);
      ctx.lineTo(-0.30, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-0.10, -0.20);
      ctx.lineTo(-0.34, 0);
      ctx.lineTo(-0.10, 0.20);
      ctx.stroke();
      break;
    }
    case "shift": {
      ctx.beginPath();
      ctx.moveTo(0, -0.36);
      ctx.lineTo(0.32, -0.04);
      ctx.lineTo(0.15, -0.04);
      ctx.lineTo(0.15, 0.30);
      ctx.lineTo(-0.15, 0.30);
      ctx.lineTo(-0.15, -0.04);
      ctx.lineTo(-0.32, -0.04);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case "tab": {
      ctx.beginPath();
      ctx.moveTo(0.32, -0.16);
      ctx.lineTo(-0.32, -0.16);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-0.14, -0.33);
      ctx.lineTo(-0.34, -0.16);
      ctx.lineTo(-0.14, 0.01);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-0.32, 0.16);
      ctx.lineTo(0.32, 0.16);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0.14, -0.01);
      ctx.lineTo(0.34, 0.16);
      ctx.lineTo(0.14, 0.33);
      ctx.stroke();
      break;
    }
    case "volume-up":
    case "volume-down":
    case "mute": {
      ctx.beginPath();
      ctx.moveTo(-0.44, -0.12);
      ctx.lineTo(-0.27, -0.12);
      ctx.lineTo(-0.06, -0.34);
      ctx.lineTo(-0.06, 0.34);
      ctx.lineTo(-0.27, 0.12);
      ctx.lineTo(-0.44, 0.12);
      ctx.closePath();
      ctx.fill();
      plusMinus(icon === "volume-up" ? "plus" : icon === "mute" ? "cross" : "minus");
      break;
    }
    case "brightness-up":
    case "brightness-down": {
      const sunX = -0.12;
      ctx.beginPath();
      ctx.arc(sunX, 0, 0.14, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 8; i += 1) {
        const angle = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(
          sunX + Math.cos(angle) * 0.24,
          Math.sin(angle) * 0.24,
        );
        ctx.lineTo(
          sunX + Math.cos(angle) * 0.38,
          Math.sin(angle) * 0.38,
        );
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(0.20, 0);
      ctx.lineTo(0.44, 0);
      if (icon === "brightness-up") {
        ctx.moveTo(0.32, -0.12);
        ctx.lineTo(0.32, 0.12);
      }
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

function drawLegend(
  ctx: GlyphContext,
  width: number,
  height: number,
  key: KeyDef,
) {
  const { legendStyle, legend, shifted, icon } = key;

  if (legendStyle === "none") return;

  if (legendStyle === "single") {
    drawText(ctx, legend ?? "", width / 2, height * 0.52, height * 0.54, "center", 700);
    return;
  }

  if (legendStyle === "dual") {
    const wide = width / height > 1.6;
    if (shifted) {
      drawText(
        ctx,
        shifted,
        width / 2,
        height * 0.28,
        height * (wide ? 0.26 : 0.3),
        "center",
        600,
      );
    }
    drawText(
      ctx,
      legend ?? "",
      width / 2,
      height * (shifted ? 0.69 : 0.52),
      height * (wide ? 0.46 : 0.5),
      "center",
      600,
    );
    return;
  }

  if (legendStyle === "small-top") {
    drawText(
      ctx,
      legend ?? "",
      width * 0.17,
      height * 0.32,
      height * 0.235,
      "left",
      600,
    );
    return;
  }

  if (legendStyle === "icon") {
    drawIconGlyph(
      ctx,
      icon ?? "arrow-up",
      width / 2,
      height * 0.52,
      height * (icon && icon.startsWith("arrow") ? 0.72 : 0.82),
    );
    return;
  }

  // wide-left: optional icon followed by a left-aligned label.
  const padX = height * 0.145;
  const fontSize = height * 0.255;
  const iconSize = height * 0.38;
  let textX = padX;
  if (icon) {
    drawIconGlyph(
      ctx,
      icon,
      padX + iconSize / 2,
      height * 0.51,
      iconSize,
    );
    textX = padX + iconSize + height * 0.065;
  }
  if (legend) {
    drawText(ctx, legend, textX, height * 0.52, fontSize, "left", 600);
  }
}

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

  const height = LEGEND_BASE_HEIGHT;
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
