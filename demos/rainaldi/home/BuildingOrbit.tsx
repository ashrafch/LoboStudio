import { useLayoutEffect } from "react";
import { useThree } from "@react-three/fiber";
import { PerspectiveCamera, Spherical, Vector3 } from "three";
import { createDesignModes } from "./design-view";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import {
  orbitCommands,
  orbitRevision,
  type OrbitCommand,
} from "../../../components/rainaldi/frame-protocol";

export function BuildingOrbit() {
  const camera = useThree((s) => s.camera);
  const canvas = useThree((s) => s.gl.domElement);
  const invalidate = useThree((s) => s.invalidate);
  const world = useThree((s) => s.scene);

  useLayoutEffect(() => {
    if (!(camera instanceof PerspectiveCamera)) return;
    const controls = new OrbitControls(camera, canvas);
    controls.enablePan = false;
    controls.minDistance = 26;
    controls.maxDistance = 120;
    controls.minPolarAngle = 0.3;
    controls.maxPolarAngle = 1.42;
    let lifted = false;
    const overview = () => {
      lifted = false;
      controls.target.set(0, 7, -2);
      const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
      const scale = Math.max(1, Math.min(1.6, 0.96 / aspect));
      camera.position
        .set(35, 26, 39)
        .sub(controls.target)
        .multiplyScalar(scale)
        .add(controls.target);
      controls.update();
      invalidate();
    };
    let design: ReturnType<typeof createDesignModes> | undefined;
    const designModes = () => {
      const root = world.getObjectByName("AssemblyRoot");
      if (!design && root)
        design = createDesignModes(
          root,
          () => world.getObjectByName("EnvironmentRoot"),
          invalidate,
        );
      return design;
    };
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    function receive(event: MessageEvent) {
      if (
        event.origin !== location.origin ||
        event.source !== parent ||
        event.data?.channel !== "rainaldi" ||
        event.data?.mode !== "orbit" ||
        event.data?.revision !== orbitRevision
      )
        return;
      const command = event.data.command as OrbitCommand;
      if (!orbitCommands.includes(command)) return;
      if (command === "reset") {
        overview();
        return;
      }
      if (command === "view-realistic" || command === "view-drawing") {
        designModes()?.setView(
          command === "view-drawing" ? "drawing" : "realistic",
        );
        return;
      }
      if (command === "explode" || command === "assemble") {
        const open = command === "explode";
        designModes()?.setExploded(open, still.matches);
        // Keep the lifted roof in frame: rise and step back while exploded.
        if (open === lifted) return;
        lifted = open;
        const lift = open ? 8 : -8;
        const away = new Vector3()
          .subVectors(camera.position, controls.target)
          .multiplyScalar(open ? 1.3 : 1 / 1.3);
        controls.target.y += lift;
        camera.position.copy(controls.target).add(away);
        controls.update();
        return;
      }
      const offset = new Spherical().setFromVector3(
        new Vector3().subVectors(camera.position, controls.target),
      );
      if (command === "left" || command === "right") {
        offset.theta += command === "left" ? -0.26 : 0.26;
      } else {
        offset.radius *= command === "in" ? 0.82 : 1 / 0.82;
      }
      camera.position.setFromSpherical(offset).add(controls.target);
      controls.update();
    }
    const redraw = () => invalidate();
    controls.addEventListener("change", redraw);
    window.addEventListener("message", receive);
    overview();
    return () => {
      window.removeEventListener("message", receive);
      controls.removeEventListener("change", redraw);
      controls.dispose();
      design?.dispose();
    };
  }, [camera, canvas, invalidate, world]);
  return null;
}
