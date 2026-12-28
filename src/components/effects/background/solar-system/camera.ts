import type { Program } from "../gl";
import type { Frame } from "../stage";

// Where things of the solar system are on the screen. The planets are placed
// here, in the browser, because the pointer has to find them; the belt, the
// orbits and the comet are placed by the same sums in the shader (PLACE).

export interface Camera {
  aspect: number;
  /** 0 on a phone, 1 on a wide screen. */
  wide: number;
  /** How strongly the lens enlarges. */
  lens: number;
  distance: number;
  yaw: number;
  pitch: number;
  /** The sun, in the middle of everything. */
  sun: readonly [number, number, number];
  /** How far the plane of the orbits leans toward us, and to the side. */
  tilt: number;
  roll: number;
  /** The place on screen it draws nearer to, and how much. */
  aim: { x: number; y: number };
  zoom: number;
}

export interface OnScreen {
  /** From -1 to 1, y up. */
  x: number;
  y: number;
  /** Half the height of the screen per unit of space, there. */
  scale: number;
  /** In front of the camera: the less negative, the nearer. */
  z: number;
}

export const PLACE = /* glsl */ `
uniform vec3 uSun;
uniform vec3 uTilt; // the plane's lean, its roll, and the zoom
uniform vec3 uAim;
/** From the plane of the orbits into space. */
vec3 orbit(vec3 p) {
  p.yz *= turn(uTilt.x);
  p.xy *= turn(uTilt.y);
  return p + uSun;
}
vec4 look(vec3 p) {
  vec4 at = toScreen(toCamera(p));
  at.xy = ((at.xy / at.w - uAim.xy) * uTilt.z + uAim.xy) * at.w;
  return at;
}
`;

const DISTANCE = 30;

/** The camera for this moment. The sun wanders as the page is scrolled, so every part of it has another view. */
export function createCamera(
  frame: Frame,
  aspect: number,
  aim: Camera["aim"],
  zoom: number,
): Camera {
  const wide = Math.min(1, Math.max(0, (aspect - 0.6) / 0.8));
  const mix = (narrow: number, full: number) => narrow + (full - narrow) * wide;
  const s = frame.scroll;
  return {
    aspect,
    wide,
    lens: mix(2.5, 3.6),
    distance: DISTANCE,
    yaw: frame.eased.x * 0.05,
    pitch: -frame.eased.y * 0.035,
    sun: [
      mix(
        2.5 * Math.cos(s * 0.6),
        -2.3 * Math.cos(s * 0.55) + 7 * Math.sin(s * 0.55),
      ),
      // On a phone the text fills the top, so the sun is below it.
      mix(
        -7.6 + 4 * (1 - Math.cos(s * 0.5)),
        3.7 - 1.6 * (1 - Math.cos(s * 0.7)),
      ),
      0,
    ],
    tilt: -0.44 - 0.13 * Math.sin(s * 0.6),
    roll: -0.2 + 0.24 * Math.sin(s * 0.45),
    aim,
    zoom,
  };
}

const turned = (a: number, b: number, angle: number): [number, number] => [
  a * Math.cos(angle) + b * Math.sin(angle),
  -a * Math.sin(angle) + b * Math.cos(angle),
];

/** The same as orbit() in the shader. */
export function orbit(
  camera: Camera,
  [x, y, z]: readonly [number, number, number],
): [number, number, number] {
  const [y1, z1] = turned(y, z, camera.tilt);
  const [x1, y2] = turned(x, y1, camera.roll);
  const [sx, sy, sz] = camera.sun;
  return [x1 + sx, y2 + sy, z1 + sz];
}

/** As the camera sees it: the same as toCamera() in the shader. */
export function seen(
  camera: Camera,
  [x, y, z]: readonly [number, number, number],
): [number, number, number] {
  const [x1, z1] = turned(x, z, camera.yaw);
  const [y1, z2] = turned(y, z1, camera.pitch);
  return [x1, y1, z2 - camera.distance];
}

/** The same as look() in the shader. */
export function project(
  camera: Camera,
  place: readonly [number, number, number],
  zoomed = true,
): OnScreen {
  const [x, y, z] = seen(camera, place);
  const scale = camera.lens / -z;
  const at = { x: (x * scale) / camera.aspect, y: y * scale };
  if (!zoomed) return { ...at, scale, z };
  const { aim, zoom } = camera;
  return {
    x: (at.x - aim.x) * zoom + aim.x,
    y: (at.y - aim.y) * zoom + aim.y,
    scale: scale * zoom,
    z,
  };
}

/** Tells a program about the frame and the camera. */
export function aimProgram(
  program: Program,
  frame: Frame,
  camera: Camera,
  { width, height }: { width: number; height: number },
): void {
  program.use();
  program.view(frame, camera.distance, 0);
  program.set("uScreen", camera.aspect, camera.lens, width, height);
  program.set("uView", camera.yaw, camera.pitch, camera.distance);
  program.set("uSun", ...camera.sun);
  program.set("uTilt", camera.tilt, camera.roll, camera.zoom);
  program.set("uAim", camera.aim.x, camera.aim.y, 0);
}
