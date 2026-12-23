import { useEffect, useId, useRef } from "react";
import {
  formatBindingTokens,
  type NormalizedBinding,
} from "./model";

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
      </div>
    </div>
  );
}
