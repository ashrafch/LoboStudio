import { createRoot } from "react-dom/client";
import { Component, useEffect, useState, type ReactNode } from "react";
import { motionValue } from "motion/react";
import Stage from "../cinematic/Stage";

import { prepareAssembly } from "./assembly";
const construction =
  new URLSearchParams(location.search).get("mode") === "construction";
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
function Frame() {
  const [compact, setCompact] = useState(true);
  const [configured, setConfigured] = useState(false);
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
      setCompact(e.data.compact === true);
      setConfigured(true);
    }
    window.addEventListener("message", receive);
    notify("listening");
    return () => window.removeEventListener("message", receive);
  }, []);
  return configured ? (
    <Boundary>
      <Stage
        progress={progress}
        compact={compact}
        onReady={() => requestAnimationFrame(() => notify("ready"))}
        onFailure={() => notify("failed")}
        modelUrl={
          construction
            ? "/__rainaldi/construction.glb"
            : "/__rainaldi/model.glb"
        }
        prepare={construction ? prepareAssembly : undefined}
      />
    </Boundary>
  ) : null;
}
createRoot(document.getElementById("root")!).render(<Frame />);
