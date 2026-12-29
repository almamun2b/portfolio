// © Md Abdul Mamun

import type { BufferGeometry } from "three";
import {
  Color,
  DataTexture,
  Group,
  LinearFilter,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  PerspectiveCamera,
  Points,
  PointsMaterial,
  Scene as ThreeScene,
  SRGBColorSpace,
  WebGLRenderer,
} from "three";
import { readPalette, type Palette } from "../palette";
import type { CreateScene, Frame } from "../stage";
import { createLinks, createParticles } from "./particles";
import { createShapes } from "./shapes";

// The second Constellation. It opens on the picture of the first, and then all
// of it rises as the page is read, the near things faster, while new points and
// shapes come up from below.

/** How far everything rises with a screen of scrolling. */
const RISE = 9;

/** The four colours as three.js wants them. */
const toColors = ({ point, a, b, c }: Palette) => ({
  point: new Color().setRGB(...point, SRGBColorSpace),
  a: new Color().setRGB(...a, SRGBColorSpace),
  b: new Color().setRGB(...b, SRGBColorSpace),
  c: new Color().setRGB(...c, SRGBColorSpace),
});

/** A soft, round dot: a point is a square without one. */
function createDot() {
  const size = 32;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const x = ((i % size) + 0.5) / (size / 2) - 1;
    const y = (Math.floor(i / size) + 0.5) / (size / 2) - 1;
    const inside = Math.min(1, Math.max(0, (1 - Math.hypot(x, y)) * 3));
    data.fill(Math.round(inside * 255), i * 4, i * 4 + 4);
  }
  const dot = new DataTexture(data, size, size);
  dot.minFilter = LinearFilter;
  dot.magFilter = LinearFilter;
  dot.needsUpdate = true;
  return dot;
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
export const copyright = `Constellation 2 ${__CREDIT__}`;

export const createScene: CreateScene = (canvas, { narrow }) => {
  const renderer = createRenderer(canvas);
  if (!renderer) return undefined;

  const scene = new ThreeScene();
  const camera = new PerspectiveCamera(60, 1, 0.1, 1000);
  camera.position.z = 30;

  const colors = toColors(readPalette());
  const particles = createParticles(narrow ? 70 : 185, narrow ? 36 : 80);
  const dot = createDot();
  const pointsMaterial = new PointsMaterial({
    color: colors.point,
    size: 0.32,
    alphaMap: dot,
    transparent: true,
    depthWrite: false,
    opacity: 0.65,
  });
  const links = createLinks(particles);
  const lineMaterial = new LineBasicMaterial({
    color: colors.a,
    vertexColors: true,
    transparent: true,
    opacity: 0.1,
  });
  // The points and their lines are one thing, and turn as one.
  const sky = new Group();
  sky.add(
    new Points(particles.geometry, pointsMaterial),
    new LineSegments(links.geometry, lineMaterial),
  );
  const shapes = createShapes(colors, narrow ? 0.42 : 1);
  scene.add(sky, shapes.group);
  // They are never out of view as a whole.
  for (const object of sky.children) object.frustumCulled = false;

  const step = ({ pointer }: Frame) => {
    particles.step();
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
      shapes.recolor(next);
    },
    draw(frame) {
      if (time !== undefined && frame.time !== time) step(frame);
      time = frame.time;
      const rise = frame.scroll * RISE;
      particles.place(rise);
      links.update();
      shapes.place(rise, frame.time);
      sky.rotation.y = Math.sin(frame.time * 0.04) * 0.12;
      renderer.render(scene, camera);
    },
    dispose() {
      disposeScene(scene);
      dot.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
};
