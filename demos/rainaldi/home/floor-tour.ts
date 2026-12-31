import {
  BackSide,
  BufferGeometry,
  CatmullRomCurve3,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  Raycaster,
  Box3,
  Shape,
  ShapeGeometry,
  Spherical,
  SphereGeometry,
  Vector2,
  Vector3,
  Euler,
  type Object3D,
  type PerspectiveCamera,
  type WebGLRenderer,
} from "three";
import type { OrbitControls } from "three/addons/controls/OrbitControls.js";
import {
  floorById,
  floors,
  resolveFocus,
  unitArea,
  unitCount,
  type Floor,
  type FloorId,
  type Focus,
  type PlanPoint,
  type Room,
  type Unit,
} from "../../../components/explorer/floors";
import { applyCutaway, cut } from "./cutaway";
import { createFloorLibrary } from "./floor-model";
import { createRoomViews, eye, type RoomView } from "./room-views";
import { createStoreyStack, wallTop } from "./storey-stack";
import { createLabels } from "./floor-labels";
import { warmModel, warmTexture } from "./warm-up";

const ease = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const smooth = (t: number) => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const world = ([x, y]: PlanPoint, height: number) => new Vector3(x, height, -y);

type Orbit = {
  target: Vector3;
  radius: number;
  phi: number;
  theta: number;
  fov: number;
};
type Run = (t: number) => void;

export type FloorTour = ReturnType<typeof createFloorTour>;

/** Camera choreography and picking for building → floor → unit → room.
 * The same calls serve pointer, touch and the site's HTML controls. */
export function createFloorTour({
  camera,
  canvas,
  renderer,
  controls,
  scene,
  compact,
  reduced,
  invalidate,
  announce,
  overview,
  picking,
}: {
  camera: PerspectiveCamera;
  canvas: HTMLCanvasElement;
  renderer: WebGLRenderer;
  controls: OrbitControls;
  scene: Object3D;
  compact: boolean;
  reduced: MediaQueryList;
  invalidate: () => void;
  announce: (type: string, detail?: object) => void;
  overview: () => { position: Vector3; target: Vector3 };
  /** False while the storeys are lifted apart. */
  picking: () => boolean;
}) {
  const library = createFloorLibrary(
    compact,
    renderer.capabilities.getMaxAnisotropy(),
  );
  const views = createRoomViews(
    compact,
    renderer.capabilities.getMaxAnisotropy(),
    (map) => warmTexture(renderer, map),
  );
  const warmed = new Map<FloorId, ReturnType<typeof library.load>>();
  function loadFloor(floor: Floor) {
    let job = warmed.get(floor.id);
    if (!job) {
      job = library.load(floor).then(async (model) => {
        if (!disposed) await warmModel(renderer, model.root, camera, scene);
        return model;
      });
      job.catch(() => warmed.delete(floor.id));
      warmed.set(floor.id, job);
    }
    return job;
  }
  const stack = createStoreyStack(scene);
  const labels = createLabels(canvas.parentElement ?? document.body);
  const overlay = new Group();
  overlay.name = "FloorOverlay";
  scene.add(overlay);

  let focus: Focus = {};
  let hovered: FloorId | null = null;
  let hoveredUnit: string | null = null;
  let frame = 0;
  let ticket = 0;
  let moving = false;
  let disposed = false;
  let bandTarget = 0;
  let bandRange = new Vector2(0, 3);
  let look: { yaw: number; pitch: number } | null = null;
  let spin = { yaw: 0, pitch: 0 };

  // ------------------------------------------------------------- materials
  let prepared = false;
  function prepare() {
    if (prepared) return;
    const building = scene.getObjectByName("AssemblyRoot");
    const context = scene.getObjectByName("EnvironmentRoot");
    if (!building) return;
    prepared = true;
    for (const [root, role] of [
      [building, "building"],
      [context, "context"],
    ] as const)
      root?.traverse((node) => {
        if (!(node instanceof Mesh)) return;
        for (const material of [node.material].flat())
          applyCutaway(material, role);
      });
  }

  // The cutaway changes every material of the building: do it while the visitor
  // is still looking, not on the first click.
  let early = window.setTimeout(function rehearse() {
    if (disposed) return;
    prepare();
    if (prepared) void renderer.compileAsync(scene, camera).then(invalidate);
    else early = window.setTimeout(rehearse, 400);
  }, 400);

  /** The part of a room's picture that no geometry stands in front of. */
  const horizon = new Mesh(
    new SphereGeometry(90, 32, 20),
    new MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      side: BackSide,
      depthWrite: false,
      fog: false,
    }),
  );
  applyCutaway(horizon.material, "context");
  horizon.visible = false;
  horizon.frustumCulled = false;
  scene.add(horizon);

  function showView(
    from: RoomView | null,
    to: RoomView | null,
    amount: number,
    blend: number,
  ) {
    cut.uPanoA.value = from?.map ?? null;
    cut.uPanoB.value = to?.map ?? null;
    if (from) cut.uPanoAtA.value.fromArray(from.at);
    if (to) cut.uPanoAtB.value.fromArray(to.at);
    cut.uPano.value.set(
      from ? amount * (1 - blend) : 0,
      to ? amount * blend : 0,
    );
    const at = (to ?? from)?.at;
    if (at) horizon.position.set(at[0], at[1], at[2]);
    horizon.visible = cut.uPano.value.x + cut.uPano.value.y > 0;
  }
  let view: RoomView | null = null;

  // ------------------------------------------------------------- animation
  function animate(duration: number, run: Run, id: number) {
    return new Promise<boolean>((resolve) => {
      if (reduced.matches || duration <= 0) {
        run(1);
        invalidate();
        return resolve(id === ticket);
      }
      let start = 0;
      const step = (now: number) => {
        if (id !== ticket || disposed) return resolve(false);
        start ||= now;
        const t = Math.min(1, (now - start) / duration);
        run(t);
        invalidate();
        if (t < 1) requestAnimationFrame(step);
        else resolve(true);
      };
      requestAnimationFrame(step);
    });
  }

  function current(): Orbit {
    if (look) {
      // Leaving a room: treat the eye as an orbit around a point ahead.
      const ahead = new Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      const target = camera.position.clone().addScaledVector(ahead, 3);
      const s = new Spherical().setFromVector3(
        camera.position.clone().sub(target),
      );
      return { target, radius: 3, phi: s.phi, theta: s.theta, fov: camera.fov };
    }
    const s = new Spherical().setFromVector3(
      new Vector3().subVectors(camera.position, controls.target),
    );
    return {
      target: controls.target.clone(),
      radius: s.radius,
      phi: s.phi,
      theta: s.theta,
      fov: camera.fov,
    };
  }

  function place(o: Orbit) {
    camera.fov = o.fov;
    camera.updateProjectionMatrix();
    camera.position
      .setFromSpherical(
        new Spherical(o.radius, Math.max(0.012, o.phi), o.theta),
      )
      .add(o.target);
    camera.up.set(0, 1, 0);
    camera.lookAt(o.target);
    controls.target.copy(o.target);
  }

  function orbitTo(to: Orbit): Run {
    const from = current();
    let turn = (to.theta - from.theta) % (Math.PI * 2);
    if (turn > Math.PI) turn -= Math.PI * 2;
    if (turn < -Math.PI) turn += Math.PI * 2;
    // Interpolate apparent size, so the lens change reads as one move.
    const size = (o: Orbit) => o.radius * Math.tan((o.fov * Math.PI) / 360);
    const a = size(from);
    const b = size(to);
    return (t) => {
      const e = ease(t);
      const fov = mix(from.fov, to.fov, e);
      place({
        target: from.target.clone().lerp(to.target, e),
        radius:
          Math.exp(mix(Math.log(a), Math.log(b), e)) /
          Math.tan((fov * Math.PI) / 360),
        phi: mix(from.phi, to.phi, e),
        theta: from.theta + turn * e,
        fov,
      });
    };
  }

  /** Out of a room: straight up past the walls, then over to the plan. */
  function riseTo(to: Orbit, above: number): Run {
    const position = camera.position.clone();
    const gaze = camera.quaternion.clone();
    const fov = camera.fov;
    const yaw = new Euler().setFromQuaternion(gaze, "YXZ").y;
    const down = new Quaternion().setFromEuler(new Euler(-1.25, yaw, 0, "YXZ"));
    place(to);
    const end = camera.position.clone();
    const endGaze = camera.quaternion.clone();
    const path = new CatmullRomCurve3(
      [position, new Vector3(position.x, above, position.z), end],
      false,
      "catmullrom",
      0.12,
    );
    const length = path.getLength();
    const first = Math.min(0.5, (above - position.y) / length);
    return (t) => {
      if (t >= 1) return place(to);
      // Constant feel: the short climb gets the first third of the time.
      const e = smooth(t);
      const along =
        e < 0.34
          ? first * Math.pow(e / 0.34, 1.5)
          : mix(first, 1, 1 - Math.pow(1 - (e - 0.34) / 0.66, 1.6));
      path.getPointAt(Math.min(1, along), camera.position);
      camera.quaternion
        .copy(gaze)
        .slerp(down, smooth(e / 0.34))
        .slerp(endGaze, smooth((e - 0.3) / 0.7));
      camera.fov = mix(fov, to.fov, smooth((e - 0.2) / 0.8));
      camera.updateProjectionMatrix();
    };
  }

  const aspect = () => canvas.clientWidth / Math.max(1, canvas.clientHeight);

  /** The long side of the plan follows the long side of the screen. */
  function planPose(floor: Floor): Orbit {
    const wide = aspect() > 1;
    const boxes = [floor.body, ...(floor.loggias ?? [])];
    const x0 = Math.min(...boxes.map((b) => b[0]));
    const y0 = Math.min(...boxes.map((b) => b[1]));
    const x1 = Math.max(...boxes.map((b) => b[2]));
    const y1 = Math.max(...boxes.map((b) => b[3]));
    const across = wide ? y1 - y0 : x1 - x0;
    const down = wide ? x1 - x0 : y1 - y0;
    const fov = 24;
    const half = Math.tan((fov * Math.PI) / 360);
    return {
      target: world([(x0 + x1) / 2, (y0 + y1) / 2], floor.base + 0.6),
      radius: Math.max(down * 0.6, (across * 0.55) / aspect()) / half + wallTop,
      phi: 0.012,
      theta: wide ? Math.PI / 2 : 0,
      fov,
    };
  }

  function bounds(unit: Unit) {
    const xs = unit.outline.map((p) => p[0]);
    const ys = unit.outline.map((p) => p[1]);
    return [
      Math.min(...xs),
      Math.min(...ys),
      Math.max(...xs),
      Math.max(...ys),
    ] as const;
  }

  function unitPose(floor: Floor, unit: Unit): Orbit {
    const [x0, y0, x1, y1] = bounds(unit);
    const wide = aspect() > 1;
    const across = (wide ? y1 - y0 : x1 - x0) + 1.6;
    const down = (wide ? x1 - x0 : y1 - y0) + 1.6;
    const fov = 30;
    const half = Math.tan((fov * Math.PI) / 360);
    return {
      target: world([(x0 + x1) / 2, (y0 + y1) / 2], floor.base + 0.5),
      radius:
        Math.max(down * 0.66, (across * 0.68) / aspect()) / half + wallTop,
      phi: 0.34,
      theta: (wide ? Math.PI / 2 : 0) + (y0 + y1 > 3 ? 0.22 : -0.22),
      fov,
    };
  }

  // --------------------------------------------------------------- overlay
  type Veil = { unit: string; fill: Mesh; line: Mesh; to: number };
  let veils: Veil[] = [];
  function clearOverlay() {
    for (const { fill, line } of veils)
      for (const mesh of [fill, line]) {
        mesh.geometry.dispose();
        (mesh.material as MeshBasicMaterial).dispose();
      }
    veils = [];
    overlay.clear();
  }

  /** Constant-width ribbon along the unit boundary, mitred at the corners. */
  function ribbon(outline: readonly PlanPoint[], width: number) {
    const n = outline.length;
    const area = outline.reduce((s, p, i) => {
      const q = outline[(i + 1) % n];
      return s + p[0] * q[1] - q[0] * p[1];
    }, 0);
    const sign = Math.sign(area);
    const vertices: number[] = [];
    const index: number[] = [];
    outline.forEach((p, i) => {
      const a = outline[(i + n - 1) % n];
      const b = outline[(i + 1) % n];
      const d1 = new Vector2(p[0] - a[0], p[1] - a[1]).normalize();
      const d2 = new Vector2(b[0] - p[0], b[1] - p[1]).normalize();
      const inX = -(d1.y + d2.y) * sign;
      const inY = (d1.x + d2.x) * sign;
      vertices.push(
        p[0],
        0,
        -p[1],
        p[0] + inX * width,
        0,
        -(p[1] + inY * width),
      );
      const o = i * 2;
      const q = ((i + 1) % n) * 2;
      index.push(o, q, o + 1, q, q + 1, o + 1);
    });
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
    geometry.setIndex(index);
    return geometry;
  }

  function buildOverlay(floor: Floor) {
    clearOverlay();
    for (const unit of floor.units) {
      const shape = new Shape(unit.outline.map(([x, y]) => new Vector2(x, y)));
      const fill = new Mesh(
        new ShapeGeometry(shape).rotateX(-Math.PI / 2),
        new MeshBasicMaterial({
          color: 0xece7db,
          transparent: true,
          opacity: 0,
          depthTest: false,
          depthWrite: false,
          toneMapped: false,
          fog: false,
        }),
      );
      const line = new Mesh(
        ribbon(unit.outline, 0.11),
        new MeshBasicMaterial({
          color: 0xd98452,
          transparent: true,
          opacity: 0,
          depthTest: false,
          depthWrite: false,
          toneMapped: false,
          fog: false,
          side: 2,
        }),
      );
      fill.renderOrder = 20;
      line.renderOrder = 21;
      fill.name = unit.id;
      for (const mesh of [fill, line]) {
        mesh.position.y = floor.base + wallTop + 0.03;
        overlay.add(mesh);
      }
      veils.push({ unit: unit.id, fill, line, to: 0 });
    }
  }

  /** Dim the other units under the pointer or the current selection. */
  function settle(now = 0) {
    frame = 0;
    if (disposed) return;
    let busy = false;
    const towards = (value: number, goal: number, rate = 0.16) => {
      if (reduced.matches || Math.abs(goal - value) < 0.004) return goal;
      busy = true;
      return mix(value, goal, rate);
    };
    cut.uBandAmount.value = towards(cut.uBandAmount.value, bandTarget, 0.14);
    cut.uBand.value.set(
      towards(cut.uBand.value.x, bandRange.x, 0.22),
      towards(cut.uBand.value.y, bandRange.y, 0.22),
    );
    const chosen = focus.room ? null : (focus.unit ?? hoveredUnit);
    for (const veil of veils) {
      const fill = veil.fill.material as MeshBasicMaterial;
      const line = veil.line.material as MeshBasicMaterial;
      const away = Boolean(chosen) && chosen !== veil.unit;
      const visible = !moving && !focus.room;
      fill.opacity = towards(
        fill.opacity,
        visible && away ? (focus.unit ? 0.7 : 0.52) : 0,
      );
      line.opacity = towards(
        line.opacity,
        visible && chosen === veil.unit && !focus.unit ? 1 : 0,
      );
    }
    if (look && (Math.abs(spin.yaw) > 1e-4 || Math.abs(spin.pitch) > 1e-4)) {
      busy = true;
      look.yaw += spin.yaw;
      look.pitch = Math.max(-0.7, Math.min(0.55, look.pitch + spin.pitch));
      spin = { yaw: spin.yaw * 0.9, pitch: spin.pitch * 0.9 };
      aim();
    }
    invalidate();
    if (busy) frame = requestAnimationFrame(settle);
    void now;
  }
  const wake = () => {
    if (!frame) frame = requestAnimationFrame(settle);
  };

  function aim() {
    if (!look) return;
    camera.quaternion.setFromEuler(new Euler(look.pitch, look.yaw, 0, "YXZ"));
  }

  // --------------------------------------------------------------- labels
  function writeLabels() {
    if (moving || focus.room) return labels.set([]);
    const floor = floorById(focus.floor);
    if (!floor) return labels.set([]);
    const y = floor.base + wallTop;
    const unit = floor.units.find((item) => item.id === focus.unit);
    if (unit)
      labels.set(
        unit.rooms.map((room) => ({
          point: world(room.at, floor.base + 0.9),
          title: room.label,
          note: room.area ? `${format(room.area)} m²` : undefined,
          action: room.stand
            ? () => choose({ ...focus, room: room.id })
            : undefined,
        })),
      );
    else
      labels.set(
        floor.units.map((item) => {
          const [x0, y0, x1, y1] = bounds(item);
          return {
            point: world([(x0 + x1) / 2, (y0 + y1) / 2], y),
            title: item.label,
            note: `${unitArea(item)} m² circa`,
            strong: true,
            action: () => choose({ floor: floor.id, unit: item.id }),
            hover: (on: boolean) => {
              hoveredUnit = on ? item.id : null;
              wake();
            },
          };
        }),
      );
  }
  const format = (value: number) =>
    value.toLocaleString("it-IT", { maximumFractionDigits: 1 });

  function updateLabels() {
    labels.update(camera, canvas.clientWidth, canvas.clientHeight);
    if (hovered && !focus.floor && !moving) {
      const floor = floorById(hovered)!;
      const [x0, y0, x1, y1] = floor.body;
      // Anchor to the projected corner that sits furthest to the right.
      let best: Vector3 | null = null;
      for (const corner of [
        [x0, y0],
        [x1, y0],
        [x1, y1],
        [x0, y1],
      ] as const) {
        const p = world(corner, floor.base + 1.35).project(camera);
        if (!best || p.x > best.x) best = p;
      }
      labels.flag(
        best && {
          x: ((best.x + 1) / 2) * canvas.clientWidth,
          y: ((1 - best.y) / 2) * canvas.clientHeight,
        },
        floor.label,
        unitCount(floor),
      );
    } else labels.flag(null);
  }

  // -------------------------------------------------------------- journeys
  function limits() {
    const inFloor = Boolean(focus.floor);
    controls.enabled = !focus.room;
    controls.enablePan = inFloor && !focus.room;
    controls.screenSpacePanning = false;
    controls.minDistance = inFloor ? 9 : 26;
    controls.maxDistance = inFloor ? 110 : 120;
    controls.minPolarAngle = inFloor ? 0.012 : 0.3;
    controls.maxPolarAngle = inFloor ? 1.12 : 1.42;
  }

  async function go(request: Focus, instant = false) {
    prepare();
    const next = resolveFocus(request);
    const before = focus;
    const same = (key: keyof Focus) => before[key] === next[key];
    if (
      same("floor") &&
      same("unit") &&
      same("room") &&
      (next.floor || !moving)
    )
      return;
    const id = ++ticket;
    const fast = instant ? 0 : 1;
    focus = next;
    moving = true;
    hovered = null;
    hoveredUnit = null;
    bandTarget = 0;
    controls.enabled = false;
    controls.minDistance = 0;
    controls.maxDistance = Infinity;
    controls.minPolarAngle = 0;
    controls.maxPolarAngle = Math.PI;
    labels.set([]);
    canvas.style.cursor = "";
    wake();
    announce("travel", { focus });

    const target = floorById(next.floor);
    try {
      if (!target) await toBuilding(id, fast);
      else {
        if (before.floor !== next.floor)
          await toFloor(target, id, fast, Boolean(next.unit));
        if (id !== ticket) return;
        const unit = target.units.find((item) => item.id === next.unit);
        const room = unit?.rooms.find((item) => item.id === next.room);
        if (unit && room) await toRoom(target, unit, room, before, id, fast);
        else if (look || before.floor === next.floor || unit)
          await backToPlan(target, unit, id, fast);
      }
    } catch {
      if (id !== ticket) return;
      focus = {};
      announce("floor-failed");
      stack.settle(null);
      showView(null, null, 0, 0);
      await toBuilding(id, 0);
    }
    if (id !== ticket) return;
    moving = false;
    limits();
    if (!look) controls.update();
    writeLabels();
    wake();
    announce("focus", { focus });
  }

  async function toFloor(
    floor: Floor,
    id: number,
    fast: number,
    through: boolean,
  ) {
    const pending = loadFloor(floor);
    pending.catch(() => {});
    if (!(await climbOut(id, fast))) return;
    const model = await pending;
    if (id !== ticket) return;
    clearOverlay();
    const lid = stack.travel({ floor, model });
    const move = orbitTo(planPose(floor));
    const mist = cut.uMist.value;
    const mistFrom = mist > 0.5 ? cut.uMistFrom.value : floor.base - 0.35;
    const done = await animate(
      (through ? 1900 : 2300) * fast,
      (t) => {
        move(t);
        lid.set(Math.min(1, t / 0.7));
        cut.uMist.value = mix(mist, 1, smooth((t - 0.1) / 0.6));
        cut.uMistFrom.value = mix(mistFrom, floor.base - 0.35, smooth(t));
      },
      id,
    );
    lid.end();
    if (!done) return;
    cut.uMist.value = 1;
    buildOverlay(floor);
  }

  /** From a room, rise above the walls before the furnished floor is left. */
  async function climbOut(id: number, fast: number) {
    const shown = stack.shown();
    if (look && shown) await backToPlan(shown.floor, undefined, id, fast * 0.7);
    return id === ticket;
  }

  async function toBuilding(id: number, fast: number) {
    if (!(await climbOut(id, fast))) return;
    const from = overview();
    const s = new Spherical().setFromVector3(
      from.position.clone().sub(from.target),
    );
    if (look) leaveRoom();
    clearOverlay();
    const move = orbitTo({
      target: from.target,
      radius: s.radius,
      phi: s.phi,
      theta: s.theta,
      fov: 42,
    });
    const lid = stack.travel(null);
    const mist = cut.uMist.value;
    await animate(
      2100 * fast,
      (t) => {
        move(t);
        lid.set(Math.max(0, (t - 0.22) / 0.78));
        cut.uMist.value = mist * (1 - smooth((t - 0.15) / 0.6));
      },
      id,
    );
    lid.end();
    if (id !== ticket) return;
    cut.uMist.value = 0;
  }

  function leaveRoom() {
    const pose = current();
    look = null;
    document.body.classList.remove("indoors");
    controls.target.copy(pose.target);
  }

  /** The ceiling is only there for who stands under it. */
  function roofOver() {
    const shown = stack.shown();
    if (shown)
      shown.model.ceiling.visible =
        camera.position.y < shown.floor.base + wallTop;
  }

  async function backToPlan(
    floor: Floor,
    unit: Unit | undefined,
    id: number,
    fast: number,
  ) {
    const wasIndoors = Boolean(look);
    if (look) leaveRoom();
    if (!veils.length) buildOverlay(floor);
    const pose = unit ? unitPose(floor, unit) : planPose(floor);
    const move = wasIndoors ? riseTo(pose, floor.base + 4.4) : orbitTo(pose);
    const mist = cut.uMist.value;
    const left = view;
    const shownBefore = cut.uPano.value.x + cut.uPano.value.y;
    view = null;
    await animate(
      (wasIndoors ? 2200 : 1300) * fast,
      (t) => {
        move(t);
        roofOver();
        if (left) showView(left, null, shownBefore * (1 - smooth(t / 0.2)), 0);
        cut.uMist.value = mix(mist, 1, smooth(t / 0.6));
      },
      id,
    );
    if (left && !view) showView(null, null, 0, 0);
  }

  async function toRoom(
    floor: Floor,
    unit: Unit,
    room: Room,
    before: Focus,
    id: number,
    fast: number,
  ) {
    const height = floor.base + eye;
    const from = unit.rooms.find(
      (item) => item.id === before.room && before.unit === unit.id,
    );
    const points: Vector3[] = [camera.position.clone()];
    if (look && from && !room.descend && !from.descend) {
      // Walk back to the last shared doorway, then on to the next room.
      const a = [...(from.via ?? [])];
      const b = [...(room.via ?? [])];
      let shared = 0;
      while (
        shared < a.length &&
        shared < b.length &&
        a[shared][0] === b[shared][0] &&
        a[shared][1] === b[shared][1]
      )
        shared++;
      const pivot = Math.max(0, shared - 1);
      const back = a.slice(pivot).reverse();
      for (const p of back) points.push(world(p, height));
      for (const p of b.slice(shared)) points.push(world(p, height));
    } else {
      // Come down inside the room itself, so no wall ever crosses the view.
      const above = floor.base + 4.4;
      if (look)
        points.push(new Vector3(camera.position.x, above, camera.position.z));
      points.push(world(room.stand!, above));
    }
    const stand = world(room.stand!, height);
    const last = points[points.length - 1];
    if (last.distanceTo(stand) < 0.15) points.pop();
    points.push(stand);
    const path = new CatmullRomCurve3(points, false, "catmullrom", 0.18);
    const length = path.getLength();
    const gaze = world(room.look!, floor.base + 1.15).sub(stand);
    const finalYaw = Math.atan2(-gaze.x, -gaze.z);
    const finalPitch = Math.atan2(gaze.y, Math.hypot(gaze.x, gaze.z)) * 0.7;
    const startQuat = camera.quaternion.clone();
    const endQuat = new Quaternion().setFromEuler(
      new Euler(finalPitch, finalYaw, 0, "YXZ"),
    );
    const entering = !look;
    const startFov = camera.fov;
    const mist = cut.uMist.value;
    look = { yaw: finalYaw, pitch: finalPitch };
    spin = { yaw: 0, pitch: 0 };
    document.body.classList.add("indoors");
    const before360 = view;
    const next360 = await Promise.race([
      views.load(floor, unit, room),
      new Promise<null>((resolve) => setTimeout(resolve, 6000, null)),
    ]);
    if (id !== ticket) return;
    view = next360;
    const heading = new Quaternion();
    const ahead = new Vector3();
    const duration = Math.min(
      5200,
      entering ? 2300 + length * 40 : 900 + length * 330,
    );
    await animate(
      duration * fast,
      (t) => {
        const e = entering ? 1 - Math.pow(1 - smooth(t), 1.5) : smooth(t);
        path.getPointAt(Math.min(1, e), camera.position);
        path.getPointAt(Math.min(1, e + 1.1 / Math.max(length, 1.2)), ahead);
        const dx = ahead.x - camera.position.x;
        const dz = ahead.z - camera.position.z;
        const walking = !entering && Math.hypot(dx, dz) > 0.05;
        const yaw = walking ? Math.atan2(-dx, -dz) : finalYaw;
        // Above the walls keep the rooms in view, never the empty horizon.
        const high = smooth((camera.position.y - height - 0.1) / 2.3);
        heading.setFromEuler(
          new Euler(
            mix(walking ? -0.03 : finalPitch, -1.25, high),
            yaw,
            0,
            "YXZ",
          ),
        );
        camera.quaternion
          .copy(startQuat)
          .slerp(heading, smooth(t / (entering ? 0.6 : 0.3)))
          .slerp(endQuat, smooth((t - 0.55) / 0.45) * (1 - high));
        camera.fov = mix(startFov, compact ? 74 : 66, smooth(t));
        camera.updateProjectionMatrix();
        roofOver();
        // The photograph takes over while the eye settles on its own point.
        if (before360) {
          const blend = smooth((e - 0.25) / 0.6);
          showView(
            before360,
            next360,
            next360 ? 1 : 1 - blend,
            next360 ? blend : 0,
          );
        } else {
          const off = camera.position.distanceTo(stand);
          showView(null, next360, smooth((1.15 - off) / 0.9), 1);
        }
        cut.uMist.value = mix(mist, 0, smooth((t - 0.25) / 0.5));
      },
      id,
    );
    if (id !== ticket || !look) return;
    look = { yaw: finalYaw, pitch: finalPitch };
    camera.position.copy(stand);
    showView(null, next360, 1, 1);
    aim();
  }

  // --------------------------------------------------------------- picking
  const ray = new Raycaster();
  const pointer = new Vector2();
  const boxes = floors.map((floor, i) => ({
    id: floor.id,
    boxes: [floor.body, ...(floor.loggias ?? [])].map(
      ([x0, y0, x1, y1], part) =>
        new Box3(
          new Vector3(x0, floor.base - (i ? 0.28 : 0.1), -y1),
          // The top terraces are open: only their parapet answers the pointer.
          new Vector3(x1, floor.base + (i < 4 ? 2.78 : part ? 1.1 : 3), -y0),
        ),
    ),
  }));

  function locate(event: PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((event.clientY - rect.top) / rect.height) * 2,
    );
    ray.setFromCamera(pointer, camera);
  }

  function floorAt() {
    if (!picking()) return null;
    let best: FloorId | null = null;
    let near = Infinity;
    const hit = new Vector3();
    for (const { id, boxes: list } of boxes)
      for (const box of list)
        if (ray.ray.intersectBox(box, hit)) {
          const d = hit.distanceTo(ray.ray.origin);
          if (d < near) [near, best] = [d, id];
        }
    return best;
  }
  const unitAt = () =>
    ray.intersectObjects(
      veils.map((veil) => veil.fill),
      false,
    )[0]?.object.name ?? null;

  function hover(id: FloorId | null, tell = true) {
    if (focus.floor || moving) id = null;
    if (id === hovered) return;
    prepare();
    hovered = id;
    const floor = floorById(id ?? undefined);
    bandTarget = floor ? 1 : 0;
    if (floor) {
      bandRange = new Vector2(
        floor.base - (floor.id === "PT" ? 0.1 : 0.28),
        floor.base + (floor.id === "P4" ? 3.05 : 2.78),
      );
      // Start on the storey itself instead of sliding in from the last one.
      if (cut.uBandAmount.value < 0.05) cut.uBand.value.copy(bandRange);
      void loadFloor(floor).catch(() => {});
    }
    canvas.style.cursor = floor ? "pointer" : "";
    wake();
    if (tell) announce("hover", { floor: id });
  }

  function choose(next: Focus) {
    void go(next);
  }

  let press: { x: number; y: number; at: number; moved: boolean } | null = null;
  function onDown(event: PointerEvent) {
    announce("interrupt");
    press = {
      x: event.clientX,
      y: event.clientY,
      at: event.timeStamp,
      moved: false,
    };
    if (look && !moving) {
      canvas.setPointerCapture(event.pointerId);
      spin = { yaw: 0, pitch: 0 };
    }
  }
  function onMove(event: PointerEvent) {
    if (
      press &&
      Math.hypot(event.clientX - press.x, event.clientY - press.y) > 6
    )
      press.moved = true;
    if (moving) return;
    if (look) {
      canvas.style.cursor = press ? "grabbing" : "grab";
      if (!press) return;
      const k = (camera.fov * Math.PI) / 180 / canvas.clientHeight;
      spin = {
        yaw: event.movementX * k * 0.55,
        pitch: event.movementY * k * 0.45,
      };
      wake();
      return;
    }
    if (event.pointerType === "touch" || press) return;
    locate(event);
    if (!focus.floor) return hover(floorAt());
    if (focus.unit) return;
    const next = unitAt();
    canvas.style.cursor = next ? "pointer" : "";
    if (next !== hoveredUnit) {
      hoveredUnit = next;
      wake();
    }
  }
  function onUp(event: PointerEvent) {
    const click = press && !press.moved && event.timeStamp - press.at < 500;
    press = null;
    if (!click || moving || look || event.button !== 0) return;
    locate(event);
    if (!focus.floor) {
      const id = floorAt();
      if (id) choose({ floor: id });
    } else {
      const id = unitAt();
      if (id && id !== focus.unit) choose({ floor: focus.floor, unit: id });
    }
  }
  const onLeave = () => {
    press = null;
    hoveredUnit = null;
    if (!focus.floor) hover(null);
    wake();
  };
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onLeave);
  canvas.addEventListener("pointerleave", onLeave);

  function refit() {
    const floor = floorById(focus.floor);
    if (!floor || moving || focus.room) return;
    const unit = floor.units.find((item) => item.id === focus.unit);
    place(unit ? unitPose(floor, unit) : planPose(floor));
    controls.update();
    invalidate();
  }

  return {
    go,
    hover: (id: FloorId | null) => hover(id, false),
    prepare,
    updateLabels,
    refit,
    focus: () => focus,
    /** Reset, rotate and zoom keep working on every level of the tour. */
    command(name: string) {
      if (!focus.floor) return false;
      if (moving) return true;
      if (look) {
        if (name === "left") spin.yaw = 0.055;
        else if (name === "right") spin.yaw = -0.055;
        else if (name === "in" || name === "out") {
          camera.fov = Math.max(
            38,
            Math.min(82, camera.fov * (name === "in" ? 0.88 : 1.14)),
          );
          camera.updateProjectionMatrix();
        } else if (name === "reset") {
          const room = floorById(focus.floor)
            ?.units.find((u) => u.id === focus.unit)
            ?.rooms.find((r) => r.id === focus.room);
          if (room?.look && room.stand) {
            look.yaw = Math.atan2(
              room.stand[0] - room.look[0],
              room.look[1] - room.stand[1],
            );
            look.pitch = -0.08;
            camera.fov = compact ? 74 : 66;
            camera.updateProjectionMatrix();
            aim();
          }
        }
        wake();
        return true;
      }
      if (name === "reset") {
        refit();
        return true;
      }
      return false;
    },
    dispose() {
      disposed = true;
      window.clearTimeout(early);
      ticket++;
      cancelAnimationFrame(frame);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onLeave);
      canvas.removeEventListener("pointerleave", onLeave);
      clearOverlay();
      overlay.removeFromParent();
      labels.dispose();
      views.dispose();
      horizon.removeFromParent();
      horizon.geometry.dispose();
      horizon.material.dispose();
      library.dispose();
      stack.settle(null);
      showView(null, null, 0, 0);
      cut.uMist.value = cut.uGlow.value = cut.uBandAmount.value = 0;
    },
  };
}
