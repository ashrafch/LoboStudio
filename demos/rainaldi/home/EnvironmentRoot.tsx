import { useEffect, useMemo } from "react";
import {
  BoxGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DoubleSide,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  RepeatWrapping,
  SRGBColorSpace,
  Vector3,
  type BufferGeometry,
} from "three";

// All coordinates are metres in the unchanged assembly frame, Y up.
function residentialSetting(compact: boolean) {
  const root = new Group();
  root.name = "EnvironmentRoot";
  let seed = 563;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function texture(
    size: number,
    draw: (ctx: CanvasRenderingContext2D) => void,
  ) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    draw(canvas.getContext("2d")!);
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    return map;
  }
  const grit = texture(128, (ctx) => {
    ctx.fillStyle = "#e2ddd6";
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 10000; i++) {
      const v = Math.floor(201 + random() * 45);
      ctx.fillStyle = "rgb(" + v + "," + v + "," + v + ")";
      ctx.fillRect(random() * 128, random() * 128, 1, 1);
    }
  });
  grit.wrapS = grit.wrapT = RepeatWrapping;
  grit.repeat.set(14, 3);
  // Cutout sprays with individual leaf silhouettes retain gaps for sky and light.
  const leaves = texture(128, (ctx) => {
    for (let twig = 0; twig < 20; twig++) {
      const x = 20 + random() * 88,
        y = 15 + random() * 92;
      for (let i = 0; i < 22; i++) {
        ctx.fillStyle =
          "hsl(" +
          (65 + random() * 20) +
          ", " +
          (18 + random() * 15) +
          "%, " +
          (28 + random() * 34) +
          "%)";
        ctx.beginPath();
        ctx.ellipse(
          x + (random() - 0.5) * 30,
          y + (random() - 0.5) * 25,
          2 + random() * 3,
          1.8,
          random() * 3,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }
  });
  const solid = new MeshStandardMaterial({ roughness: 0.86 });
  const pavement = new MeshStandardMaterial({ map: grit, roughness: 0.96 });
  const canopy = new MeshStandardMaterial({
    map: leaves,
    side: DoubleSide,
    alphaTest: 0.38,
    roughness: 0.94,
  });
  const box = new BoxGeometry(),
    trunk = new CylinderGeometry(0.36, 0.54, 1, 8),
    spray = new PlaneGeometry();
  type Placement = { matrix: Matrix4; color: Color };
  function batch(
    name: string,
    geometry: BufferGeometry,
    material: MeshStandardMaterial,
  ) {
    const instances: Placement[] = [];
    function place(
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      color: string,
      rx = 0,
      ry = 0,
      rz = 0,
    ) {
      instances.push({
        matrix: new Matrix4().compose(
          new Vector3(x, y, z),
          new Quaternion().setFromEuler(new Euler(rx, ry, rz)),
          new Vector3(w, h, d),
        ),
        color: new Color(color),
      });
    }
    function finish() {
      const mesh = new InstancedMesh(geometry, material, instances.length);
      mesh.name = name;
      mesh.castShadow = !compact;
      mesh.receiveShadow = true;
      instances.forEach(({ matrix, color }, i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, color);
      });
      mesh.computeBoundingSphere();
      root.add(mesh);
    }
    return { place, finish };
  }
  const fabric = batch("Facades, kerbs and fittings", box, solid);
  const ground = batch("Street and gardens", box, pavement);
  const wood = batch("Trunks and branches", trunk, solid);
  const foliage = batch("Leaf sprays", spray, canopy);
  const block = fabric.place;
  // The foreground apron, grass, planting and boundary walls inside the survey are authored.
  ground.place(0, -0.84, 0, 680, 0.2, 680, "#a1ad87");
  // Surround the measured footprint at street grade; retain its original surfaces.
  for (const [x, z, w, d] of [
    [-111, 0, 178, 200],
    [107, 0, 186, 200],
    [-4, -60, 36, 83],
    [-4, 58, 36, 86],
  ]) {
    ground.place(x, -0.46, z, w, 0.62, d, "#a3af8c");
  }
  ground.place(0, -0.13, -23.25, 180, 0.12, 6.6, "#6b6b68");
  for (const z of [-19.03, -27.48]) {
    ground.place(0, -0.08, z, 180, 0.2, 1.78, "#d6cfc2");
    block(0, -0.03, z + (z > -23 ? -0.88 : 0.88), 180, 0.15, 0.16, "#b1a998");
    for (let x = -65; x <= 65; x += 3.6)
      block(x, 0.022, z, 0.015, 0.007, 1.6, "#b7b1a5");
  }
  // A side lane and short garden paths lead to the neighbouring residences.
  ground.place(-29, -0.14, 29, 4.8, 0.12, 94, "#85837a");
  for (const [x, z, w, d, stories] of [
    [-36, -4, 9, 9, 2],
    [-39, 18, 11, 10, 2],
    [-15, 33, 12, 9, 2],
    [-34, -39, 10, 8, 2],
    [2, -43, 10, 9, 2],
  ]) {
    const h = stories * 2.65;
    block(x, h / 2 - 0.45, z, w, h, d, "#c5bcac");
    // Parapet, recessed roof deck, chimney and a sheltered front entrance.
    block(x, h - 0.17, z, w - 0.34, 0.14, d - 0.34, "#928a7e");
    block(x + w * 0.29, h + 0.42, z + d * 0.14, 0.6, 1.55, 0.78, "#ac9b86");
    block(x + w * 0.29, h + 1.2, z + d * 0.14, 0.72, 0.12, 0.9, "#746e63");
    block(x - w * 0.17, 0.85, z - d / 2 - 0.055, 0.97, 2.1, 0.12, "#625e51");
    block(x - w * 0.17, 2.04, z - d / 2 - 0.42, 1.8, 0.12, 0.94, "#b2a794");
    ground.place(x, -0.13, z, w + 4, 0.12, d + 4, "#929e7c");
    block(x, h - 0.36, z, w + 0.48, 0.27, d + 0.48, "#a29b90");
    block(x, 0.1, z, w + 0.25, 0.42, d + 0.25, "#a49b8e");
    for (let level = 0; level < stories; level++) {
      for (const bay of [-1, 0, 1])
        for (const side of [-1, 1]) {
          const bx = x + bay * w * 0.29,
            bz = z + side * (d / 2 + 0.035),
            by = 1.15 + level * 2.65;
          block(bx, by, bz, 1.25, 1.5, 0.09, "#777b76");
          block(bx, by, bz + side * 0.06, 0.065, 1.48, 0.06, "#d3cbbc");
          block(bx, by - 0.8, bz, 1.5, 0.13, 0.35, "#d9d2c3");
        }
      for (const side of [-1, 1])
        for (const dz of [-2, 2])
          block(
            x + side * (w / 2 + 0.03),
            1.15 + level * 2.65,
            z + dz,
            0.09,
            1.45,
            1.25,
            "#777b76",
          );
    }
    ground.place(
      x - w * 0.17,
      -0.075,
      z - d / 2 - 2.1,
      1.45,
      0.1,
      4.2,
      "#c6bcaa",
    );
  }
  for (const x of [-44, -20, 10, 35]) {
    block(x, 1.8, -28, 0.105, 3.75, 0.105, "#777a73");
    block(x, 3.68, -27.7, 0.22, 0.12, 0.75, "#666961");
  }
  const trees = [
    [-26, 5, 5.3],
    [-26, 12, 5.9],
    [-26, -9, 5.5],
    [-19, 23, 5],
    [-8, 26, 6.1],
    [-30, -30, 5.6],
    [-12, -33, 5.8],
    [12, -35, 5.1],
    [-45, 0, 7],
    [-46, 12, 6],
    [-39, 30, 6],
    [-55, -29, 7],
  ];
  for (const [x, z, h] of trees) {
    wood.place(x, h * 0.26 - 0.6, z, 0.25, h * 0.58, 0.25, "#847968");
    for (let limb = 0; limb < 7; limb++) {
      const a = limb * 2.4 + random() * 0.35,
        reach = 1 + random() * 0.7;
      const bx = x + Math.cos(a) * reach,
        bz = z + Math.sin(a) * reach,
        by = h * (0.62 + random() * 0.27) - 0.6;
      wood.place(
        (x + bx) / 2,
        by - 0.85,
        (z + bz) / 2,
        0.1,
        2.3,
        0.1,
        "#887d69",
        Math.sin(a) * 0.65,
        0,
        -Math.cos(a) * 0.65,
      );
      for (let j = 0; j < (compact ? 6 : 11); j++) {
        foliage.place(
          bx + (random() - 0.5) * 1.9,
          by + (random() - 0.5) * 1.5,
          bz + (random() - 0.5) * 1.9,
          2.3,
          2.6,
          1,
          "#d5d5b8",
          random() * 1.3,
          random() * Math.PI,
          random() * 2,
        );
      }
    }
  }
  for (const group of [ground, fabric, wood, foliage]) group.finish();
  return {
    root,
    dispose() {
      root.traverse((node) => {
        if (node instanceof InstancedMesh) node.dispose();
      });
      for (const item of [
        solid,
        pavement,
        canopy,
        box,
        trunk,
        spray,
        leaves,
        grit,
      ])
        item.dispose();
    },
  };
}

export function EnvironmentRoot({ compact }: { compact: boolean }) {
  const setting = useMemo(() => residentialSetting(compact), [compact]);
  useEffect(() => () => setting.dispose(), [setting]);
  return <primitive object={setting.root} />;
}
