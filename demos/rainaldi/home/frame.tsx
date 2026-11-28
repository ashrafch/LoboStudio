import { createRoot } from "react-dom/client";
import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import { motionValue } from "motion/react";
import Stage from "../cinematic/Stage";

import { prepareAssembly } from "./assembly";
import { immersivePose } from "./immersive-camera";
import { prepareImmersiveAssembly } from "./immersive-assembly";
const mode = new URLSearchParams(location.search).get("mode");
const immersive = mode === "immersive";
const construction = mode === "construction";
const progress = motionValue(0);
const notify = (type: string) =>
  parent.postMessage({ channel: "rainaldi", type }, location.origin);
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
    function receive(e: MessageEvent) {
      if (
        e.origin !== location.origin ||
        e.source !== parent ||
        e.data?.channel !== "rainaldi"
      )
        return;
      if (
        typeof e.data.progress !== "number" ||
        !Number.isFinite(e.data.progress)
      )
        return;
      progress.set(Math.max(0, Math.min(1, e.data.progress)));
      const small = e.data.compact === true;
      if (small !== previous.current) {
        previous.current = small;
        setCompact(small);
      }
    }
    window.addEventListener("message", receive);
    notify("listening");
    return () => window.removeEventListener("message", receive);
  }, []);
  return compact !== null ? (
    <Boundary>
      <Stage
        progress={progress}
        compact={compact}
        onReady={() => requestAnimationFrame(() => notify("ready"))}
        onFailure={() => notify("failed")}
        modelUrl={
          construction || immersive
            ? "/__rainaldi/construction.glb"
            : "/__rainaldi/model.glb"
        }
        prepare={
          immersive
            ? prepareImmersiveAssembly
            : construction
              ? prepareAssembly
              : undefined
        }
        cameraPose={immersive ? immersivePose : undefined}
        maxDpr={immersive ? 1 : undefined}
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
