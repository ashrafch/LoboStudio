import { Vector3, MathUtils, PerspectiveCamera } from "three";

import { keys as defaultKeys, type Key } from "./chapters";
// Nonuniform cubic Hermite interpolation. Derivatives use the same scroll
// parameter on both sides of each knot, including a scroll-direction change.
const aim = new Vector3();
export function pose(
  camera: PerspectiveCamera,
  p: number,
  aspect: number,
  compact: boolean,
  targetOffsetY = 0,
  elevation = 0,
  keys = defaultKeys,
  aspectFloor = compact ? 1.13 : 1.08,
  observedTarget?: Vector3,
) {
  const progress = MathUtils.clamp(p, 0, 1);
  let i = 0;
  while (i < keys.length - 2 && progress > keys[i + 1].at) i++;
  const a = keys[i],
    b = keys[i + 1],
    prev = keys[Math.max(0, i - 1)],
    next = keys[Math.min(i + 2, keys.length - 1)];
  const span = b.at - a.at,
    t = (progress - a.at) / span,
    t2 = t * t,
    t3 = t2 * t;
  function value(get: (key: Key) => number) {
    if (a.ease === "linear") return MathUtils.lerp(get(a), get(b), t);
    const m0 = ((get(b) - get(prev)) * span) / (b.at - prev.at);
    const m1 = ((get(next) - get(a)) * span) / (next.at - a.at);
    return (
      (2 * t3 - 3 * t2 + 1) * get(a) +
      (t3 - 2 * t2 + t) * m0 +
      (-2 * t3 + 3 * t2) * get(b) +
      (t3 - t2) * m1
    );
  }
  for (let j = 0; j < 3; j++) {
    camera.position.setComponent(
      j,
      value((k) => k.eye[j]),
    );
    aim.setComponent(
      j,
      value((k) => k.target[j]),
    );
  }
  const distanceScale = Math.max(1, aspectFloor / aspect);
  camera.position.sub(aim).multiplyScalar(distanceScale).add(aim);
  camera.position.y += elevation;
  aim.y += targetOffsetY;
  observedTarget?.copy(aim);
  camera.lookAt(aim);
  camera.rotateZ(value((k) => k.roll ?? 0));
  camera.fov = value((k) => k.fov);
  camera.updateProjectionMatrix();
}
