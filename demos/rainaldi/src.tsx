import {
  Component,
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { createRoot } from "react-dom/client";
import { Canvas, useLoader, useThree } from "@react-three/fiber";
import { DirectionalLight, Mesh, Vector3, type WebGLRenderer } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

const views = [
  { name: "Insieme", eye: [39, 27, 41], target: [-2, 6, -1] },
  { name: "Facciata", eye: [39, 11, 6], target: [0, 7, 0] },
  { name: "Laterale", eye: [6, 12, 39], target: [0, 7, 0] },
  { name: "Dettaglio", eye: [15, 11, 16], target: [3, 9, 7] },
];

declare global {
  interface Window {
    rainaldiMetrics?: {
      readyMs: number;
      calls: number;
      triangles: number;
      textures: number;
      geometries: number;
      renderer: string;
    };
  }
}
const start = performance.now();
function measure(gl: WebGLRenderer) {
  const ctx = gl.getContext();
  const info = ctx.getExtension("WEBGL_debug_renderer_info");
  window.rainaldiMetrics = {
    readyMs: performance.now() - start,
    calls: gl.info.render.calls,
    triangles: gl.info.render.triangles,
    textures: gl.info.memory.textures,
    geometries: gl.info.memory.geometries,
    renderer: info
      ? String(ctx.getParameter(info.UNMASKED_RENDERER_WEBGL))
      : "WebGL",
  };
}

function Building({
  view,
  revision,
  onReady,
}: {
  view: number;
  revision: number;
  onReady: () => void;
}) {
  const gltf = useLoader(GLTFLoader, "/model.glb", (loader) =>
    loader.setMeshoptDecoder(MeshoptDecoder),
  );
  const { camera, gl, invalidate, size } = useThree();
  const sun = useMemo(() => {
    const light = new DirectionalLight(0xfff7e7, 2.65);
    light.position.set(18, 34, 22);
    light.castShadow = true;
    Object.assign(light.shadow.camera, {
      left: -31,
      right: 31,
      top: 32,
      bottom: -32,
      near: 1,
      far: 100,
    });
    light.shadow.camera.updateProjectionMatrix();
    light.shadow.mapSize.set(1024, 1024);
    light.shadow.normalBias = 0.025;
    return light;
  }, []);
  useLayoutEffect(() => {
    gltf.scene.traverse((o) => {
      if (o instanceof Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    const controls = new OrbitControls(camera, gl.domElement);
    const preset = views[view];
    controls.target.fromArray(preset.target);
    const position = new Vector3().fromArray(preset.eye);
    if (size.width < size.height)
      position.sub(controls.target).multiplyScalar(1.35).add(controls.target);
    camera.position.copy(position);
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.minDistance = 1;
    controls.maxDistance = 115;
    controls.addEventListener("change", () => invalidate());
    controls.update();
    invalidate();
    return () => controls.dispose();
  }, [view, revision, camera, gl, gltf, invalidate, size.width, size.height]);
  useEffect(() => {
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        measure(gl);
        onReady();
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [gl, onReady, gltf]);
  return (
    <>
      <hemisphereLight args={[0xf5f7ff, 0xad9f87, 2.25]} />
      <primitive object={sun} />
      <primitive object={gltf.scene} />
    </>
  );
}
function Poster({ onShow }: { onShow: () => void }) {
  useEffect(onShow, [onShow]);
  return (
    <img
      className="poster"
      src="/poster.webp"
      alt="Vista prospettica del palazzo Rainaldi con balconi e pannelli solari in copertura"
    />
  );
}
class Boundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
function App() {
  const [view, setView] = useState(0),
    [revision, reset] = useState(0),
    [ready, setReady] = useState(false);
  const [fallback, setFallback] = useState(false);
  const onFallback = useMemo(() => () => setFallback(true), []);
  const poster = <Poster onShow={onFallback} />;
  const onReady = useMemo(() => () => setReady(true), []);
  return (
    <main>
      <header>
        <h1>Rainaldi</h1>
        <nav aria-label="Inquadrature">
          {views.map((v, i) => (
            <button
              disabled={fallback}
              key={v.name}
              aria-pressed={view === i}
              onClick={() => {
                setView(i);
                reset((n) => n + 1);
              }}
            >
              {v.name}
            </button>
          ))}
        </nav>
      </header>
      <section aria-label="Modello tridimensionale di Rainaldi">
        <Boundary fallback={poster}>
          <Canvas
            shadows
            frameloop="demand"
            dpr={[1, 1.5]}
            gl={{ antialias: true }}
            camera={{ fov: 37, near: 0.1, far: 350 }}
          >
            <color attach="background" args={["#e9e7df"]} />
            <Suspense fallback={null}>
              <Building view={view} revision={revision} onReady={onReady} />
            </Suspense>
          </Canvas>
        </Boundary>
      </section>
      <footer>
        <span role="status">
          {fallback
            ? "Vista statica · 3D non disponibile"
            : ready
              ? "Modello caricato"
              : "Caricamento del modello…"}
        </span>
        {!fallback && (
          <span>Trascina per ruotare · Rotella o due dita per lo zoom</span>
        )}
      </footer>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
