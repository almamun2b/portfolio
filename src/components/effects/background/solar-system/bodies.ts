import type { Frame } from "../stage";
import {
  orbit,
  project,
  type Camera,
  type OnScreen,
  type Place,
  type Target,
} from "./camera";
import { KINDS, type Kind } from "./planet-shader";

// The planets and what they do: where each is on its orbit, and how it answers
// the pointer.

interface Planet {
  kind: Kind;
  /** From the sun. The real distances and sizes would leave the screen empty. */
  orbit: number;
  radius: number;
  /** Where on its orbit it starts, in turns. */
  start: number;
  /** How far its axis leans, in radians: the real ones. */
  lean: number;
  /** Turns of its day, in radians a second. */
  day: number;
  moons?: { kind: Kind; far: number; radius: number; speed: number }[];
}

export const PLANETS: readonly Planet[] = [
  {
    kind: "mercury",
    orbit: 2.4,
    radius: 0.16,
    start: 0.06,
    lean: 0,
    day: 0.05,
  },
  {
    kind: "venus",
    orbit: 3.4,
    radius: 0.27,
    start: 0.43,
    lean: 0.05,
    day: -0.04,
  },
  {
    kind: "earth",
    orbit: 4.7,
    radius: 0.32,
    start: 0.13,
    lean: 0.41,
    day: 0.12,
    moons: [{ kind: "moon", far: 1.85, radius: 0.27, speed: 0.42 }],
  },
  {
    kind: "mars",
    orbit: 6,
    radius: 0.23,
    start: 0.62,
    lean: 0.44,
    day: 0.12,
  },
  {
    kind: "jupiter",
    orbit: 8.9,
    radius: 0.86,
    start: 0.815,
    lean: 0.05,
    day: 0.2,
    moons: [
      { kind: "io", far: 1.45, radius: 0.06, speed: 0.9 },
      { kind: "europa", far: 1.75, radius: 0.052, speed: 0.62 },
      { kind: "ganymede", far: 2.15, radius: 0.085, speed: 0.4 },
      { kind: "callisto", far: 2.6, radius: 0.078, speed: 0.26 },
    ],
  },
  {
    kind: "saturn",
    orbit: 11.4,
    radius: 0.68,
    start: 0.9,
    lean: 0.47,
    day: 0.18,
  },
  {
    kind: "uranus",
    orbit: 13.8,
    radius: 0.48,
    start: 0.545,
    lean: 1.71,
    day: 0.13,
  },
  {
    kind: "neptune",
    orbit: 16.2,
    radius: 0.46,
    start: 0.755,
    lean: 0.49,
    day: 0.13,
  },
];

/** One ball to draw. */
export interface Ball extends OnScreen {
  kind: number;
  /** On screen, in halves of its height. */
  size: number;
  /** The same in space, for the light. */
  place: Place;
  lean: number;
  turn: number;
  bright: number;
  solid: number;
}

/** Moves `from` toward `to`; the same speed at any frame rate. */
const follow = (from: number, to: number, seconds: number, speed: number) =>
  from + (to - from) * (1 - Math.exp(-seconds * speed));
const between = (from: number, to: number, at: number) => {
  const t = Math.min(1, Math.max(0, (at - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/**
 * How much of a planet's light is welcome at a place on the screen. At the top
 * of a wide page the text is on the left; further down it is everywhere.
 */
function welcome(
  { x, y }: OnScreen,
  frame: Frame,
  { aspect, wide }: Camera,
): number {
  const reading = between(0.1, 0.9, frame.scroll);
  const left =
    between(0.02, -0.22, x) *
    between(0.62, 0.42, y) *
    between(0.9, 1.3, aspect);
  return Math.min(
    1 - 0.42 * Math.max(reading, 1 - wide),
    1 - 0.55 * left * (1 - reading),
  );
}

/** A planet closer to the camera than this fades: it would cover the text. */
const PASSING = { from: 6, gone: 3 };

export function createBodies() {
  const angles = PLANETS.map(({ start }) => start * Math.PI * 2);
  /** How much each notices the pointer, from 0 to 1. */
  const touched = PLANETS.map(() => 0);
  let last: number | null = null;

  /** Where the planets are, for the camera to find them. */
  const places = (): Target[] =>
    PLANETS.map(({ orbit: far, radius }, i) => ({
      place: onOrbit(far, angles[i] ?? 0),
      radius,
    }));

  /** Moves the planets on to this frame. Inner ones are faster, as they really are. */
  function advance(frame: Frame) {
    const seconds = Math.min(
      0.1,
      Math.max(0, frame.time - (last ?? frame.time)),
    );
    last = frame.time;
    PLANETS.forEach((planet, i) => {
      angles[i] =
        (angles[i] ?? 0) + (seconds * 0.16) / Math.pow(planet.orbit, 1.1);
    });
    return seconds;
  }

  /** Everything there is to draw, the farthest first. The sun has no kind. */
  function balls(frame: Frame, camera: Camera, seconds: number): Ball[] {
    const all = PLANETS.flatMap((planet, i) => {
      const place = orbit(camera, onOrbit(planet.orbit, angles[i] ?? 0));
      const at = project(camera, place);
      const size = planet.radius * at.scale;
      const light = welcome(at, frame, camera);

      // A planet never grows under the pointer. It only gives way a little, and
      // turns with it, the way a ball does that is touched.
      const { x, y } = frame.eased;
      const off = { x: (x - at.x) * camera.aspect, y: y - at.y };
      const touch = Math.hypot(off.x, off.y) < size + 0.1 ? frame.attention : 0;
      const near = follow(touched[i] ?? 0, touch, seconds, 3);
      touched[i] = near;
      at.x += (off.x * near * 0.12) / camera.aspect;
      at.y += off.y * near * 0.12;

      const solid = between(PASSING.gone, PASSING.from, -at.z);
      const ball: Ball = {
        ...at,
        kind: KINDS[planet.kind],
        size,
        place,
        lean: planet.lean - off.x * near * 0.5,
        turn: frame.time * planet.day + off.x * near * 1.2,
        bright: light,
        solid,
      };
      const moons = (planet.moons ?? []).map((moon, n): Ball => {
        const angle = frame.time * moon.speed + n * 1.9 + 0.7;
        const far = moon.far * size;
        // They circle in the plane of the orbits, seen from the same height.
        return {
          ...ball,
          x: at.x + (Math.cos(angle) * far) / camera.aspect,
          y: at.y + Math.sin(angle) * far * 0.4,
          z: at.z - Math.sin(angle) * 0.01,
          kind: KINDS[moon.kind],
          size: Math.max(size * moon.radius, 0.0035),
          lean: 0,
          turn: angle,
          // From far away the small moons would only be specks.
          solid:
            solid * (planet.kind === "earth" ? 1 : between(0.1, 0.2, size)),
        };
      });
      return [ball, ...moons];
    });
    return all.sort((a, b) => a.z - b.z);
  }

  return { places, advance, balls };
}

/** Counterclockwise, as seen from the north; that half of an orbit is far away. */
function onOrbit(far: number, angle: number): Place {
  return [Math.cos(angle) * far, 0, -Math.sin(angle) * far];
}
