import { useThree } from "@react-three/fiber";
import { use, useEffect } from "react";
import {
  BackSide,
  CanvasTexture,
  CircleGeometry,
  Color,
  DoubleSide,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Quaternion,
  SRGBColorSpace,
  SphereGeometry,
  Vector3,
} from "three";
import { loadBaked } from "./baked";
import { applyCutaway } from "./cutaway";

/** x, y (plan metres), height, crown radius, kind — from neighbourhood.py. */
type Tree = [number, number, number, number, number];
const ground = -0.16;
const sun = new Vector3(24, 24, -21).normalize();
export const haze = 0xe9e0d1;

function sequence(seed: number) {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function painted(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return map;
}

/** One spray of leaves, dense at the centre and open at the rim. */
function spray() {
  const random = sequence(77);
  return painted(256, 256, (ctx) => {
    for (let i = 0; i < 620; i++) {
      const a = random() * Math.PI * 2;
      const r = Math.pow(random(), 0.62) * 118;
      const depth = i / 620;
      const l = 20 + depth * 27 + random() * 13;
      ctx.fillStyle = `hsl(${76 + random() * 24} ${32 + random() * 16}% ${l}%)`;
      ctx.beginPath();
      ctx.ellipse(
        128 + Math.cos(a) * r,
        128 + Math.sin(a) * r,
        5 + random() * 5,
        2.4 + random() * 2,
        random() * Math.PI,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  });
}

/** Leaf cards shaded once, from where they sit in the crown. */
function crowns(trees: Tree[], compact: boolean) {
  const map = spray();
  const geometry = new PlaneGeometry();
  const material = new MeshBasicMaterial({
    map,
    side: DoubleSide,
    alphaTest: 0.4,
    alphaToCoverage: true,
  });
  applyCutaway(material, "context");
  const each = compact ? 30 : 64;
  const mesh = new InstancedMesh(geometry, material, trees.length * each);
  const random = sequence(563);
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const at = new Vector3();
  const size = new Vector3();
  const color = new Color();
  const lit = new Color(0xffeec2).multiplyScalar(1.5);
  const shade = new Color(0x3c4a37);
  let n = 0;
  for (const [x, y, h, spread, kind] of trees) {
    const tone = 0.86 + random() * 0.24;
    const warm = random() * 0.12;
    for (let i = 0; i < each; i++) {
      const u = random() * 2 - 1;
      const a = random() * Math.PI * 2;
      const r = 0.45 + 0.55 * Math.sqrt(random());
      const flat = Math.sqrt(1 - u * u);
      const n0 = new Vector3(flat * Math.cos(a), u, flat * Math.sin(a));
      const bump = 0.86 + 0.24 * Math.sin(a * 3 + x) * Math.cos(u * 4 + y);
      at.set(
        x + n0.x * spread * 0.82 * r * bump,
        ground + h * (kind === 1 ? 0.6 : 0.67) + n0.y * h * 0.27 * r * bump,
        -y + n0.z * spread * 0.82 * r * bump,
      );
      turn.setFromEuler(
        new Euler(random() * 1.6 - 0.8, random() * 6.28, random() * 6.28),
      );
      const card = Math.max(0.8, spread * (0.66 + random() * 0.4));
      // Crowns lean over the boundary wall, they do not grow through it.
      const inWall = at.y < 3 && Math.abs(at.x - 13) < 0.9;
      size.setScalar(inWall ? 0 : card);
      matrix.compose(at, turn, size);
      mesh.setMatrixAt(n, matrix);
      const light = Math.max(0, n0.dot(sun) * 0.62 + 0.38) * (0.35 + 0.65 * r);
      color
        .copy(shade)
        .lerp(lit, Math.min(1, light * 1.15))
        .multiplyScalar(tone);
      color.r += warm * light;
      mesh.setColorAt(n++, color);
    }
  }
  mesh.name = "Crowns";
  mesh.computeBoundingSphere();
  return { mesh, parts: [map, geometry, material, mesh] };
}

/** Hazy late-afternoon sky; its horizon is the colour of the fog. */
function sky() {
  const random = sequence(19);
  const map = painted(1024, 512, (ctx) => {
    const wash = ctx.createLinearGradient(0, 0, 0, 512);
    wash.addColorStop(0, "#8fb0c8");
    wash.addColorStop(0.3, "#a9c1cf");
    wash.addColorStop(0.41, "#c6d2d5");
    wash.addColorStop(0.465, "#dfddd5");
    wash.addColorStop(0.49, "#" + haze.toString(16));
    wash.addColorStop(1, "#" + haze.toString(16));
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, 1024, 512);
    ctx.filter = "blur(7px)";
    for (let i = 0; i < 46; i++) {
      const x = random() * 1024;
      const y = 90 + random() * 118;
      const w = 50 + random() * 130;
      for (let k = 0; k < 9; k++) {
        ctx.fillStyle = `rgba(255,248,236,${0.05 + random() * 0.09})`;
        for (const wrap of [-1024, 0, 1024]) {
          ctx.beginPath();
          ctx.ellipse(
            x + wrap + (random() - 0.5) * w,
            y + (random() - 0.5) * 10,
            w * (0.2 + random() * 0.4),
            2 + random() * 6,
            0,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
      }
    }
  });
  const geometry = new SphereGeometry(200, 48, 24);
  const material = new MeshBasicMaterial({
    map,
    side: BackSide,
    fog: false,
    toneMapped: false,
    depthWrite: false,
    depthTest: false,
  });
  applyCutaway(material, "context");
  const mesh = new Mesh(geometry, material);
  mesh.name = "Sky";
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  // Infinitely far: it travels with the visitor and stays behind everything.
  mesh.onBeforeRender = (_renderer, _scene, camera) =>
    void mesh.matrixWorld.copyPosition(camera.matrixWorld);
  return { mesh, parts: [map, geometry, material] };
}

/** Fields beyond the modelled blocks, until the haze closes them. */
function plain() {
  const geometry = new CircleGeometry(290, 48).rotateX(-Math.PI / 2);
  const material = new MeshBasicMaterial({ color: 0xb4b08a });
  applyCutaway(material, "context");
  const mesh = new Mesh(geometry, material);
  mesh.position.y = ground - 0.3;
  mesh.name = "Fields";
  return { mesh, parts: [geometry, material] };
}

type Setting = { root: Group; dispose(): void };
let pending: Promise<Setting> | undefined;

async function build(compact: boolean, anisotropy: number): Promise<Setting> {
  const root = new Group();
  root.name = "EnvironmentRoot";
  const parts: { dispose(): void }[] = [];
  for (const piece of [sky(), plain()]) {
    root.add(piece.mesh);
    parts.push(...piece.parts);
  }
  try {
    const baked = await loadBaked(
      "contesto",
      { compact, anisotropy },
      () => "context",
      true,
    );
    root.add(baked.scene);
    parts.push(...baked.disposables);
    let trees: Tree[] = [];
    baked.scene.traverse((node) => {
      if (typeof node.userData.trees === "string")
        trees = JSON.parse(node.userData.trees);
    });
    const leaves = crowns(trees, compact);
    root.add(leaves.mesh);
    parts.push(...leaves.parts);
  } catch {
    // The building stays explorable on its plain if the setting is missing.
  }
  return {
    root,
    dispose() {
      for (const part of parts) part.dispose();
    },
  };
}

/** Conceptual surroundings of the orbit view, with precomputed light. */
export function Neighbourhood({ compact }: { compact: boolean }) {
  const renderer = useThree((s) => s.gl);
  pending ??= build(compact, renderer.capabilities.getMaxAnisotropy());
  const setting = use(pending);
  useEffect(
    () => () => {
      pending = undefined;
      setting.dispose();
    },
    [setting],
  );
  return <primitive object={setting.root} />;
}
