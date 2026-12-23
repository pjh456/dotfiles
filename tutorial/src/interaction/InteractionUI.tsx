import {
  useEffect,
  useId,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";
import {
  formatBindingTokens,
  type NormalizedBinding,
} from "./model";

interface KeyboardLockLike {
  lock?: () => Promise<void>;
  unlock?: () => void;
}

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

  return (
    <div className="shortcut-overlay">
      <div
        className="shortcut-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        data-binding={binding.keys}
      >
        <div
          className="shortcut-card__keys"
          aria-label={`按键 ${labels.join(" + ")}`}
        >
          {labels.map((label, index) => (
            <span className="shortcut-key" key={`${binding.id}:${index}`}>
              {label}
            </span>
          ))}
        </div>
        <div className="shortcut-card__eyebrow">{binding.title.en}</div>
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

export function InteractionHud({ submapHint }: { submapHint: string | null }) {
  const [capturing, setCapturing] = useState(false);
  const [message, setMessage] = useState("");
  const supported = captureSupported();

  useEffect(() => {
    if (!capturing) return;
    const onFullscreenChange = () => {
      if (document.fullscreenElement) return;
      try {
        getKeyboardLock()?.unlock?.();
      } catch {
        // The lock may already be released by the browser.
      }
      setCapturing(false);
      setMessage("已退出全屏捕获");
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () =>
      document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, [capturing]);

  useEffect(
    () => () => {
      try {
        getKeyboardLock()?.unlock?.();
      } catch {
        // Ignore cleanup failures on unsupported browsers.
      }
    },
    [],
  );

  const toggleCapture = async (event: ReactMouseEvent<HTMLButtonElement>) => {
    event.currentTarget.blur();
    const keyboard = getKeyboardLock();
    if (capturing) {
      try {
        keyboard?.unlock?.();
      } catch {
        // Ignore unlock failures.
      }
      if (document.fullscreenElement) {
        try {
          await document.exitFullscreen();
        } catch {
          // Ignore exit failures.
        }
      }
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
      try {
        keyboard.unlock?.();
      } catch {
        // Ignore unlock failures after a rejected lock request.
      }
      if (document.fullscreenElement) {
        try {
          await document.exitFullscreen();
        } catch {
          // Ignore exit failures after a rejected lock request.
        }
      }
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
      <div className="interaction-strip">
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
        {message ? (
          <span
            className="interaction-strip__status"
            role="status"
            aria-live="polite"
          >
            {message}
          </span>
        ) : null}
      </div>
    </div>
  );
}
