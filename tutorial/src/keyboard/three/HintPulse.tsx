import { useEffect, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type * as THREE from "three";
import {
  HINT_PULSE_MAX_INTENSITY,
  HINT_PULSE_MIN_INTENSITY,
  HINT_PULSE_PERIOD_SECONDS,
  HINT_STATIC_INTENSITY,
} from "../model/hintPulse";

type HintMaterials = Map<string, THREE.MeshStandardMaterial>;

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () =>
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener?.("change", update);
    return () => query.removeEventListener?.("change", update);
  }, []);

  return reduced;
}

/**
 * Drives the gentle breathing highlight on hinted keycaps. With hints present
 * the render loop stays awake via invalidate; when hints disappear or for
 * reduced motion only a single wake-up frame is requested.
 */
export function HintPulse({
  hintMaterials,
  active,
}: {
  hintMaterials: HintMaterials;
  active: boolean;
}) {
  const { invalidate } = useThree();
  const reduced = usePrefersReducedMotion();
  const wakeTimer = useRef<number | null>(null);

  useEffect(() => {
    if (active) invalidate();
    return () => {
      if (wakeTimer.current !== null) {
        window.clearTimeout(wakeTimer.current);
        wakeTimer.current = null;
      }
    };
  }, [active, reduced, invalidate]);

  useFrame(({ clock }) => {
    if (!active) return;
    if (reduced) {
      for (const material of hintMaterials.values()) {
        material.emissiveIntensity = HINT_STATIC_INTENSITY;
      }
      return;
    }
    const phase =
      (clock.elapsedTime % HINT_PULSE_PERIOD_SECONDS) /
      HINT_PULSE_PERIOD_SECONDS;
    const wave = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2);
    const intensity =
      HINT_PULSE_MIN_INTENSITY +
      wave * (HINT_PULSE_MAX_INTENSITY - HINT_PULSE_MIN_INTENSITY);
    for (const material of hintMaterials.values()) {
      material.emissiveIntensity = intensity;
    }
    // The breath is a 2.4s sine wave, so ~30fps looks identical while
    // cutting idle GPU work; press springs still drive every frame.
    if (wakeTimer.current === null) {
      wakeTimer.current = window.setTimeout(() => {
        wakeTimer.current = null;
        invalidate();
      }, 33);
    }
  });

  return null;
}
