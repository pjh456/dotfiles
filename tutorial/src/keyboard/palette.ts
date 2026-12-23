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
  case: "#e6dac7",
  caseShade: "#cfc2ad",
  caseInner: "#b9ab96",

  // Recessed key plate visible in the thin gaps between keycaps.
  keyPlate: "#3b3630",

  // Keycap color roles.
  alpha: "#e6ddcd",
  mod: "#a9b5c1",
  accent: "#222328",

  // Legend ink.
  legendDark: "#2f343a",
  legendLight: "#f1ede4",

  // Rotary knob: brushed silver with a slightly darker rim.
  knob: "#d8d6d1",
  knobRim: "#9c9b97",
  knobRecess: "#3a3631",

  // Right-column glossy inset badge with a light metal frame.
  badgeFrame: "#b0b8c0",
  badgeGlass: "#0f1012",

  // Warm neutral studio desk / backdrop.
  desk: "#3a352f",
  deskHighlight: "#5a5044",
  deskShadow: "#211e1b",
  contactShadow: "#0d0b09",
} as const;

export type KeyboardPalette = typeof KEYBOARD_PALETTE;
