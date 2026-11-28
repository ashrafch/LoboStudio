import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  Mesh,
  PerspectiveCamera,
  ACESFilmicToneMapping,
  type Object3D,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import type { MotionValue } from "motion/react";
import { pose } from "./path";

type Props = {
  progress: MotionValue<number>;
  onReady: () => void;
  onFailure: () => void;
  compact: boolean;
  modelUrl?: string;
  prepare?: (scene: Object3D) => (progress: number) => void;
  cameraProgress?: (progress: number) => number;
  elevation?: (progress: number) => number;
  aimOffset?: (progress: number) => number;
  cameraPose?: (
    camera: PerspectiveCamera,
    progress: number,
    aspect: number,
  ) => void;
  maxDpr?: number;
  inspect?: (
    canvas: HTMLCanvasElement,
    scene: Object3D,
    camera: PerspectiveCamera,
    progress: number,
  ) => void;
};
function Model({
  progress,
  onReady,
  compact,
  modelUrl = "/model.glb",
  prepare,
  cameraProgress,
  aimOffset,
  elevation,
  cameraPose,
  inspect,
}: Props) {
  const { scene } = useLoader(GLTFLoader, modelUrl, (loader) =>
    loader.setMeshoptDecoder(MeshoptDecoder),
  );
  const { camera, gl, size, invalidate, setDpr } = useThree();
  const updateAssembly = useMemo(() => prepare?.(scene), [prepare, scene]);
  const ready = useRef(false),
    slow = useRef(0);
  useLayoutEffect(() => {
    scene.traverse((o) => {
      if (o instanceof Mesh) {
        o.castShadow = !compact;
        o.receiveShadow = !compact;
      }
    });
    invalidate();
    return progress.on("change", () => invalidate());
  }, [scene, progress, compact, invalidate]);
  useEffect(() => {
    invalidate();
  }, [size, compact, invalidate]);
  useFrame((_, dt) => {
    const p = progress.get();
    updateAssembly?.(p);
    if (cameraPose)
      cameraPose(camera as PerspectiveCamera, p, size.width / size.height);
    else
      pose(
        camera as PerspectiveCamera,
        cameraProgress?.(p) ?? p,
        size.width / size.height,
        compact,
        aimOffset?.(p) ?? 0,
        elevation?.(p) ?? 0,
      );
    inspect?.(gl.domElement, scene, camera as PerspectiveCamera, p);
    if (!ready.current) {
      ready.current = true;
      onReady();
    }
    // Only count consecutive active frames; long idle gaps are intentional.
    slow.current = dt > 0.042 && dt < 0.19 ? slow.current + 1 : 0;
    if (slow.current >= 6 && gl.getPixelRatio() > 1) {
      setDpr(1);
      slow.current = 0;
    }
  });
  return <primitive object={scene} />;
}
export default function Stage(props: Props) {
  const { onFailure, compact } = props;
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = host.current;
    node?.addEventListener("webglcontextlost", onFailure, true);
    return () => node?.removeEventListener("webglcontextlost", onFailure, true);
  }, [onFailure]);
  return (
    <div ref={host} className="stage">
      <Canvas
        frameloop="demand"
        shadows={!compact}
        dpr={[1, props.maxDpr ?? (compact ? 1 : 1.5)]}
        camera={{ near: 0.15, far: 160 }}
        gl={{
          alpha: true,
          antialias: true,
          powerPreference: "high-performance",
        }}
        onCreated={({ gl }) => {
          gl.setClearColor(0, 0);
          gl.toneMapping = ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.06;
        }}
      >
        <hemisphereLight args={[0xf1f5ff, 0xb7a48a, 1.85]} />
        <directionalLight
          color={0xffe6c7}
          intensity={3.2}
          position={[24, 31, 13]}
          castShadow={!compact}
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          shadow-camera-left={-32}
          shadow-camera-right={32}
          shadow-camera-top={32}
          shadow-camera-bottom={-32}
          shadow-camera-far={100}
          shadow-normalBias={0.023}
        />
        <Suspense fallback={null}>
          <Model {...props} />
        </Suspense>
      </Canvas>
    </div>
  );
}
