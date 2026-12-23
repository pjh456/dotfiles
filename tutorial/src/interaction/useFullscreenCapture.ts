import { useEffect, useState, type MouseEvent as ReactMouseEvent } from "react";
import {
  exitCapture,
  isFreshEscape,
  releaseKeyboardLock,
  type KeyboardLockLike,
} from "./capture";

function getKeyboardLock(): KeyboardLockLike | undefined {
  if (typeof navigator === "undefined") return undefined;
  const nav = navigator as Navigator & { keyboard?: KeyboardLockLike };
  return nav.keyboard;
}

function captureSupported(): boolean {
  return (
    typeof navigator !== "undefined" &&
    typeof getKeyboardLock()?.lock === "function" &&
    typeof document !== "undefined" &&
    typeof document.documentElement.requestFullscreen === "function"
  );
}

/**
 * Fullscreen plus keyboard lock capture controls. Escape exits capture before
 * the shortcut controller sees the key, and leaving fullscreen or unmounting
 * always releases a stale keyboard lock.
 */
export function useFullscreenCapture() {
  const [capturing, setCapturing] = useState(false);
  const [message, setMessage] = useState("");
  const supported = captureSupported();

  useEffect(() => {
    if (!capturing) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isFreshEscape(event)) return;
      // Capture Esc takes precedence over the shortcut controller: it exits
      // capture and never reaches the controller's keydown handling (so it
      // cannot also act as a shortcut or submap reset), even with a card open.
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      void exitCapture({ keyboard: getKeyboardLock(), fullscreen: document });
      setCapturing(false);
      setMessage("已退出全屏捕获");
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [capturing]);

  useEffect(() => {
    if (!capturing) return;
    const onFullscreenChange = () => {
      if (document.fullscreenElement) return;
      releaseKeyboardLock(getKeyboardLock());
      setCapturing(false);
      setMessage("已退出全屏捕获");
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () =>
      document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, [capturing]);

  useEffect(
    () => () => {
      releaseKeyboardLock(getKeyboardLock());
    },
    [],
  );

  const toggleCapture = async (event: ReactMouseEvent<HTMLButtonElement>) => {
    event.currentTarget.blur();
    const keyboard = getKeyboardLock();
    if (capturing) {
      await exitCapture({ keyboard, fullscreen: document });
      setCapturing(false);
      setMessage("已退出全屏捕获");
      return;
    }

    if (
      typeof keyboard?.lock !== "function" ||
      typeof document.documentElement.requestFullscreen !== "function"
    ) {
      setMessage("当前浏览器不支持键盘锁定，可直接点击键帽");
      return;
    }

    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
      await keyboard.lock();
      setCapturing(true);
      setMessage("已开启全屏捕获，按 Esc 退出");
    } catch {
      await exitCapture({ keyboard, fullscreen: document });
      setCapturing(false);
      setMessage("全屏捕获不可用，可直接点击键帽");
    }
  };

  return { capturing, message, supported, toggleCapture };
}
