import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from "react";
import { bundle } from "../data/bundle";
import { useDesktopActions } from "../desktop/DesktopContext";
import { resolveKeyCode } from "../keyboard/tokens";
import { InteractionController } from "./controller";
import { applyDesktopEffect, resolveDesktopEffect } from "./effects";
import { buildBindingModel, submapStatusLabel } from "./model";
import { hintAccentColor } from "./visual";

export function useKeyboardInteraction() {
  const model = useMemo(() => buildBindingModel(bundle.bindings), []);
  const hintColor = useMemo(() => hintAccentColor(bundle.appearance), []);
  const actions = useDesktopActions();
  const actionsRef = useRef(actions);
  actionsRef.current = actions;

  const controllerRef = useRef<InteractionController | null>(null);
  if (!controllerRef.current) {
    controllerRef.current = new InteractionController(model, (binding) => {
      const effect = resolveDesktopEffect(binding.action);
      if (effect) applyDesktopEffect(actionsRef.current, effect);
    });
  }
  const controller = controllerRef.current;

  const snapshot = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
    controller.getSnapshot,
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing) return;
      if (!resolveKeyCode(event.code)) return;
      if (event.cancelable) event.preventDefault();
      controller.keyDown(event.code, { repeat: event.repeat });
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.isComposing) return;
      if (!resolveKeyCode(event.code)) return;
      if (event.cancelable) event.preventDefault();
      controller.keyUp(event.code);
    };
    const onBlur = () => controller.clearAll();
    const onVisibility = () => {
      if (document.hidden) controller.clearAll();
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [controller]);

  const onKeyPointerDown = useCallback(
    (token: string, keyId?: string) => {
      controller.pointerDown(token, keyId);
    },
    [controller],
  );
  const onKeyPointerUp = useCallback(
    (token: string, keyId?: string) => {
      controller.pointerUp(token, keyId);
    },
    [controller],
  );
  const closeOverlay = useCallback(() => {
    controller.closeOverlay();
  }, [controller]);

  const submapHint = useMemo(
    () => submapStatusLabel(model, snapshot.activeSubmap),
    [model, snapshot.activeSubmap],
  );

  return {
    hintColor,
    pressedTokens: snapshot.pressedTokens,
    hintTokens: snapshot.hints,
    overlay: snapshot.overlay,
    activeSubmap: snapshot.activeSubmap,
    submapHint,
    onKeyPointerDown,
    onKeyPointerUp,
    closeOverlay,
  };
}
