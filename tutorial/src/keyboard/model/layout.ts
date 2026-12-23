/**
 * Physical layout of the keyboard in the reference photo.
 *
 * Units: 1u is one standard key pitch. Positions are given from the top-left
 * corner of the key grid: `x` is the left edge in units, `row` is the
 * top-to-bottom row index (0 = F row, 5 = bottom row) and `width` is in
 * units. The board is a 16u x 6u, 80-key 75% layout with a rotary knob in
 * the top-right corner, a Home/End column and an inverted-T arrow cluster.
 */

export type KeyRole = "alpha" | "mod" | "accent";

export type KeyIcon =
  | "return"
  | "backspace"
  | "shift"
  | "tab"
  | "arrow-up"
  | "arrow-down"
  | "arrow-left"
  | "arrow-right";

export type LegendStyle =
  | "single"
  | "dual"
  | "small-top"
  | "wide-left"
  | "icon"
  | "none";

export interface KeyDef {
  /** Stable key identifier, unique across the keyboard. */
  id: string;
  /** Canonical key token matching etc/.config/hypr/bindings.lua names. */
  token: string;
  /** Left edge in key units from the left edge of the layout. */
  x: number;
  /** Row index from the top (0 = F row, 5 = bottom row). */
  row: number;
  /** Key width in units. */
  width: number;
  role: KeyRole;
  legendStyle: LegendStyle;
  legend?: string;
  /** Shifted symbol shown above the main legend (US layout). */
  shifted?: string;
  icon?: KeyIcon;
  /** Human-readable description used for labels and tests. */
  label: string;
}

export const KEY_UNIT = 1;
export const KEY_GAP = 0.07;
export const BOARD_COLUMNS = 16;
export const BOARD_ROWS = 6;
export const BOARD_KEY_COUNT = 80;

export const ROW_SCULPT_HEIGHT = [0.6, 0.57, 0.52, 0.49, 0.51, 0.55] as const;
export const ROW_SCULPT_TOP_SHIFT = [
  -0.04, -0.025, -0.01, 0.008, 0.022, 0.04,
] as const;

export const KEYBOARD_DECOR = {
  /** Case footprint around the 16u x 6u key grid, in key units. */
  case: {
    marginLeft: 0.52,
    marginRight: 0.52,
    marginBack: 0.5,
    marginFront: 0.95,
    cornerRadius: 0.58,
    height: 0.36,
    bezelHeight: 0.1,
    bezelInset: 0.07,
    keyAreaPadding: 0.24,
  },
  /** Top-right rotary knob, centred in the 1u cell at column 15.5, row 0.5. */
  knob: {
    centerX: 15.5,
    centerRow: 0.5,
    radius: 0.42,
    baseRadius: 0.48,
    height: 0.37,
  },
  /** Glossy inset badge in the right column, spanning rows 3 and 4. */
  badge: {
    x: 15.08,
    row: 3.08,
    width: 0.84,
    height: 1.84,
  },
} as const;

const DIGIT_SHIFTED: Record<string, string> = {
  "1": "!",
  "2": "@",
  "3": "#",
  "4": "$",
  "5": "%",
  "6": "^",
  "7": "&",
  "8": "*",
  "9": "(",
  "0": ")",
};


function letterKeys(
  letters: string,
  startX: number,
  row: number,
): KeyDef[] {
  return [...letters].map((letter, index) => ({
    id: `key-${letter.toLowerCase()}`,
    token: letter,
    x: startX + index,
    row,
    width: 1,
    role: "alpha" as const,
    legendStyle: "single" as const,
    legend: letter,
    label: letter,
  }));
}

function fKey(index: number, x: number, role: KeyRole): KeyDef {
  return {
    id: `f${index}`,
    token: `F${index}`,
    x,
    row: 0,
    width: 1,
    role,
    legendStyle: "small-top",
    legend: `F${index}`,
    label: `F${index}`,
  };
}

function digitKey(digit: string, x: number): KeyDef {
  return {
    id: digit === "0" ? "digit-0" : `digit-${digit}`,
    token: digit,
    x,
    row: 1,
    width: 1,
    role: "alpha",
    legendStyle: "dual",
    legend: digit,
    shifted: DIGIT_SHIFTED[digit]!,
    label: digit,
  };
}

function symbolKey(
  id: string,
  token: string,
  x: number,
  row: number,
  legend: string,
  shifted: string,
  width = 1,
  role: KeyRole = "alpha",
): KeyDef {
  return {
    id,
    token,
    x,
    row,
    width,
    role,
    legendStyle: "dual",
    legend,
    shifted,
    label: legend,
  };
}

function buildBoardKeys(): KeyDef[] {
  const keys: KeyDef[] = [];

  // Row 0: F row. Esc at far left, F1-F12 in three groups of four (F5-F8
  // carry the cool modifier color), Delete and the rotary knob at right.
  keys.push({
    id: "escape",
    token: "Escape",
    x: 0,
    row: 0,
    width: 1,
    role: "accent",
    legendStyle: "small-top",
    legend: "Esc",
    label: "Escape",
  });
  for (let i = 1; i <= 12; i += 1) {
    const groupIndex = Math.floor((i - 1) / 4);
    const offset = (i - 1) % 4;
    const groupStart = [1.25, 5.5, 9.75][groupIndex]!;
    const role: KeyRole = groupIndex === 1 ? "mod" : "alpha";
    keys.push(fKey(i, groupStart + offset, role));
  }
  keys.push({
    id: "delete",
    token: "Delete",
    x: 14,
    row: 0,
    width: 1,
    role: "mod",
    legendStyle: "small-top",
    legend: "Delete",
    label: "Delete",
  });

  // Row 1: number row with 2u Backspace and Home in the right column.
  keys.push(
    symbolKey("grave", "`", 0, 1, "`", "~"),
    ...["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"].map(
      (digit, index) => digitKey(digit, 1 + index),
    ),
    symbolKey("minus", "-", 11, 1, "-", "_"),
    symbolKey("equal", "=", 12, 1, "=", "+"),
    {
      id: "backspace",
      token: "Backspace",
      x: 13,
      row: 1,
      width: 2,
      role: "mod",
      legendStyle: "wide-left",
      legend: "Backspace",
      icon: "backspace",
      label: "Backspace",
    },
    {
      id: "home",
      token: "Home",
      x: 15,
      row: 1,
      width: 1,
      role: "mod",
      legendStyle: "small-top",
      legend: "Home",
      label: "Home",
    },
  );

  // Row 2: Tab (1.5u), QWERTY row, punctuation, 1.5u Backslash, End.
  keys.push(
    {
      id: "tab",
      token: "Tab",
      x: 0,
      row: 2,
      width: 1.5,
      role: "mod",
      legendStyle: "wide-left",
      legend: "Tab",
      icon: "tab",
      label: "Tab",
    },
    ...letterKeys("QWERTYUIOP", 1.5, 2),
    symbolKey("bracket-left", "[", 11.5, 2, "[", "{"),
    symbolKey("bracket-right", "]", 12.5, 2, "]", "}"),
    symbolKey("backslash", "\\", 13.5, 2, "\\", "|", 1.5),
    {
      id: "end",
      token: "End",
      x: 15,
      row: 2,
      width: 1,
      role: "mod",
      legendStyle: "small-top",
      legend: "End",
      label: "End",
    },
  );

  // Row 3: Caps Lock (1.75u), home row, 2.25u charcoal Enter.
  keys.push(
    {
      id: "caps-lock",
      token: "CapsLock",
      x: 0,
      row: 3,
      width: 1.75,
      role: "mod",
      legendStyle: "wide-left",
      legend: "Caps Lock",
      label: "Caps Lock",
    },
    ...letterKeys("ASDFGHJKL", 1.75, 3),
    symbolKey("semicolon", ";", 10.75, 3, ";", ":"),
    symbolKey("quote", "'", 11.75, 3, "'", '"'),
    {
      id: "return",
      token: "Return",
      x: 12.75,
      row: 3,
      width: 2.25,
      role: "accent",
      legendStyle: "wide-left",
      legend: "Enter",
      icon: "return",
      label: "Return",
    },
  );

  // Row 4: left Shift 2.25u, ZXCV row, 1.75u right Shift, Up arrow.
  keys.push(
    {
      id: "shift-left",
      token: "SHIFT",
      x: 0,
      row: 4,
      width: 2.25,
      role: "mod",
      legendStyle: "wide-left",
      legend: "Shift",
      icon: "shift",
      label: "Left Shift",
    },
    ...letterKeys("ZXCVBNM", 2.25, 4),
    symbolKey("comma", ",", 9.25, 4, ",", "<"),
    symbolKey("period", ".", 10.25, 4, ".", ">"),
    symbolKey("slash", "/", 11.25, 4, "/", "?"),
    {
      id: "shift-right",
      token: "SHIFT",
      x: 12.25,
      row: 4,
      width: 1.75,
      role: "mod",
      legendStyle: "wide-left",
      legend: "Shift",
      icon: "shift",
      label: "Right Shift",
    },
    {
      id: "arrow-up",
      token: "Up",
      x: 14,
      row: 4,
      width: 1,
      role: "accent",
      legendStyle: "icon",
      icon: "arrow-up",
      label: "Up",
    },
  );

  // Row 5: 1.25u Ctrl/Super/Alt, 6.25u charcoal Space, 1u Alt/Fn/Ctrl and
  // the inverted-T arrow cluster (Left, Down, Right).
  keys.push(
    {
      id: "ctrl-left",
      token: "CTRL",
      x: 0,
      row: 5,
      width: 1.25,
      role: "mod",
      legendStyle: "wide-left",
      legend: "Ctrl",
      label: "Left Ctrl",
    },
    {
      id: "super-left",
      token: "SUPER",
      x: 1.25,
      row: 5,
      width: 1.25,
      role: "mod",
      legendStyle: "wide-left",
      legend: "Super",
      label: "Super",
    },
    {
      id: "alt-left",
      token: "ALT",
      x: 2.5,
      row: 5,
      width: 1.25,
      role: "mod",
      legendStyle: "wide-left",
      legend: "Alt",
      label: "Left Alt",
    },
    {
      id: "space",
      token: "Space",
      x: 3.75,
      row: 5,
      width: 6.25,
      role: "accent",
      legendStyle: "none",
      label: "Space",
    },
    {
      id: "alt-right",
      token: "ALT",
      x: 10,
      row: 5,
      width: 1,
      role: "mod",
      legendStyle: "wide-left",
      legend: "Alt",
      label: "Right Alt",
    },
    {
      id: "fn",
      token: "Fn",
      x: 11,
      row: 5,
      width: 1,
      role: "mod",
      legendStyle: "wide-left",
      legend: "Fn",
      label: "Fn",
    },
    {
      id: "ctrl-right",
      token: "CTRL",
      x: 12,
      row: 5,
      width: 1,
      role: "mod",
      legendStyle: "wide-left",
      legend: "Ctrl",
      label: "Right Ctrl",
    },
    {
      id: "arrow-left",
      token: "Left",
      x: 13,
      row: 5,
      width: 1,
      role: "accent",
      legendStyle: "icon",
      icon: "arrow-left",
      label: "Left",
    },
    {
      id: "arrow-down",
      token: "Down",
      x: 14,
      row: 5,
      width: 1,
      role: "accent",
      legendStyle: "icon",
      icon: "arrow-down",
      label: "Down",
    },
    {
      id: "arrow-right",
      token: "Right",
      x: 15,
      row: 5,
      width: 1,
      role: "accent",
      legendStyle: "icon",
      icon: "arrow-right",
      label: "Right",
    },
  );

  return keys;
}

export const BOARD_KEYS: readonly KeyDef[] = buildBoardKeys();

export interface KeyRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export function keyRect(key: KeyDef): KeyRect {
  return {
    left: key.x,
    right: key.x + key.width,
    top: key.row,
    bottom: key.row + 1,
  };
}

export function layoutWidth(keys: readonly KeyDef[]): number {
  return keys.reduce((max, key) => Math.max(max, key.x + key.width), 0);
}

/** Centre of a key in key units (x across, z front-to-back, centred on the
 * board's key grid). */
export function keyCenterUnits(
  key: KeyDef,
  rows = BOARD_ROWS,
): { x: number; z: number } {
  return {
    x: key.x + key.width / 2,
    z: key.row + 0.5 - rows / 2,
  };
}

export interface KeyboardDecorLayout {
  boardWidth: number;
  boardDepth: number;
  keyArea: { x: number; row: number; width: number; depth: number };
  knob: { x: number; z: number; radius: number; baseRadius: number };
  badge: { x: number; z: number; width: number; depth: number };
}

/** Derived world-unit (1u = 1) decorative geometry metadata. */
export function keyboardDecorLayout(): KeyboardDecorLayout {
  const c = KEYBOARD_DECOR.case;
  return {
    boardWidth: BOARD_COLUMNS + c.marginLeft + c.marginRight,
    boardDepth: BOARD_ROWS + c.marginBack + c.marginFront,
    keyArea: {
      x: (BOARD_COLUMNS + c.marginLeft + c.marginRight) / 2,
      row: 0.5,
      width: BOARD_COLUMNS,
      depth: BOARD_ROWS,
    },
    knob: {
      x: KEYBOARD_DECOR.knob.centerX - BOARD_COLUMNS / 2,
      z: KEYBOARD_DECOR.knob.centerRow - BOARD_ROWS / 2,
      radius: KEYBOARD_DECOR.knob.radius,
      baseRadius: KEYBOARD_DECOR.knob.baseRadius,
    },
    badge: {
      x: KEYBOARD_DECOR.badge.x + KEYBOARD_DECOR.badge.width / 2 - BOARD_COLUMNS / 2,
      z: KEYBOARD_DECOR.badge.row + KEYBOARD_DECOR.badge.height / 2 - BOARD_ROWS / 2,
      width: KEYBOARD_DECOR.badge.width,
      depth: KEYBOARD_DECOR.badge.height,
    },
  };
}
