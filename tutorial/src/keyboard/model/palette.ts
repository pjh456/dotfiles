/**
 * Visual reference palette for the 3D and flat keyboards, sampled from the
 * user's own 75% board photo. These are visual-reference colors only: they
 * are not dotfiles configuration and are intentionally kept out of the
 * desktop theme derivation.
 *
 * The board is a thick cream 75% case with clean warm-white alphas, cool
 * blue-gray modifiers, charcoal accent caps (Esc, Enter, Space, arrows), a
 * dark glossy inset badge and a brushed silver rotary knob. The key field
 * deck and inner bezel walls use the same warm cream as the case so no dark
 * plate shows through between keys. The scene is lit as a calm, warm-neutral
 * studio product shot without RGB lighting.
 */
export const KEYBOARD_PALETTE = {
  // Case / bezel: warm cream, lit top surfaces and shaded bevel / inner wall.
  case: "#e9e1d2",
  caseShade: "#d3c8b6",
  caseInner: "#e4dccd",

  // Key-field deck visible between keycaps: same warm cream family as case.
  keyPlate: "#e7dfd0",

  // Keycap color roles.
  alpha: "#f4f0e7",
  mod: "#b3c0cd",
  accent: "#27282d",

  // Legend ink.
  legendDark: "#343a42",
  legendLight: "#f7f3ea",

  // Rotary knob: brushed silver with a slightly darker rim and warm recess.
  knob: "#d8d6d1",
  knobRim: "#9c9b97",
  knobRecess: "#cdc3b1",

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
