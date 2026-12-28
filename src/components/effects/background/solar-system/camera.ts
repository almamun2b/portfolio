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
uniform vec3 uTilt; // the plane's lean, and its roll
/** From the plane of the orbits into space. */
vec3 orbit(vec3 p) {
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

/** One stop of the journey: which planet, and where on the screen, how large. */
interface Stop {
  /** Its place in PLANETS; undefined shows the whole system. */
  planet?: number;
  /** From -1 to 1. Planets stay at the sides: the text is in the middle. */
  x: number;
  y: number;
  /** Its radius there, in halves of the screen's height. */
  size: number;
}

/** A scroll of this many screens leads from one stop to the next. */
export const STRETCH = 1.15;
/** What the page passes on its way down. After the last it starts again. */
export const STOPS: readonly Stop[] = [
  { x: 0, y: 0, size: 0 },
  { planet: 5, x: 0.7, y: 0.1, size: 0.17 }, // Saturn
  { planet: 2, x: -0.74, y: -0.24, size: 0.18 }, // Earth
  { planet: 4, x: 0.76, y: -0.12, size: 0.27 }, // Jupiter
  { x: 0, y: 0, size: 0 },
  { planet: 3, x: -0.72, y: 0.3, size: 0.14 }, // Mars
  { planet: 7, x: 0.72, y: -0.3, size: 0.17 }, // Neptune
  { planet: 1, x: -0.76, y: 0.05, size: 0.16 }, // Venus
  { planet: 6, x: 0.7, y: 0.3, size: 0.16 }, // Uranus
  { planet: 0, x: 0.74, y: -0.2, size: 0.12 }, // Mercury
];

/** What createCamera() has to know of a planet: where it is, and how large. */
export interface Target {
  /** In the plane of the orbits. */
  place: Place;
  radius: number;
}

const smooth = (t: number) => {
  const at = Math.min(1, Math.max(0, t));
  return at * at * (3 - 2 * at);
};

/**
 * The camera for this moment. It flies from planet to planet as the page is
 * scrolled, and stands still when the page does. Between two planets it draws
 * back, so that the way there is seen. In place of the camera it is the sun,
 * and all that circles it, that is moved.
 */
export function createCamera(
  frame: Frame,
  aspect: number,
  planets: readonly Target[],
): Camera {
  const wide = Math.min(1, Math.max(0, (aspect - 0.6) / 0.8));
  const mix = (narrow: number, full: number) => narrow + (full - narrow) * wide;
  const s = Math.max(0, frame.scroll);
  const lens = mix(2.5, 3.6);
  const tilt = -0.44 - 0.13 * Math.sin(s * 0.6);
  const roll = -0.2 + 0.24 * Math.sin(s * 0.45);

  /** Where the sun has to be for the camera to see a stop as it should. */
  const sunAt = (index: number): Place => {
    const stop = STOPS[index % STOPS.length];
    const planet =
      stop?.planet === undefined ? undefined : planets[stop.planet];
    if (!stop || !planet)
      // On a phone the text fills the top, so the sun is below it.
      return [mix(2.5, index === 0 ? 3 : -4), mix(-7.6, 3.7), 0];
    const away = (planet.radius * lens) / (stop.size * mix(0.7, 1));
    const [x, y, z] = lean(planet.place, tilt, roll);
    return [
      (stop.x * aspect * away) / lens - x,
      (stop.y * away) / lens - y,
      DISTANCE - away - z,
    ];
  };

  const way = s / STRETCH;
  const from = Math.floor(way);
  // It stays with a planet for a while before it goes on.
  const t = smooth((way - from - 0.22) / 0.78);
  const [a, b] = [sunAt(from), sunAt(from + 1)];
  const between = (i: 0 | 1 | 2) => a[i] + (b[i] - a[i]) * t;
  return {
    aspect,
    wide,
    lens,
    distance: DISTANCE,
    yaw: frame.eased.x * 0.05,
    pitch: -frame.eased.y * 0.035,
    sun: [between(0), between(1), between(2) - 26 * t * (1 - t)],
    tilt,
    roll,
  };
}

const turned = (a: number, b: number, angle: number): [number, number] => [
  a * Math.cos(angle) + b * Math.sin(angle),
  -a * Math.sin(angle) + b * Math.cos(angle),
];

/** How the plane of the orbits lies in space. */
function lean([x, y, z]: Place, tilt: number, roll: number): Place {
  const [y1, z1] = turned(y, z, tilt);
  const [x1, y2] = turned(x, y1, roll);
  return [x1, y2, z1];
}

/** The same as orbit() in the shader. */
export function orbit({ sun, tilt, roll }: Camera, place: Place): Place {
  const [x, y, z] = lean(place, tilt, roll);
  return [x + sun[0], y + sun[1], z + sun[2]];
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
  program.set("uTilt", camera.tilt, camera.roll, 0);
}
