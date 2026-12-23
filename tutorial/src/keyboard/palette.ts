/**
 * Visual reference palette for the 3D keyboard, sampled from the user's own
 * 75% board photo. These are visual-reference colors only: they are not
 * dotfiles configuration and are intentionally kept out of the desktop
 * theme derivation.
 *
 * The board is a cream 75% case with warm ivory alphas, cool blue-gray
 * modifiers, charcoal accent caps (Esc, Enter, Space, arrows) and a brushed
 * silver rotary knob. The scene is lit as a calm, warm-neutral studio
 * product shot without RGB lighting.
 */
export const KEYBOARD_PALETTE = {
  // Case / bezel: warm cream, lit top surfaces and shaded bevel / inner wall.
  case: "#e8dece",
  caseShade: "#cfc2ad",
  caseInner: "#b9ab96",

  // Recessed key plate visible in the thin gaps between keycaps.
  keyPlate: "#5c564d",

  // Keycap color roles.
  alpha: "#e9e2d5",
  mod: "#b7c0c8",
  accent: "#26272c",

  // Legend ink.
  legendDark: "#353a40",
  legendLight: "#eeeae1",

  // Rotary knob: brushed silver with a slightly darker rim.
  knob: "#d6d4cf",
  knobRim: "#a9a8a4",
  knobRecess: "#3a3631",

  // Right-column glossy inset badge with a light metal frame.
  badgeFrame: "#b5bcc3",
  badgeGlass: "#0f1012",

  // Warm neutral studio desk / backdrop.
  desk: "#3b3631",
  deskHighlight: "#5a5146",
  deskShadow: "#24211e",
  contactShadow: "#0d0b09",
} as const;

export type KeyboardPalette = typeof KEYBOARD_PALETTE;
