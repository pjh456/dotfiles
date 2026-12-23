import { useEffect, useId, useRef, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { formatBindingTokens, type NormalizedBinding } from "./model";

/** Modal card showing the triggered binding; Enter or OK closes it. */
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
