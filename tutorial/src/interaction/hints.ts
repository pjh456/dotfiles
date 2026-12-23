import {
  activeBindings,
  isModifierToken,
  type BindingModel,
} from "./model";
import { normalizeToken } from "../keyboard/tokens";

export interface HintQuery {
  activeSubmap: string | null;
  heldTokens: ReadonlySet<string>;
  overlayOpen?: boolean;
}

/**
 * Compute which canonical key tokens should breathe on the 3D keyboard.
 *
 * - No modifiers held outside a submap: calm, no hints.
 * - In a submap with no modifier held: keys of modifier-free bindings.
 * - Held modifiers: only bindings whose required modifiers contain every
 *   held modifier are reachable. If such a binding still misses modifiers,
 *   the missing modifier keys are hinted; otherwise its completing key is
 *   hinted. Already-held tokens are never hinted.
 * - An open overlay card pauses all hints.
 */
export function computeHints(
  model: BindingModel,
  query: HintQuery,
): Set<string> {
  if (query.overlayOpen) return new Set();

  const held = new Set<string>();
  for (const token of query.heldTokens) held.add(normalizeToken(token));
  const heldModifiers = [...held].filter(isModifierToken);
  const bindings = activeBindings(model, query.activeSubmap);
  const hints = new Set<string>();

  if (heldModifiers.length === 0) {
    if (!query.activeSubmap || !model.submaps[query.activeSubmap]) {
      return hints;
    }
    for (const binding of bindings) {
      if (binding.modifiers.length === 0 && !held.has(binding.key)) {
        hints.add(binding.key);
      }
    }
    return hints;
  }

  for (const binding of bindings) {
    if (!heldModifiers.every((modifier) => binding.modifiers.includes(modifier))) {
      continue;
    }
    const missing = binding.modifiers.filter(
      (modifier) => !held.has(modifier),
    );
    if (missing.length > 0) {
      for (const modifier of missing) {
        if (!held.has(modifier)) hints.add(modifier);
      }
      continue;
    }
    if (!held.has(binding.key)) hints.add(binding.key);
  }
  return hints;
}
