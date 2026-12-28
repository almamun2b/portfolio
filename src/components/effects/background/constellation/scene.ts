// © Md Abdul Mamun

import type { BufferGeometry } from "three";
import {
  Color,
  IcosahedronGeometry,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  OctahedronGeometry,
  PerspectiveCamera,
  Points,
  PointsMaterial,
  Scene as ThreeScene,
  SRGBColorSpace,
  TetrahedronGeometry,
  TorusGeometry,
  WebGLRenderer,
} from "three";
import { readPalette, type Palette } from "../palette";
import type { CreateScene, Frame } from "../stage";
import { createLinkBuffer, createParticles, type Particles } from "./particles";

// Drifting points joined by faint "constellation" lines, low-opacity wireframe
// solids, and a camera that eases toward the pointer.

/** The four colours as three.js wants them. */
const toColors = ({ point, a, b, c }: Palette) => ({
  point: new Color().setRGB(...point, SRGBColorSpace),
  a: new Color().setRGB(...a, SRGBColorSpace),
  b: new Color().setRGB(...b, SRGBColorSpace),
  c: new Color().setRGB(...c, SRGBColorSpace),
});
type Colors = ReturnType<typeof toColors>;

function createShapes(scene: ThreeScene, palette: Colors) {
  const materials = [
    new MeshBasicMaterial({
      color: palette.a,
      wireframe: true,
      transparent: true,
      opacity: 0.13,
    }),
    new MeshBasicMaterial({
      color: palette.b,
      wireframe: true,
      transparent: true,
      opacity: 0.09,
    }),
    new MeshBasicMaterial({
      color: palette.c,
      wireframe: true,
      transparent: true,
      opacity: 0.08,
    }),
  ] as const;
  const geometries = [
    new OctahedronGeometry(4),
    new TetrahedronGeometry(3),
    new IcosahedronGeometry(2.5),
    new OctahedronGeometry(2.5),
    new TetrahedronGeometry(2),
    new OctahedronGeometry(1.8),
  ];
  const shapes = geometries.map((geometry, i) => {
    const mesh = new Mesh(geometry, materials[i % 3]);
    mesh.position.set(
      (Math.random() - 0.5) * 60,
      (Math.random() - 0.5) * 40,
      (Math.random() - 0.5) * 20 - 5,
    );
    mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
    scene.add(mesh);
    return {
      mesh,
      speed: Math.random() * 0.004 + 0.001,
      dir: Math.random() > 0.5 ? 1 : -1,
      phase: Math.random() * Math.PI * 2,
    };
  });

  const ringA = new Mesh(
    new TorusGeometry(8, 0.3, 16, 80),
    new MeshBasicMaterial({
      color: palette.a,
      transparent: true,
      opacity: 0.05,
      wireframe: true,
    }),
  );
  ringA.position.set(25, -10, -15);
  const ringB = new Mesh(
    new TorusGeometry(5, 0.2, 12, 60),
    new MeshBasicMaterial({
      color: palette.b,
      transparent: true,
      opacity: 0.04,
      wireframe: true,
    }),
  );
  ringB.position.set(-30, 15, -20);
  scene.add(ringA, ringB);

  return { shapes, rings: [ringA, ringB] as const, materials };
}

function createRenderer(canvas: HTMLCanvasElement) {
  // Asked for here first: without WebGL, three.js writes an error to the
  // console. The options repeat those below, which a given context ignores.
  const context = canvas.getContext("webgl2", {
    alpha: true,
    antialias: false,
    powerPreference: "low-power",
  });
  if (!context) return undefined;
  try {
    // No antialiasing: the scene is soft, ambient detail, and MSAA is the
    // costliest part of each frame on weak GPUs.
    return new WebGLRenderer({
      canvas,
      context,
      alpha: true,
      antialias: false,
      powerPreference: "low-power",
    });
  } catch {
    return undefined;
  }
}

function disposeScene(scene: ThreeScene) {
  scene.traverse((object) => {
    if (
      object instanceof Mesh ||
      object instanceof Points ||
      object instanceof LineSegments
    ) {
      (object.geometry as BufferGeometry).dispose();
      const material = object.material as
        { dispose: () => void } | { dispose: () => void }[];
      for (const m of Array.isArray(material) ? material : [material])
        m.dispose();
    }
  });
}

/** The scene moves a step at a time, and is made for this many a second. */
export const fps = 30;
export const copyright = `Constellation ${__CREDIT__}`;

export const createScene: CreateScene = (canvas, { narrow }) => {
  const renderer = createRenderer(canvas);
  if (!renderer) return undefined;

  const scene = new ThreeScene();
  const camera = new PerspectiveCamera(60, 1, 0.1, 1000);
  camera.position.z = 30;

  const colors = toColors(readPalette());
  const particles: Particles = createParticles(narrow ? 60 : 150);
  const pointsMaterial = new PointsMaterial({
    color: colors.point,
    size: 0.28,
    transparent: true,
    opacity: 0.65,
  });
  const points = new Points(particles.geometry, pointsMaterial);
  scene.add(points);

  const links = createLinkBuffer(particles);
  const lineMaterial = new LineBasicMaterial({
    color: colors.a,
    transparent: true,
    opacity: 0.07,
  });
  scene.add(new LineSegments(links.geometry, lineMaterial));
  const { shapes, rings, materials } = createShapes(scene, colors);

  let steps = 0;
  const step = ({ pointer }: Frame) => {
    steps += 1;
    particles.step();
    points.rotation.y += 0.0004;
    for (const s of shapes) {
      s.mesh.rotation.x += s.speed * s.dir;
      s.mesh.rotation.y += s.speed;
      s.mesh.position.y += Math.sin(steps * 0.01 + s.phase) * 0.015;
    }
    rings[0].rotation.x += 0.003;
    rings[0].rotation.y += 0.002;
    rings[1].rotation.x += 0.002;
    rings[1].rotation.z += 0.003;
    if (steps % 30 === 0) links.update();
    camera.position.x += (pointer.x * 10.8 - camera.position.x) * 0.04;
    camera.position.y += (pointer.y * 4.8 - camera.position.y) * 0.04;
    camera.lookAt(scene.position);
  };

  let time: number | undefined;
  return {
    ready: renderer.compileAsync(scene, camera).then(() => undefined),
    resize(width, height, ratio) {
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
    },
    recolor(palette) {
      const next = toColors(palette);
      pointsMaterial.color.copy(next.point);
      lineMaterial.color.copy(next.a);
      materials[0].color.copy(next.a);
      materials[1].color.copy(next.b);
      materials[2].color.copy(next.c);
    },
    draw(frame) {
      // Standing still, the lines are brought up to date at once.
      if (time === undefined || frame.time === time) links.update();
      else step(frame);
      time = frame.time;
      renderer.render(scene, camera);
    },
    dispose() {
      disposeScene(scene);
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
};
