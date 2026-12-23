import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";
import {
  exitCapture,
  isFreshEscape,
  releaseKeyboardLock,
  type KeyboardLockLike,
} from "./capture";
import {
  formatBindingTokens,
  type NormalizedBinding,
} from "./model";
import type { KeyboardViewMode } from "../keyboard/viewMode";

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

function ShortcutCard({
  binding,
  onClose,
}: {
  binding: NormalizedBinding;
  onClose: () => void;
}) {
  const titleId = useId();
  const descId = useId();
  const okRef = useRef<HTMLButtonElement>(null);
  const labels = formatBindingTokens(binding);

  useEffect(() => {
    okRef.current?.focus({ preventScroll: true });
  }, [binding.id]);

  const onDialogKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    // Only the OK button is focusable inside the modal card; keep Tab there.
    if (event.key !== "Tab") return;
    event.preventDefault();
    okRef.current?.focus({ preventScroll: true });
  };

  return (
    <div className="shortcut-overlay">
      <div
        className="shortcut-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        data-binding={binding.keys}
        onKeyDown={onDialogKeyDown}
      >
        <div
          className="shortcut-card__keys"
          role="group"
          aria-label={`按键 ${labels.join(" + ")}`}
        >
          {labels.map((label, index) => (
            <span className="shortcut-key" key={`${binding.id}:${index}`}>
              {label}
            </span>
          ))}
        </div>
        <div className="shortcut-card__eyebrow" lang="en">
          {binding.title.en}
        </div>
        <h2 id={titleId} className="shortcut-card__title">
          {binding.title.zh}
        </h2>
        <p id={descId} className="shortcut-card__desc">
          {binding.desc.zh}
        </p>
        <div className="shortcut-card__footer">
          <button
            ref={okRef}
            type="button"
            className="shortcut-card__ok"
            aria-keyshortcuts="Enter"
            onClick={onClose}
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
}

export function ShortcutCardOverlay({
  binding,
  onClose,
}: {
  binding: NormalizedBinding | null;
  onClose: () => void;
}) {
  if (!binding) return null;
  return <ShortcutCard key={binding.id} binding={binding} onClose={onClose} />;
}

export interface InteractionHudProps {
  submapHint: string | null;
  viewMode: KeyboardViewMode;
  webglSupported: boolean;
  onToggleViewMode: () => void;
  notice?: string | null;
}

export function InteractionHud({
  submapHint,
  viewMode,
  webglSupported,
  onToggleViewMode,
  notice,
}: InteractionHudProps) {
  const [capturing, setCapturing] = useState(false);
  const [message, setMessage] = useState("");
  const supported = captureSupported();
  const viewLabel = viewMode === "3d" ? "平面视图" : "3D 视图";
  const viewToggleTitle =
    viewMode === "3d"
      ? "切换到平面键盘视图"
      : webglSupported
        ? "切换到 3D 键盘视图"
        : "当前浏览器不支持 WebGL，无法切换到 3D 视图";
  const status = message || notice || "";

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

  return (
    <div className="interaction-hud">
      {submapHint ? (
        <div className="interaction-submap" role="status" aria-live="polite">
          {submapHint}
        </div>
      ) : null}
      <div
        className="interaction-strip"
        role="group"
        aria-label="快捷键操作提示"
      >
        <span className="interaction-strip__hint">
          点击修饰键可锁定，再按目标键或点击键帽；Enter 关闭卡片
        </span>
        <button
          type="button"
          className={`interaction-capture${capturing ? " is-active" : ""}${
            supported ? "" : " is-unsupported"
          }`}
          aria-pressed={capturing}
          data-supported={supported ? "true" : "false"}
          title={
            supported
              ? "请求全屏并锁定键盘（navigator.keyboard.lock）"
              : "此浏览器不支持键盘锁定，可直接点击键帽"
          }
          onClick={toggleCapture}
        >
          {capturing ? "退出捕获" : "全屏捕获"}
        </button>
        <button
          type="button"
          className={`interaction-view-toggle${
            webglSupported ? "" : " is-unsupported"
          }`}
          data-view-toggle="true"
          data-view-mode={viewMode}
          disabled={!webglSupported}
          title={viewToggleTitle}
          onClick={onToggleViewMode}
        >
          {viewLabel}
        </button>
        {status ? (
          <span
            className="interaction-strip__status"
            role="status"
            aria-live="polite"
          >
            {status}
          </span>
        ) : null}
      </div>
    </div>
  );
}
