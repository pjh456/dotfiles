import {
  getKeyById,
  getKeysByToken,
  keyIdForToken,
  normalizeToken,
  resolveKeyCode,
  tokenForKeyId,
} from "../keyboard/model";
import { computeHints } from "./hints";
import {
  isModifierToken,
  matchBinding,
  type BindingModel,
  type NormalizedBinding,
} from "./model";

export interface InteractionSnapshot {
  /** Visual key targets for KeyboardStage: key ids (physical/pointer) and canonical tokens (sticky modifiers). */
  pressedTokens: ReadonlySet<string>;
  /** Canonical tokens currently held through physical keys, pointer taps or sticky locks. */
  heldTokens: ReadonlySet<string>;
  stickyModifiers: ReadonlySet<string>;
  activeSubmap: string | null;
  overlay: NormalizedBinding | null;
  hints: ReadonlySet<string>;
}

export type InteractionResult =
  | { type: "ignored" }
  | { type: "pressed" }
  | { type: "toggled"; modifier: string; locked: boolean }
  | { type: "triggered"; binding: NormalizedBinding }
  | { type: "repeat"; binding: NormalizedBinding }
  | { type: "closed" };

export type EffectHandler = (binding: NormalizedBinding) => void;

function sameStringSet(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  if (a === b) return true;
  if (a.size !== b.size) return false;
  for (const value of a) {
    if (!b.has(value)) return false;
  }
  return true;
}

/**
 * Pure keyboard interaction state machine.
 *
 * State is split into physical key ids, pointer-held key ids and sticky
 * modifier tokens mapped to the physical side that owns the lock. Binding
 * matching unions the canonical tokens, while the visual pressed set keeps
 * physical key ids so only the side that was pressed or clicked moves. There
 * is one sticky lock per modifier: clicking the other side switches the lock
 * to that side, and clicking the owning side again releases it. Overlay cards
 * are modal: only Enter or OK closes them, transient presses are consumed on
 * close, and sticky locks survive so the user can try another shortcut with
 * the same modifier.
 */
export class InteractionController {
  private readonly model: BindingModel;
  private effectHandler: EffectHandler | null = null;
  private readonly listeners = new Set<() => void>();
  private readonly physicalKeys = new Set<string>();
  private readonly pointerKeys = new Set<string>();
  /** Canonical modifier token -> physical key id that owns the sticky lock. */
  private readonly stickyModifiers = new Map<string, string>();
  /** Keys consumed by closing a card; ignored until their keyup arrives. */
  private readonly suppressedKeys = new Set<string>();
  private overlay: NormalizedBinding | null = null;
  private activeSubmap: string | null = null;
  private snapshot: InteractionSnapshot;

  constructor(model: BindingModel, effectHandler: EffectHandler | null = null) {
    this.model = model;
    this.effectHandler = effectHandler;
    this.snapshot = this.buildSnapshot();
  }

  setEffectHandler(handler: EffectHandler | null): void {
    this.effectHandler = handler;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): InteractionSnapshot => this.snapshot;

  private heldTokens(): Set<string> {
    const tokens = new Set<string>(this.stickyModifiers.keys());
    for (const keyId of this.physicalKeys) {
      const token = tokenForKeyId(keyId);
      if (token) tokens.add(token);
    }
    for (const keyId of this.pointerKeys) {
      const token = tokenForKeyId(keyId);
      if (token) tokens.add(token);
    }
    return tokens;
  }

  private pressedTargets(): Set<string> {
    const pressed = new Set<string>();
    for (const keyId of this.stickyModifiers.values()) pressed.add(keyId);
    for (const keyId of this.physicalKeys) pressed.add(keyId);
    for (const keyId of this.pointerKeys) pressed.add(keyId);
    return pressed;
  }

  private buildSnapshot(): InteractionSnapshot {
    const heldTokens = this.heldTokens();
    return {
      pressedTokens: this.pressedTargets(),
      heldTokens,
      stickyModifiers: new Set(this.stickyModifiers.keys()),
      activeSubmap: this.activeSubmap,
      overlay: this.overlay,
      hints: computeHints(this.model, {
        activeSubmap: this.activeSubmap,
        heldTokens,
        overlayOpen: this.overlay !== null,
      }),
    };
  }

  private refresh(): void {
    const next = this.buildSnapshot();
    // Press changes often leave the hint set untouched; reusing its identity
    // lets the memoized 3D scene skip reconciliation for unaffected frames.
    if (sameStringSet(this.snapshot.hints, next.hints)) {
      next.hints = this.snapshot.hints;
    }
    this.snapshot = next;
    for (const listener of this.listeners) listener();
  }

  private emitEffect(binding: NormalizedBinding): void {
    this.effectHandler?.(binding);
  }

  private updateSubmap(binding: NormalizedBinding): void {
    const action = binding.action;
    if (action.type !== "dsp" || action.path !== "submap") return;
    const target = action.args;
    if (target === "reset") {
      this.activeSubmap = null;
    } else if (
      typeof target === "string" &&
      Object.prototype.hasOwnProperty.call(this.model.submaps, target)
    ) {
      this.activeSubmap = target;
      // Sticky modifiers that triggered the submap are consumed so the
      // submap's own modifier-free bindings (arrows, Escape) become reachable
      // and breathe as hints once the card closes.
      this.stickyModifiers.clear();
    }
  }

  private trigger(binding: NormalizedBinding): void {
    this.updateSubmap(binding);
    this.overlay = binding;
    this.emitEffect(binding);
    this.refresh();
  }

  keyDown(
    code: string,
    options: { repeat?: boolean } = {},
  ): InteractionResult {
    const resolved = resolveKeyCode(code);
    if (!resolved) return { type: "ignored" };
    const { keyId, token } = resolved;
    const repeat = options.repeat === true;

    if (repeat) {
      // Only a physically held key can auto-repeat, and repeat events never
      // reopen or alter cards. Repeating bindings still fire their effect.
      if (!this.physicalKeys.has(keyId)) return { type: "ignored" };
      const binding = matchBinding(
        this.model,
        this.activeSubmap,
        this.heldTokens(),
      );
      if (
        binding &&
        binding.repeating &&
        !isModifierToken(token) &&
        binding.key === token
      ) {
        this.emitEffect(binding);
        return { type: "repeat", binding };
      }
      return { type: "ignored" };
    }

    if (this.overlay) {
      if (token === "Return") {
        this.closeOverlayInternal(keyId);
        return { type: "closed" };
      }
      return { type: "ignored" };
    }

    if (this.suppressedKeys.has(keyId)) return { type: "ignored" };

    if (isModifierToken(token)) {
      if (this.physicalKeys.has(keyId)) return { type: "ignored" };
      this.physicalKeys.add(keyId);
      this.refresh();
      return { type: "pressed" };
    }

    if (this.physicalKeys.has(keyId)) return { type: "ignored" };
    this.physicalKeys.add(keyId);
    const binding = matchBinding(
      this.model,
      this.activeSubmap,
      this.heldTokens(),
    );
    if (binding) {
      this.trigger(binding);
      return { type: "triggered", binding };
    }
    this.refresh();
    return { type: "pressed" };
  }

  keyUp(code: string): void {
    const resolved = resolveKeyCode(code);
    if (!resolved) return;
    this.suppressedKeys.delete(resolved.keyId);
    if (this.physicalKeys.delete(resolved.keyId)) this.refresh();
  }

  private resolvePointerKeyId(
    token: string,
    rawKeyId: string | undefined,
  ): string | undefined {
    if (
      rawKeyId &&
      getKeyById(rawKeyId) &&
      tokenForKeyId(rawKeyId) === token
    ) {
      return rawKeyId;
    }
    return keyIdForToken(token);
  }

  pointerDown(rawToken: string, rawKeyId?: string): InteractionResult {
    const token = normalizeToken(rawToken);
    if (getKeysByToken(token).length === 0) return { type: "ignored" };
    if (this.overlay) return { type: "ignored" };

    if (isModifierToken(token)) {
      const keyId = this.resolvePointerKeyId(token, rawKeyId);
      if (!keyId) return { type: "ignored" };
      if (this.stickyModifiers.get(token) === keyId) {
        this.stickyModifiers.delete(token);
        this.refresh();
        return { type: "toggled", modifier: token, locked: false };
      }
      this.stickyModifiers.set(token, keyId);
      this.refresh();
      return { type: "toggled", modifier: token, locked: true };
    }

    const keyId = this.resolvePointerKeyId(token, rawKeyId);
    if (!keyId) return { type: "ignored" };
    if (this.pointerKeys.has(keyId)) return { type: "ignored" };
    this.pointerKeys.add(keyId);
    const binding = matchBinding(
      this.model,
      this.activeSubmap,
      this.heldTokens(),
    );
    if (binding) {
      this.trigger(binding);
      return { type: "triggered", binding };
    }
    this.refresh();
    return { type: "pressed" };
  }

  pointerUp(rawToken: string, rawKeyId?: string): void {
    const token = normalizeToken(rawToken);
    if (isModifierToken(token)) return;
    const keyId = this.resolvePointerKeyId(token, rawKeyId);
    if (keyId && this.pointerKeys.delete(keyId)) this.refresh();
  }

  closeOverlay(): void {
    if (!this.overlay) return;
    this.closeOverlayInternal();
  }

  private closeOverlayInternal(consumeKeyId?: string): void {
    this.overlay = null;
    // Consume transient keys held at close time; sticky locks remain so the
    // user can immediately try another shortcut with the same modifier.
    this.physicalKeys.clear();
    this.pointerKeys.clear();
    if (consumeKeyId) this.suppressedKeys.add(consumeKeyId);
    this.refresh();
  }

  /** Clear physical keys, pointer presses and sticky locks (window blur). */
  clearAll(): void {
    if (
      this.physicalKeys.size === 0 &&
      this.pointerKeys.size === 0 &&
      this.stickyModifiers.size === 0 &&
      this.suppressedKeys.size === 0
    ) {
      return;
    }
    this.physicalKeys.clear();
    this.pointerKeys.clear();
    this.stickyModifiers.clear();
    this.suppressedKeys.clear();
    this.refresh();
  }
}
