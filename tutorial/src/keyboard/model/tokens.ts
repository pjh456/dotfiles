import { BOARD_KEYS, type KeyDef } from "./layout";

/**
 * Canonical key tokens and lookups shared by the 3D and flat keyboard views
 * and the input layer.
 *
 * Tokens mirror the names used in etc/.config/hypr/bindings.lua. Modifier
 * tokens are canonical uppercase (`SHIFT`, `CTRL`, `ALT`, `SUPER`) and map
 * both physical sides to the same token; binding strings such as
 * "SUPER + Shift + 1" are normalised to those canonical names when parsed.
 */

export const ALL_KEYS: readonly KeyDef[] = BOARD_KEYS;

/**
 * Physical keys that exist only as DOM keyboard codes, not as keycaps on the
 * 3D board. Media keys still drive their bindings and desktop effects from
 * real keyboard input, but are never rendered or pointer-clickable.
 */
const VIRTUAL_KEY_TOKENS: Record<string, string> = {
  "media-volume-up": "XF86AudioRaiseVolume",
  "media-volume-down": "XF86AudioLowerVolume",
  "media-mute": "XF86AudioMute",
  "media-brightness-up": "XF86MonBrightnessUp",
  "media-brightness-down": "XF86MonBrightnessDown",
};

const MODIFIER_ALIASES: Record<string, string> = {
  super: "SUPER",
  shift: "SHIFT",
  ctrl: "CTRL",
  control: "CTRL",
  alt: "ALT",
};

/** Modifier tokens that legitimately appear on two physical keys. */
const SHARED_MODIFIER_TOKENS = new Set(["SHIFT", "CTRL", "ALT", "SUPER"]);

export function normalizeToken(raw: string): string {
  const token = raw.trim();
  const modifier = MODIFIER_ALIASES[token.toLowerCase()];
  return modifier ?? token;
}

const keysById = new Map<string, KeyDef>();
const keysByToken = new Map<string, KeyDef[]>();

for (const key of ALL_KEYS) {
  if (keysById.has(key.id)) {
    throw new Error(`duplicate keyboard key id: ${key.id}`);
  }
  keysById.set(key.id, key);
  const token = normalizeToken(key.token);
  const list = keysByToken.get(token);
  if (list) {
    if (!SHARED_MODIFIER_TOKENS.has(token)) {
      throw new Error(`duplicate keyboard key token: ${token}`);
    }
    list.push(key);
  } else {
    keysByToken.set(token, [key]);
  }
}

export function getKeyById(id: string): KeyDef | undefined {
  return keysById.get(id);
}

export function getKeysByToken(token: string): readonly KeyDef[] {
  return keysByToken.get(normalizeToken(token)) ?? [];
}

export function tokenForKeyId(id: string): string | undefined {
  const key = keysById.get(id);
  if (key) return normalizeToken(key.token);
  return VIRTUAL_KEY_TOKENS[id];
}

/** Primary physical key for a token (left-side key for shared modifiers). */
export function keyIdForToken(token: string): string | undefined {
  return getKeysByToken(token)[0]?.id;
}

export function keyIdsForToken(token: string): string[] {
  return getKeysByToken(token).map((key) => key.id);
}

/** Resolve a token or key id to key ids (id takes precedence). */
export function resolveKeyIds(target: string): string[] {
  const byId = keysById.get(target);
  if (byId) return [byId.id];
  return keyIdsForToken(target);
}

/** Split a binding string like "SUPER + Shift + 1" into canonical tokens. */
export function parseBindingKeys(keys: string): string[] {
  return keys
    .split("+")
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .map(normalizeToken);
}

export interface ResolvedKeyEvent {
  keyId: string;
  token: string;
}

/**
 * Map a DOM `KeyboardEvent.code` (physical key) to the canonical token and
 * key id for Phase 6 key capture. `key` is intentionally not used so the
 * mapping stays independent of layout and shift state.
 */
const CODE_TO_KEY: Record<string, string> = {
  Escape: "escape",
  Backspace: "backspace",
  Tab: "tab",
  CapsLock: "caps-lock",
  Enter: "return",
  NumpadEnter: "return",
  Space: "space",
  Delete: "delete",
  Home: "home",
  End: "end",
  ArrowLeft: "arrow-left",
  ArrowRight: "arrow-right",
  ArrowUp: "arrow-up",
  ArrowDown: "arrow-down",
  ShiftLeft: "shift-left",
  ShiftRight: "shift-right",
  ControlLeft: "ctrl-left",
  ControlRight: "ctrl-right",
  AltLeft: "alt-left",
  AltRight: "alt-right",
  MetaLeft: "super-left",
  MetaRight: "super-left",
  IntlBackslash: "backslash",
  Minus: "minus",
  Equal: "equal",
  BracketLeft: "bracket-left",
  BracketRight: "bracket-right",
  Backslash: "backslash",
  Semicolon: "semicolon",
  Quote: "quote",
  Backquote: "grave",
  Comma: "comma",
  Period: "period",
  Slash: "slash",
  AudioVolumeUp: "media-volume-up",
  AudioVolumeDown: "media-volume-down",
  AudioVolumeMute: "media-mute",
  BrightnessUp: "media-brightness-up",
  BrightnessDown: "media-brightness-down",
};

for (let i = 1; i <= 12; i += 1) {
  CODE_TO_KEY[`F${i}`] = `f${i}`;
}
for (let i = 0; i <= 9; i += 1) {
  CODE_TO_KEY[`Digit${i}`] = `digit-${i}`;
}
for (const letter of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") {
  CODE_TO_KEY[`Key${letter}`] = `key-${letter.toLowerCase()}`;
}

export function resolveKeyCode(code: string): ResolvedKeyEvent | undefined {
  const keyId = CODE_TO_KEY[code];
  if (!keyId) return undefined;
  const key = keysById.get(keyId);
  if (key) return { keyId: key.id, token: normalizeToken(key.token) };
  const virtualToken = VIRTUAL_KEY_TOKENS[keyId];
  if (virtualToken) return { keyId, token: virtualToken };
  return undefined;
}

export function keyIdForCode(code: string): string | undefined {
  return resolveKeyCode(code)?.keyId;
}

export function tokenForKeyCode(code: string): string | undefined {
  return resolveKeyCode(code)?.token;
}
