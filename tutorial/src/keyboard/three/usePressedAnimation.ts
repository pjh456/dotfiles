import { useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type * as THREE from "three";
import {
  PRESS_SPRING_DAMPING,
  PRESS_SPRING_STIFFNESS,
  type KeyboardPressStore,
} from "../model/press";
import { PRESS_TRAVEL } from "./geometry";

type KeyRefs = RefObject<Map<string, THREE.Group>>;

interface SpringState {
  offset: number;
  velocity: number;
}

/**
 * Single render-loop pass driving the press animation of a group of keycaps.
 * Keys settle at y = baseY or baseY - PRESS_TRAVEL and the loop asks R3F for
 * another frame only while a spring is moving.
 */
export function usePressedAnimation(
  store: KeyboardPressStore,
  refs: KeyRefs,
  baseY: number,
  active = true,
) {
  const { invalidate } = useThree();
  const springs = useRef(new Map<string, SpringState>());

  useFrame((_, delta) => {
    if (!active) return;
    const dt = Math.min(Math.max(delta, 0.001), 0.04);
    const substeps = Math.max(1, Math.ceil(dt / 0.008));
    const step = dt / substeps;
    let animating = false;

    for (const [keyId, group] of refs.current) {
      let spring = springs.current.get(keyId);
      if (!spring) {
        spring = { offset: 0, velocity: 0 };
        springs.current.set(keyId, spring);
      }
      const target = store.isPressed(keyId) ? 1 : 0;
      if (spring.offset === target && spring.velocity === 0) {
        group.position.y = baseY - PRESS_TRAVEL * target;
        continue;
      }

      for (let i = 0; i < substeps; i += 1) {
        const force =
          -PRESS_SPRING_STIFFNESS * (spring.offset - target) -
          PRESS_SPRING_DAMPING * spring.velocity;
        spring.velocity += force * step;
        spring.offset += spring.velocity * step;
      }
      if (
        Math.abs(spring.offset - target) < 0.0006 &&
        Math.abs(spring.velocity) < 0.02
      ) {
        spring.offset = target;
        spring.velocity = 0;
      } else {
        animating = true;
      }
      group.position.y = baseY - PRESS_TRAVEL * spring.offset;
    }

    if (animating) invalidate();
  });
}
