import { useLayoutEffect } from "react";
import { addAfterEffect, useThree } from "@react-three/fiber";
import { PerspectiveCamera, Spherical, Vector3 } from "three";
import { createDesignModes } from "./design-view";
import type { Focus } from "../../../components/explorer/floors";
import { createFloorTour } from "./floor-tour";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import {
  orbitCommands,
  orbitRevision,
  type OrbitCommand,
} from "../../../components/rainaldi/frame-protocol";

export function BuildingOrbit({ compact }: { compact: boolean }) {
  const camera = useThree((s) => s.camera);
  const renderer = useThree((s) => s.gl);
  const canvas = renderer.domElement;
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
    const overviewPose = () => {
      const target = new Vector3(0, 7, -2);
      const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
      const scale = Math.max(1, Math.min(1.6, 0.96 / aspect));
      const position = new Vector3(31, 19, 36)
        .sub(target)
        .multiplyScalar(scale)
        .add(target);
      return { position, target };
    };
    const overview = () => {
      lifted = false;
      const { position, target } = overviewPose();
      controls.target.copy(target);
      camera.position.copy(position);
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
    const tour = createFloorTour({
      camera,
      canvas,
      renderer,
      controls,
      scene: world,
      compact,
      reduced: still,
      invalidate,
      picking: () => !lifted,
      announce: (type, detail) => {
        // Floors belong to the realistic, assembled building.
        if (type === "travel" && (detail as { focus: Focus }).focus.floor) {
          if (lifted) designModes()?.setExploded(false, true);
          lifted = false;
          designModes()?.setView("realistic");
        }
        parent.postMessage(
          {
            channel: "rainaldi",
            revision: orbitRevision,
            mode: "orbit",
            type,
            ...detail,
          },
          location.origin,
        );
      },
      overview: overviewPose,
    });
    function receive(event: MessageEvent) {
      if (
        event.origin !== location.origin ||
        event.source !== parent ||
        event.data?.channel !== "rainaldi" ||
        event.data?.mode !== "orbit" ||
        event.data?.revision !== orbitRevision
      )
        return;
      if (event.data.explore && typeof event.data.explore === "object") {
        void tour.go(event.data.explore);
        return;
      }
      if ("hover" in event.data) {
        tour.hover(event.data.hover);
        return;
      }
      const command = event.data.command as OrbitCommand;
      if (!orbitCommands.includes(command)) return;
      if (tour.command(command)) return;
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
    const stopLabels = addAfterEffect(() => tour.updateLabels());
    const resized = new ResizeObserver(() => tour.refit());
    resized.observe(canvas);
    controls.addEventListener("change", redraw);
    window.addEventListener("message", receive);
    overview();
    tour.prepare();
    return () => {
      window.removeEventListener("message", receive);
      stopLabels();
      resized.disconnect();
      tour.dispose();
      controls.removeEventListener("change", redraw);
      controls.dispose();
      design?.dispose();
    };
  }, [camera, canvas, compact, invalidate, renderer, world]);
  return null;
}
