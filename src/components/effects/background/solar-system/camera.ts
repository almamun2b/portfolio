import type { Program } from "../gl";
import type { Frame } from "../stage";

// Where things of the solar system are on the screen. The planets are placed
// here, in the browser, because the pointer has to find them; the belt, the
// orbits and the comet are placed by the same sums in the shader (PLACE).

export type Place = readonly [x: number, y: number, z: number];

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
  sun: Place;
  /** How far the plane of the orbits leans toward us, and to the side. */
  tilt: number;
  roll: number;
  /** How far the page has turned it all around the sun. */
  spin: number;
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
uniform vec3 uTilt; // the plane's lean, its roll, and how far it has turned
/** From the plane of the orbits into space. */
vec3 orbit(vec3 p) {
  p.xz *= turn(uTilt.z);
  p.yz *= turn(uTilt.x);
  p.xy *= turn(uTilt.y);
  return p + uSun;
}
vec4 look(vec3 p) {
  return toScreen(toCamera(p));
}
/** 0 for what is about to pass the camera, so that it never fills the page. */
float passing(vec4 at) {
  return smoothstep(2.0, 6.0, at.w);
}
`;

const DISTANCE = 30;

/** The highest speed of the glide, in screens a second. */
const TOP_SPEED = 0.55;

/**
 * Follows the scrolling of the page the way something heavy would: it sets off
 * slowly, never goes faster than TOP_SPEED, and comes to rest slowly. A leap to
 * the end of a page is a long, calm drift here.
 */
export function createGlide() {
  let at = 0;
  let speed = 0;
  return (target: number, seconds: number): number => {
    const wanted = (target - at) * 0.75;
    const most = Math.min(TOP_SPEED, Math.max(-TOP_SPEED, wanted));
    speed += (most - speed) * (1 - Math.exp(-seconds * 3));
    at += speed * seconds;
    return at;
  };
}

/**
 * The camera for this moment. It always sees the whole system, so the eye never
 * loses its place. As the page is read, the planets turn a little around the
 * sun, the sun swings slowly from one side to the other, and all of it comes a
 * little nearer and goes back. In place of the camera it is the sun, and all
 * that circles it, that is moved.
 */
export function createCamera(frame: Frame, aspect: number): Camera {
  const wide = Math.min(1, Math.max(0, (aspect - 0.6) / 0.8));
  const mix = (narrow: number, full: number) => narrow + (full - narrow) * wide;
  const s = Math.max(0, frame.scroll);
  // On a phone the text fills the top, so the sun is below it.
  const x = mix(1.2, 3.6) * Math.cos(s * 0.3) + mix(1.3, -0.6);
  const y = mix(-7.6, 3.7) - mix(-1.2, 1.4) * Math.sin(s * 0.18) ** 2;
  return {
    aspect,
    wide,
    lens: mix(2.5, 3.6),
    distance: DISTANCE,
    yaw: frame.eased.x * 0.05,
    pitch: -frame.eased.y * 0.035,
    sun: [x, y, 2.6 * Math.sin(s * 0.36)],
    tilt: -0.44 - 0.1 * Math.sin(s * 0.4),
    roll: -0.2 + 0.16 * Math.sin(s * 0.33),
    spin: s * 0.1,
  };
}

const turned = (a: number, b: number, angle: number): [number, number] => [
  a * Math.cos(angle) + b * Math.sin(angle),
  -a * Math.sin(angle) + b * Math.cos(angle),
];

/** The same as orbit() in the shader. */
export function orbit(
  { sun, tilt, roll, spin }: Camera,
  [x, y, z]: Place,
): Place {
  const [x1, z1] = turned(x, z, spin);
  const [y1, z2] = turned(y, z1, tilt);
  const [x2, y2] = turned(x1, y1, roll);
  return [x2 + sun[0], y2 + sun[1], z2 + sun[2]];
}

/** As the camera sees it: the same as toCamera() in the shader. */
export function seen(
  camera: Camera,
  [x, y, z]: Place,
): [number, number, number] {
  const [x1, z1] = turned(x, z, camera.yaw);
  const [y1, z2] = turned(y, z1, camera.pitch);
  return [x1, y1, z2 - camera.distance];
}

/** The same as look() in the shader. */
export function project(camera: Camera, place: Place): OnScreen {
  const [x, y, z] = seen(camera, place);
  const scale = camera.lens / Math.max(0.01, -z);
  return { x: (x * scale) / camera.aspect, y: y * scale, scale, z };
}

/** Tells a program about the frame and the camera. */
export function aimProgram(
  program: Program,
  frame: Frame,
  camera: Camera,
  { width, height }: { width: number; height: number },
): void {
  program.use();
  program.view(frame, {
    distance: camera.distance,
    sway: 0,
    travel: 0,
    level: 0.34,
  });
  program.set("uScreen", camera.aspect, camera.lens, width, height);
  program.set("uView", camera.yaw, camera.pitch, camera.distance);
  program.set("uSun", ...camera.sun);
  program.set("uTilt", camera.tilt, camera.roll, camera.spin);
}
