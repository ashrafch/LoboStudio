import { useLayoutEffect } from "react";
import { useThree } from "@react-three/fiber";
import { PerspectiveCamera, Spherical, Vector3 } from "three";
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

  useLayoutEffect(() => {
    if (!(camera instanceof PerspectiveCamera)) return;
    const controls = new OrbitControls(camera, canvas);
    controls.enablePan = false;
    controls.minDistance = 26;
    controls.maxDistance = 120;
    controls.minPolarAngle = 0.3;
    controls.maxPolarAngle = 1.42;
    const overview = () => {
      controls.target.set(0, 7, -2);
      const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
      const scale = Math.max(1, Math.min(1.6, 0.96 / aspect));
      camera.fov = 42;
      camera.far = 320;
      camera.position
        .set(35, 26, 39)
        .sub(controls.target)
        .multiplyScalar(scale)
        .add(controls.target);
      camera.updateProjectionMatrix();
      controls.update();
      invalidate();
    };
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
    };
  }, [camera, canvas, invalidate]);
  return null;
}
