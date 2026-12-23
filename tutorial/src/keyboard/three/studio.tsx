import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/** Generates a local studio environment map for metal reflections without
 * fetching any remote HDRI. */
export function StudioEnvironment() {
  const { gl, scene, invalidate } = useThree();

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const target = pmrem.fromScene(room, 0.04);
    scene.environment = target.texture;
    scene.environmentIntensity = 0.32;
    invalidate();
    return () => {
      if (scene.environment === target.texture) scene.environment = null;
      target.dispose();
      pmrem.dispose();
      room.dispose();
    };
  }, [gl, scene, invalidate]);

  return null;
}

export function StudioLights() {
  return (
    <>
      <hemisphereLight args={["#f4eee4", "#4a4238", 0.2]} />
      <directionalLight
        castShadow
        color="#fff1df"
        intensity={1.35}
        position={[-9, 14, 8]}
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-16}
        shadow-camera-right={16}
        shadow-camera-top={14}
        shadow-camera-bottom={-14}
        shadow-camera-near={1}
        shadow-camera-far={44}
        shadow-bias={-0.0004}
        shadow-normalBias={0.025}
      />
      <directionalLight
        color="#dfe8f4"
        intensity={0.26}
        position={[11, 8, 5]}
      />
      <directionalLight
        color="#ffe8cf"
        intensity={0.34}
        position={[1, 8, -9]}
      />
    </>
  );
}
