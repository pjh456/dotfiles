import type {
  BindingAction,
  BindingsBundle,
  KeyBinding,
  LocalizedText,
} from "../data/types";
import { normalizeToken, parseBindingKeys } from "../keyboard/tokens";

export const MODIFIER_TOKENS: ReadonlySet<string> = new Set([
  "SUPER",
  "SHIFT",
  "CTRL",
  "ALT",
]);

export function isModifierToken(token: string): boolean {
  return MODIFIER_TOKENS.has(normalizeToken(token));
}

export type BindingScope = "global" | "submap";

export interface NormalizedBinding {
  /** Stable identifier unique within the model. */
  id: string;
  /** Original binding string from the bundle. */
  keys: string;
  /** Canonical tokens in binding order. */
  tokens: readonly string[];
  /** Order-independent exact token set. */
  tokenSet: ReadonlySet<string>;
  /** Canonical signature used for exact-set matching. */
  signature: string;
  /** Required modifier tokens (canonical order as written). */
  modifiers: readonly string[];
  /** The single non-modifier key token that completes the binding. */
  key: string;
  title: LocalizedText;
  desc: LocalizedText;
  group: string;
  action: BindingAction;
  options: Record<string, unknown>;
  repeating: boolean;
  scope: BindingScope;
  submap?: string;
}

export interface NormalizedSubmap {
  name: string;
  title: LocalizedText;
  desc: LocalizedText;
  bindings: readonly NormalizedBinding[];
}

export interface BindingModel {
  global: readonly NormalizedBinding[];
  submaps: Readonly<Record<string, NormalizedSubmap>>;
}

function signatureFor(tokens: readonly string[]): string {
  return [...tokens].sort().join("\u0000");
}

function normalizeBinding(
  binding: KeyBinding,
  scope: BindingScope,
  submapName: string | undefined,
  index: number,
): NormalizedBinding {
  const tokens = parseBindingKeys(binding.keys);
  const uniqueTokens = new Set(tokens);
  if (uniqueTokens.size !== tokens.length) {
    throw new Error(`duplicate key token in binding: ${binding.keys}`);
  }
  const modifiers = tokens.filter(isModifierToken);
  const nonModifiers = tokens.filter((token) => !isModifierToken(token));
  if (nonModifiers.length !== 1) {
    throw new Error(
      `binding must have exactly one non-modifier key: ${binding.keys}`,
    );
  }
  const id = `${scope}:${submapName ?? "global"}:${index}:${binding.keys}`;
  return {
    id,
    keys: binding.keys,
    tokens,
    tokenSet: uniqueTokens,
    signature: signatureFor(tokens),
    modifiers,
    key: nonModifiers[0]!,
    title: binding.title,
    desc: binding.desc,
    group: binding.group,
    action: binding.action,
    options: binding.options,
    repeating: binding.options.repeating === true,
    scope,
    ...(submapName ? { submap: submapName } : {}),
  };
}

/**
 * Normalize every global binding and submap binding once. The original
 * binding data is kept intact for the overlay card and action handling.
 */
export function buildBindingModel(bindings: BindingsBundle): BindingModel {
  const global = bindings.bindings.map((binding, index) =>
    normalizeBinding(binding, "global", undefined, index),
  );
  const submaps: Record<string, NormalizedSubmap> = {};
  for (const [name, submap] of Object.entries(bindings.submaps)) {
    submaps[name] = {
      name,
      title: submap.title,
      desc: submap.desc,
      bindings: submap.bindings.map((binding, index) =>
        normalizeBinding(binding, "submap", name, index),
      ),
    };
  }
  return { global, submaps };
}

export function activeBindings(
  model: BindingModel,
  activeSubmap: string | null,
): readonly NormalizedBinding[] {
  if (activeSubmap) {
    const submap = model.submaps[activeSubmap];
    if (submap) return submap.bindings;
  }
  return model.global;
}

/**
 * Exact-set binding match: the held tokens must equal the binding's tokens.
 * Extra or missing modifiers never match.
 */
export function matchBinding(
  model: BindingModel,
  activeSubmap: string | null,
  heldTokens: ReadonlySet<string>,
): NormalizedBinding | null {
  const signature = signatureFor(
    [...heldTokens].map((token) => normalizeToken(token)),
  );
  return (
    activeBindings(model, activeSubmap).find(
      (binding) => binding.signature === signature,
    ) ?? null
  );
}

const KEY_LABELS: Readonly<Record<string, string>> = {
  SUPER: "Super",
  SHIFT: "Shift",
  CTRL: "Ctrl",
  ALT: "Alt",
  Return: "Enter",
  Escape: "Esc",
  Backspace: "Backspace",
  Delete: "Delete",
  Space: "Space",
  Tab: "Tab",
  CapsLock: "Caps Lock",
  Left: "←",
  Right: "→",
  Up: "↑",
  Down: "↓",
  XF86AudioRaiseVolume: "Volume up",
  XF86AudioLowerVolume: "Volume down",
  XF86AudioMute: "Mute",
  XF86MonBrightnessUp: "Brightness up",
  XF86MonBrightnessDown: "Brightness down",
};

/** Human-readable label for a canonical key token. */
export function formatKeyToken(token: string): string {
  const canonical = normalizeToken(token);
  return KEY_LABELS[canonical] ?? canonical;
}

export function formatBindingTokens(binding: NormalizedBinding): string[] {
  return binding.tokens.map(formatKeyToken);
}

export function formatBindingLabel(binding: NormalizedBinding): string {
  return formatBindingTokens(binding).join(" + ");
}

/**
 * Short Chinese status derived from the active submap's own bundle title and
 * its modifier-free reset key, e.g. "缩放模式 · Esc 退出".
 */
export function submapStatusLabel(
  model: BindingModel,
  activeSubmap: string | null,
): string | null {
  if (!activeSubmap) return null;
  const submap = model.submaps[activeSubmap];
  if (!submap) return null;
  const resets = submap.bindings.filter(
    (binding) =>
      binding.action.type === "dsp" &&
      binding.action.path === "submap" &&
      binding.action.args === "reset",
  );
  const reset =
    resets.find((binding) => binding.modifiers.length === 0) ?? resets[0];
  if (!reset) return submap.title.zh;
  return `${submap.title.zh} · ${formatBindingLabel(reset)} 退出`;
}
