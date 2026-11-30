import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  Fog,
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
  environment?: React.ReactNode;
  manualCamera?: React.ReactNode;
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
  architecturalLight?: boolean;
  surfaceLighting?: (scene: Object3D) => (() => void) | undefined;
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
  surfaceLighting,
  elevation,
  cameraPose,
  manualCamera,
  inspect,
}: Props) {
  const { scene } = useLoader(GLTFLoader, modelUrl, (loader) =>
    loader.setMeshoptDecoder(MeshoptDecoder),
  );
  const { camera, gl, size, invalidate, setDpr } = useThree();
  useLayoutEffect(() => surfaceLighting?.(scene), [scene, surfaceLighting]);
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
  useFrame(({ scene: world }, dt) => {
    const p = progress.get();
    updateAssembly?.(p);
    if (cameraPose)
      cameraPose(camera as PerspectiveCamera, p, size.width / size.height);
    else if (!manualCamera)
      pose(
        camera as PerspectiveCamera,
        cameraProgress?.(p) ?? p,
        size.width / size.height,
        compact,
        aimOffset?.(p) ?? 0,
        elevation?.(p) ?? 0,
      );
    if (world.fog instanceof Fog) {
      // Keep the subject clear when the portrait lens retreats from the plot.
      world.fog.near = camera.position.length() + 4;
      world.fog.far = world.fog.near + 64;
    }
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
  return (
    <group name="AssemblyRoot">
      <primitive object={scene} />
    </group>
  );
}
export default function Stage(props: Props) {
  const { onFailure, compact, architecturalLight } = props;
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
        camera={
          props.manualCamera
            ? { near: 0.15, far: 320, fov: 42 }
            : { near: 0.15, far: 160 }
        }
        gl={{
          alpha: true,
          antialias: true,
          powerPreference: "high-performance",
        }}
        onCreated={({ gl }) => {
          gl.setClearColor(0, 0);
          gl.toneMapping = ACESFilmicToneMapping;
          gl.toneMappingExposure = architecturalLight ? 1.02 : 1.06;
        }}
      >
        {props.environment ? (
          <fog attach="fog" args={[0xe7e0d3, 43, 124]} />
        ) : (
          architecturalLight && (
            <fogExp2 attach="fog" args={[0xd7cbbb, 0.0022]} />
          )
        )}

        <hemisphereLight
          args={
            architecturalLight
              ? [0xe4edf2, 0xc4aa8d, 1.44]
              : [0xf1f5ff, 0xb7a48a, 1.85]
          }
        />
        <directionalLight
          color={architecturalLight ? 0xffe0b7 : 0xffe6c7}
          intensity={architecturalLight ? 3.85 : 3.2}
          position={architecturalLight ? [24, 24, -21] : [24, 31, 13]}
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
        {architecturalLight && !props.environment && !compact && (
          <mesh
            receiveShadow
            rotation={[-Math.PI / 2, 0, 0]}
            position={[0, -0.75, 0]}
          >
            <planeGeometry args={[160, 160]} />
            <shadowMaterial transparent opacity={0.18} depthWrite={false} />
          </mesh>
        )}
        {props.environment}
        {props.manualCamera}
        <Suspense fallback={null}>
          <Model {...props} />
        </Suspense>
      </Canvas>
    </div>
  );
}
