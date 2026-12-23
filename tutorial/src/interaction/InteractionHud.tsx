import type { KeyboardViewMode } from "../keyboard/view";
import { useFullscreenCapture } from "./useFullscreenCapture";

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
  const { capturing, message, supported, toggleCapture } =
    useFullscreenCapture();
  const viewLabel = viewMode === "3d" ? "平面视图" : "3D 视图";
  const viewToggleTitle =
    viewMode === "3d"
      ? "切换到平面键盘视图"
      : webglSupported
        ? "切换到 3D 键盘视图"
        : "当前浏览器不支持 WebGL，无法切换到 3D 视图";
  const status = message || notice || "";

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
