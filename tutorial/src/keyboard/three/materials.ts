import * as THREE from "three";
import { KEYBOARD_PALETTE } from "../model/palette";
import { getContactShadowTexture, getDeskTexture } from "./textures";

export interface KeyboardMaterials {
  alpha: THREE.MeshStandardMaterial;
  mod: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
  case: THREE.MeshStandardMaterial;
  plate: THREE.MeshStandardMaterial;
  knob: THREE.MeshStandardMaterial;
  knobRim: THREE.MeshStandardMaterial;
  knobRecess: THREE.MeshStandardMaterial;
  badgeFrame: THREE.MeshStandardMaterial;
  badgeGlass: THREE.MeshPhysicalMaterial;
  desk: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  dispose(): void;
}

/**
 * Shared PBR materials for the board, keycaps and desk. Built once per scene
 * mount; keycaps reuse one material per color role so the 80 keys stay cheap.
 */
export function createKeyboardMaterials(): KeyboardMaterials {
  const keycap = (color: string, roughness: number) =>
    new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness: 0,
      envMapIntensity: 0.55,
    });

  const alpha = keycap(KEYBOARD_PALETTE.alpha, 0.48);
  const mod = keycap(KEYBOARD_PALETTE.mod, 0.5);
  const accent = keycap(KEYBOARD_PALETTE.accent, 0.42);
  const caseMaterial = new THREE.MeshStandardMaterial({
    color: KEYBOARD_PALETTE.case,
    roughness: 0.56,
    metalness: 0.02,
    envMapIntensity: 0.5,
  });
  const plate = new THREE.MeshStandardMaterial({
    color: KEYBOARD_PALETTE.keyPlate,
    roughness: 0.62,
    metalness: 0.02,
    envMapIntensity: 0.35,
  });
  const knob = new THREE.MeshStandardMaterial({
    color: KEYBOARD_PALETTE.knob,
    roughness: 0.26,
    metalness: 0.92,
    envMapIntensity: 1.35,
  });
  const knobRim = new THREE.MeshStandardMaterial({
    color: KEYBOARD_PALETTE.knobRim,
    roughness: 0.38,
    metalness: 0.9,
    envMapIntensity: 1.15,
  });
  const knobRecess = new THREE.MeshStandardMaterial({
    color: KEYBOARD_PALETTE.knobRecess,
    roughness: 0.7,
    metalness: 0,
    envMapIntensity: 0.3,
  });
  const badgeFrame = new THREE.MeshStandardMaterial({
    color: KEYBOARD_PALETTE.badgeFrame,
    roughness: 0.4,
    metalness: 0.45,
    envMapIntensity: 0.9,
  });
  const badgeGlass = new THREE.MeshPhysicalMaterial({
    color: KEYBOARD_PALETTE.badgeGlass,
    roughness: 0.08,
    metalness: 0.15,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.25,
  });

  const deskMap = getDeskTexture();
  const desk = new THREE.MeshStandardMaterial({
    color: deskMap ? "#ffffff" : KEYBOARD_PALETTE.desk,
    map: deskMap ?? undefined,
    roughness: 0.93,
    metalness: 0,
    envMapIntensity: 0.25,
  });

  const shadowMap = getContactShadowTexture();
  const contactShadow = new THREE.MeshBasicMaterial({
    map: shadowMap ?? undefined,
    color: shadowMap ? "#ffffff" : KEYBOARD_PALETTE.contactShadow,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const all: THREE.Material[] = [
    alpha,
    mod,
    accent,
    caseMaterial,
    plate,
    knob,
    knobRim,
    knobRecess,
    badgeFrame,
    badgeGlass,
    desk,
    contactShadow,
  ];

  return {
    alpha,
    mod,
    accent,
    case: caseMaterial,
    plate,
    knob,
    knobRim,
    knobRecess,
    badgeFrame,
    badgeGlass,
    desk,
    contactShadow,
    dispose() {
      for (const material of all) material.dispose();
    },
  };
}
