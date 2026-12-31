import { createRoot } from "react-dom/client";
import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import { motionValue } from "motion/react";
import { EnvironmentRoot } from "./EnvironmentRoot";
import { haze, Neighbourhood } from "./Neighbourhood";
import { BuildingOrbit } from "./BuildingOrbit";
import Stage, { preloadBuilding } from "../cinematic/Stage";

import { prepareAssembly } from "./assembly";
import { reflectSkyInGlass } from "./glazing";
import { editorialPose, immersivePose } from "./immersive-camera";
import {
  immersiveAssemblyProgress,
  prepareImmersiveAssembly,
  prepareEditorialAssembly,
} from "./immersive-assembly";
import { Vector3, type Object3D, type PerspectiveCamera } from "three";
import {
  assemblyModel,
  cinematicModel,
  frameRevision,
  editorialRevision,
  type EditorialFrameElement,
  isFrameMode,
  orbitRevision,
} from "../../../components/rainaldi/frame-protocol";

const query = new URLSearchParams(location.search);
const mode = query.get("mode");
const orbit = mode === "orbit";
const verified = orbit || mode === "editorial";
const revision = orbit
  ? orbitRevision
  : mode === "editorial"
    ? editorialRevision
    : frameRevision;
const probe = query.get("probe");
const observedTarget =
  probe && mode === "editorial" ? new Vector3() : undefined;
const immersive = mode === "immersive" || mode === "editorial";
const construction = mode === "construction";
const modelUrl =
  construction || immersive || orbit ? assemblyModel : cinematicModel;
const progress = motionValue(0);
function latestProgress() {
  const element = window.frameElement as EditorialFrameElement | null;
  return element?.readRainaldiProgress?.() ?? progress.get();
}
const notify = (type: string) =>
  parent.postMessage(
    { channel: "rainaldi", revision, mode, type },
    location.origin,
  );
const ready = () => notify("ready");
const readyNextFrame = () => requestAnimationFrame(ready);
const failed = () => notify("failed");
function reportPhase(phase: string) {
  if (probe) performance.mark("rainaldi:" + phase);
  if (phase !== "first-valid-frame") notify(phase);
}
const immersiveCamera = (
  camera: PerspectiveCamera,
  p: number,
  aspect: number,
) =>
  (mode === "editorial" ? editorialPose : immersivePose)(
    camera,
    probe === "fixed" ? 0 : p,
    aspect,
    observedTarget,
  );

function inspect(
  canvas: HTMLCanvasElement,
  scene: Object3D,
  camera: PerspectiveCamera,
  p: number,
) {
  canvas.dataset.rainaldiFrame = JSON.stringify({
    mode,
    modelUrl,
    environmentInstances:
      scene.parent?.parent?.getObjectByName("EnvironmentRoot")?.children
        .length ?? 0,
    visibleGuides: scene.children.filter(
      (node) => node.type === "LineSegments" && node.visible,
    ).length,
    progress: p,
    target: observedTarget?.toArray(),
    assemblyProgress: immersive
      ? immersiveAssemblyProgress(p)
      : construction
        ? p
        : null,
    groups: scene.children
      .filter((node) => node.userData.assembly)
      .map((node) => ({
        name: node.name,
        visible: node.visible,
        scaleY: node.scale.y,
      })),
    camera: [
      ...camera.position.toArray(),
      ...camera.quaternion.toArray(),
      camera.fov,
    ],
  });
}
class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    notify("failed");
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
// Keep the crown in frame until the solar array is in place, then move
// through the existing detail shots. The final overview settles at rest.
function assemblyCameraProgress(p: number) {
  const buildEnd = 0.65;
  const overviewSpeed = 0.26;
  if (p <= buildEnd) return p * overviewSpeed;
  const t = (p - buildEnd) / (1 - buildEnd);
  const join = buildEnd * overviewSpeed;
  const smooth = t * t * (3 - 2 * t);
  return (
    join +
    (1 - join) * smooth +
    overviewSpeed * (1 - buildEnd) * t * (1 - t) ** 2
  );
}

function Frame() {
  const [compact, setCompact] = useState<boolean | null>(null);
  const previous = useRef<boolean | null>(null);
  useEffect(() => {
    if ((!orbit && !isFrameMode(mode)) || query.get("rev") !== revision) {
      notify("failed");
      return;
    }
    function receive(e: MessageEvent) {
      if (
        e.origin !== location.origin ||
        e.source !== parent ||
        e.data?.channel !== "rainaldi" ||
        e.data.revision !== revision ||
        e.data.mode !== mode
      )
        return;
      if (
        typeof e.data.progress !== "number" ||
        !Number.isFinite(e.data.progress)
      )
        return;
      progress.set(orbit ? 1 : Math.max(0, Math.min(1, e.data.progress)));
      const small = e.data.compact === true;
      if (small !== previous.current) {
        if (previous.current === null && mode === "editorial")
          preloadBuilding(modelUrl);
        previous.current = small;
        setCompact(small);
      }
    }
    window.addEventListener("message", receive);
    const modelResource = new URL(modelUrl, location.origin).href;
    const observeDownload =
      verified &&
      typeof PerformanceObserver !== "undefined" &&
      PerformanceObserver.supportedEntryTypes?.includes("resource");
    const downloads = observeDownload
      ? new PerformanceObserver((list) => {
          if (
            list.getEntries().some((entry) => {
              const resource = entry as PerformanceResourceTiming;
              return (
                resource.name === modelResource &&
                resource.decodedBodySize > 0 &&
                !(resource.responseStatus >= 400)
              );
            })
          ) {
            reportPhase("model-downloaded");
            downloads?.disconnect();
          }
        })
      : undefined;
    downloads?.observe({ type: "resource", buffered: true });
    notify("listening");
    return () => {
      window.removeEventListener("message", receive);
      downloads?.disconnect();
    };
  }, []);
  return compact !== null ? (
    <Boundary>
      <Stage
        progress={progress}
        compact={compact}
        environment={
          orbit ? (
            <Neighbourhood compact={compact} />
          ) : mode === "editorial" ? (
            <EnvironmentRoot compact={compact} />
          ) : undefined
        }
        haze={orbit ? { color: haze, depth: 150 } : undefined}
        manualCamera={orbit ? <BuildingOrbit compact={compact} /> : undefined}
        architecturalLight={immersive || orbit}
        surfaceLighting={immersive || orbit ? reflectSkyInGlass : undefined}
        readProgress={mode === "editorial" ? latestProgress : undefined}
        verifyFrame={verified}
        mark={verified ? reportPhase : undefined}
        onReady={verified ? ready : readyNextFrame}
        onFailure={failed}
        modelUrl={modelUrl}
        prepare={
          mode === "editorial" || orbit
            ? prepareEditorialAssembly
            : immersive
              ? prepareImmersiveAssembly
              : construction
                ? prepareAssembly
                : undefined
        }
        cameraPose={immersive ? immersiveCamera : undefined}
        inspect={probe === "fixed" || probe === "observe" ? inspect : undefined}
        maxDpr={orbit ? (compact ? 1.5 : 2) : immersive ? 1 : undefined}
        cameraProgress={construction ? assemblyCameraProgress : undefined}
        aimOffset={
          construction
            ? (p) => -4 * (1 - Math.min(1, p / 0.58)) ** 2
            : undefined
        }
        elevation={
          construction
            ? (p) => 9 * Math.sin(Math.PI * Math.min(1, p / 0.84)) ** 2
            : undefined
        }
      />
    </Boundary>
  ) : null;
}
createRoot(document.getElementById("root")!).render(<Frame />);
