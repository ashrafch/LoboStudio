import {
  Canvas,
  addAfterEffect,
  useFrame,
  useLoader,
  useThree,
} from "@react-three/fiber";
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
  verifyFrame?: boolean;
  readProgress?: () => number;
  mark?: (phase: string) => void;
  environment?: React.ReactNode;
  /** Fog colour and depth in metres behind the subject. */
  haze?: { color: number; depth: number };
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
function configureDecoder(loader: GLTFLoader) {
  loader.setMeshoptDecoder(MeshoptDecoder);
}
export function preloadBuilding(url: string) {
  useLoader.preload(GLTFLoader, url, configureDecoder);
}
function Model({
  progress,
  verifyFrame,
  readProgress,
  mark,
  onReady,
  onFailure,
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
  haze,
}: Props) {
  const { scene } = useLoader(GLTFLoader, modelUrl, configureDecoder);
  const { camera, gl, size, invalidate, setDpr } = useThree();
  useLayoutEffect(() => {
    mark?.("assets-decoded");
  }, [mark]);
  useLayoutEffect(() => surfaceLighting?.(scene), [scene, surfaceLighting]);
  const updateAssembly = useMemo(() => prepare?.(scene), [prepare, scene]);
  const ready = useRef(false),
    modelDrew = useRef(false),
    slow = useRef(0);
  useLayoutEffect(() => {
    if (!verifyFrame || ready.current) return;
    mark?.("scene-initialized");
    const activeContext = gl.getContext();
    if (!(activeContext instanceof WebGL2RenderingContext)) return onFailure();
    const context = activeContext;
    let fence: WebGLSync | null = null;
    let request = 0;
    let completed = false;
    function poll() {
      if (!fence) return;
      const status = context.clientWaitSync(fence, 0, 0);
      if (status === context.TIMEOUT_EXPIRED) {
        request = requestAnimationFrame(poll);
        return;
      }
      context.deleteSync(fence);
      fence = null;
      if (status === context.WAIT_FAILED) return onFailure();
      mark?.("pipeline-ready");
      completed = true;
      // Re-sample the native offset after GPU work, even if scrolling stopped.
      invalidate();
    }
    const unsubscribe = addAfterEffect(() => {
      if (!modelDrew.current) return;
      modelDrew.current = false;
      if (completed) {
        unsubscribe();
        ready.current = true;
        mark?.("first-valid-frame");
        onReady();
      } else if (!fence) {
        mark?.("first-draw-submitted");
        fence = context.fenceSync(context.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (!fence) return onFailure();
        context.flush();
        request = requestAnimationFrame(poll);
      }
    });
    return () => {
      cancelAnimationFrame(request);
      if (fence) context.deleteSync(fence);
      unsubscribe();
    };
  }, [gl, invalidate, verifyFrame, mark, onReady, onFailure]);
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
    const p = readProgress?.() ?? progress.get();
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
      world.fog.far = world.fog.near + (haze?.depth ?? 64);
    }
    inspect?.(gl.domElement, scene, camera as PerspectiveCamera, p);
    if (verifyFrame && !ready.current) {
      const { domElement: canvas } = gl;
      const context = gl.getContext();
      const ratio = gl.getPixelRatio();
      modelDrew.current =
        size.width > 0 &&
        size.height > 0 &&
        Math.abs(canvas.clientWidth - size.width) <= 1 &&
        Math.abs(canvas.clientHeight - size.height) <= 1 &&
        Math.abs(context.drawingBufferWidth - size.width * ratio) <= 1 &&
        Math.abs(context.drawingBufferHeight - size.height * ratio) <= 1;
    }
    if (!verifyFrame && !ready.current) {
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
          <fog attach="fog" args={[props.haze?.color ?? 0xe7e0d3, 43, 124]} />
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
        {props.manualCamera}
        <Suspense fallback={null}>
          {props.environment}
          <Model {...props} />
        </Suspense>
      </Canvas>
    </div>
  );
}
