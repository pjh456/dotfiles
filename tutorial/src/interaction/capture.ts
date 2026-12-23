export interface KeyboardLockLike {
  lock?: () => Promise<void>;
  unlock?: () => void;
}

export interface FullscreenLike {
  readonly fullscreenElement?: unknown;
  exitFullscreen?: () => Promise<void>;
}

/** True only for a fresh Escape press (auto-repeat is ignored). */
export function isFreshEscape(
  event: Pick<KeyboardEvent, "key" | "code" | "repeat">,
): boolean {
  return !event.repeat && (event.key === "Escape" || event.code === "Escape");
}

/** Release the browser keyboard lock, ignoring unsupported or stale locks. */
export function releaseKeyboardLock(
  keyboard: KeyboardLockLike | undefined,
): void {
  try {
    keyboard?.unlock?.();
  } catch {
    // The lock may already be released by the browser.
  }
}

/** Unlock the keyboard and leave fullscreen when capture still owns it. */
export async function exitCapture({
  keyboard,
  fullscreen,
}: {
  keyboard?: KeyboardLockLike;
  fullscreen?: FullscreenLike;
}): Promise<void> {
  releaseKeyboardLock(keyboard);
  if (!fullscreen?.fullscreenElement) return;
  try {
    await fullscreen.exitFullscreen?.();
  } catch {
    // Ignore exit failures after the browser already left fullscreen.
  }
}
