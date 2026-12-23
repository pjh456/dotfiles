import type { KeyDef } from "./layout";
import { normalizeToken, resolveKeyIds } from "./tokens";

export interface KeyboardPointerCallbacks {
  onKeyPointerDown?: (token: string, keyId?: string) => void;
  onKeyPointerUp?: (token: string, keyId?: string) => void;
}

interface ActivePointer {
  keyId: string;
  token: string;
}

export const PRESS_SPRING_STIFFNESS = 560;
export const PRESS_SPRING_DAMPING = 38;

/**
 * Mutable press state shared between React props, imperative calls and
 * pointer events. Keeping it in a plain store avoids re-rendering the
 * three.js scene when a key goes down; the render loop reads the store
 * directly and is nudged through `invalidate`.
 */
export class KeyboardPressStore {
  readonly localPressed = new Set<string>();
  readonly controlledPressed = new Set<string>();
  readonly imperativePressed = new Set<string>();
  readonly activePointers = new Map<number, ActivePointer>();
  callbacks: KeyboardPointerCallbacks = {};
  invalidate: (() => void) | null = null;

  isPressed(keyId: string): boolean {
    return (
      this.localPressed.has(keyId) ||
      this.controlledPressed.has(keyId) ||
      this.imperativePressed.has(keyId)
    );
  }

  setCallbacks(callbacks: KeyboardPointerCallbacks) {
    this.callbacks = callbacks;
  }

  setControlled(tokens?: ReadonlySet<string>) {
    const next = new Set<string>();
    if (tokens) {
      for (const token of tokens) {
        for (const keyId of resolveKeyIds(token)) next.add(keyId);
      }
    }
    if (
      next.size === this.controlledPressed.size &&
      [...next].every((keyId) => this.controlledPressed.has(keyId))
    ) {
      return;
    }
    this.controlledPressed.clear();
    for (const keyId of next) this.controlledPressed.add(keyId);
    this.invalidate?.();
  }

  pointerDown(key: KeyDef, pointerId: number) {
    if (this.activePointers.has(pointerId)) {
      this.pointerUp(pointerId);
    }
    const token = normalizeToken(key.token);
    this.localPressed.add(key.id);
    this.activePointers.set(pointerId, { keyId: key.id, token });
    this.callbacks.onKeyPointerDown?.(token, key.id);
    this.invalidate?.();
  }

  pointerUp(pointerId: number) {
    const active = this.activePointers.get(pointerId);
    if (!active) return;
    this.activePointers.delete(pointerId);
    const stillHeld = [...this.activePointers.values()].some(
      (entry) => entry.keyId === active.keyId,
    );
    if (!stillHeld) this.localPressed.delete(active.keyId);
    this.callbacks.onKeyPointerUp?.(active.token, active.keyId);
    this.invalidate?.();
  }

  clearPointers() {
    for (const pointerId of [...this.activePointers.keys()]) {
      this.pointerUp(pointerId);
    }
  }

  press(target: string): boolean {
    const keyIds = resolveKeyIds(target);
    if (keyIds.length === 0) return false;
    let changed = false;
    for (const keyId of keyIds) {
      if (!this.imperativePressed.has(keyId)) {
        this.imperativePressed.add(keyId);
        changed = true;
      }
    }
    if (changed) this.invalidate?.();
    return changed;
  }

  release(target: string): boolean {
    const keyIds = resolveKeyIds(target);
    let changed = false;
    for (const keyId of keyIds) {
      if (this.imperativePressed.delete(keyId)) changed = true;
    }
    if (changed) this.invalidate?.();
    return changed;
  }

  clearImperative() {
    if (this.imperativePressed.size === 0) return;
    this.imperativePressed.clear();
    this.invalidate?.();
  }
}
