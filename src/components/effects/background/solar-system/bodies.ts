import type { Frame } from "../stage";
import { orbit, project, type Camera, type OnScreen } from "./camera";
import { KINDS, type Kind } from "./planet-shader";

// The planets and what they do: where each is on its orbit, which one the
// pointer is at, and how near that one has come.

interface Planet {
  kind: Kind;
  /** From the sun. The real distances and sizes would leave the screen empty. */
  orbit: number;
  radius: number;
  /** Where on its orbit it starts, in turns. */
  start: number;
  /** Its size when it has come near, in halves of the screen's height. */
  near: number;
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
    near: 0.13,
    lean: 0,
    day: 0.05,
  },
  {
    kind: "venus",
    orbit: 3.4,
    radius: 0.27,
    start: 0.43,
    near: 0.17,
    lean: 0.05,
    day: -0.04,
  },
  {
    kind: "earth",
    orbit: 4.7,
    radius: 0.32,
    start: 0.13,
    near: 0.21,
    lean: 0.41,
    day: 0.12,
    moons: [{ kind: "moon", far: 1.85, radius: 0.27, speed: 0.42 }],
  },
  {
    kind: "mars",
    orbit: 6,
    radius: 0.23,
    start: 0.62,
    near: 0.16,
    lean: 0.44,
    day: 0.12,
  },
  {
    kind: "jupiter",
    orbit: 8.9,
    radius: 0.86,
    start: 0.815,
    near: 0.27,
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
    near: 0.2,
    lean: 0.47,
    day: 0.18,
  },
  {
    kind: "uranus",
    orbit: 13.8,
    radius: 0.48,
    start: 0.545,
    near: 0.18,
    lean: 1.71,
    day: 0.13,
  },
  {
    kind: "neptune",
    orbit: 16.2,
    radius: 0.46,
    start: 0.755,
    near: 0.18,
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
  place: [number, number, number];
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

/** The part of the screen under the site's header, in halves of its height. */
const HEADER = 0.18;

/** Seconds a planet gets when nobody points at one, and the pause after it. */
const VISIT = { stay: 7, pause: 4 };

export function createBodies(narrow: boolean) {
  const angles = PLANETS.map(({ start }) => start * Math.PI * 2);
  const near = PLANETS.map(() => 0);
  const aim = { x: 0, y: 0 };
  let last: number | null = null;

  /** The planet that should come near, if any. */
  function wanted(frame: Frame, at: readonly OnScreen[], aspect: number) {
    const { x, y } = frame.pointer;
    const pointing = narrow ? frame.attention > 0.3 : x !== 0 || y !== 0;
    if (pointing) {
      let best = -1;
      let least = Infinity;
      at.forEach((planet, i) => {
        const size = near[i] ?? 0;
        const away = Math.hypot((planet.x - x) * aspect, planet.y - y);
        // One that has come near keeps the pointer longer.
        const reach = 0.13 + (PLANETS[i]?.near ?? 0) * size * 0.9;
        if (away < reach && away < least) [best, least] = [i, away];
      });
      return best;
    }
    // Nobody points: they come by one after the other, if they are in view.
    const { stay, pause } = VISIT;
    const visit = Math.floor(frame.time / (stay + pause));
    if (frame.time % (stay + pause) < pause) return -1;
    const visible = at.flatMap((planet, i) =>
      Math.abs(planet.x) < 0.8 && Math.abs(planet.y) < 0.8 ? i : [],
    );
    return visible[(visit * 3) % Math.max(1, visible.length)] ?? -1;
  }

  /** Moves everything on to this frame. `camera` is where it looked last. */
  function advance(frame: Frame, camera: Camera) {
    const seconds = Math.min(
      0.1,
      Math.max(0, frame.time - (last ?? frame.time)),
    );
    last = frame.time;
    const at = PLANETS.map((planet, i) =>
      project(
        camera,
        orbit(camera, onOrbit(planet.orbit, angles[i] ?? 0)),
        false,
      ),
    );
    const zoomed = at.map((planet) => ({
      ...planet,
      x: (planet.x - camera.aim.x) * camera.zoom + camera.aim.x,
      y: (planet.y - camera.aim.y) * camera.zoom + camera.aim.y,
    }));
    const chosen = wanted(frame, zoomed, camera.aspect);
    PLANETS.forEach((planet, i) => {
      near[i] = follow(
        near[i] ?? 0,
        i === chosen ? 1 : 0,
        seconds,
        i === chosen ? 2.2 : 3,
      );
      // Inner planets are faster, as they really are. One that has come near waits.
      const speed = 0.16 / Math.pow(planet.orbit, 1.1);
      angles[i] =
        (angles[i] ?? 0) + seconds * speed * (1 - 0.92 * (near[i] ?? 0));
    });
    const target = at[chosen];
    if (target) {
      // The first time there is no way to go: it draws nearer from where it is.
      const speed = Math.max(...near) < 0.05 ? 60 : 3;
      aim.x = follow(aim.x, target.x, seconds, speed);
      aim.y = follow(aim.y, target.y, seconds, speed);
    }
    return { aim, zoom: 1 + 0.32 * Math.max(...near) };
  }

  /** Everything there is to draw, the farthest first. The sun has no kind. */
  function balls(frame: Frame, camera: Camera): Ball[] {
    const all = PLANETS.flatMap((planet, i) => {
      const close = near[i] ?? 0;
      const place = orbit(camera, onOrbit(planet.orbit, angles[i] ?? 0));
      const at = project(camera, place);
      const light = welcome(at, frame, camera);
      const full = planet.near * (narrow ? 0.72 : 1) * (0.55 + 0.45 * light);
      const base = planet.radius * at.scale;
      const size = base + Math.max(0, full - base) * close;
      // One that comes near at the edge of the screen comes in from it.
      const inside = (value: number, edge: number) =>
        value + (Math.min(edge, Math.max(-edge, value)) - value) * close;
      at.x = inside(at.x, 1 - (size * 1.5) / camera.aspect);
      at.y = inside(at.y, 1 - HEADER - size * 1.1);
      // And it is in front of everything else.
      at.z += close * 40;
      const ball: Ball = {
        ...at,
        kind: KINDS[planet.kind],
        size,
        place,
        lean: planet.lean,
        turn: frame.time * planet.day,
        bright: light * (0.86 + 0.14 * close),
        solid: 1,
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
          solid: planet.kind === "earth" ? 1 : between(0.15, 0.6, close),
        };
      });
      return [ball, ...moons];
    });
    return all.sort((a, b) => a.z - b.z);
  }

  return { advance, balls };
}

/** Counterclockwise, as seen from the north; that half of an orbit is far away. */
function onOrbit(far: number, angle: number): [number, number, number] {
  return [Math.cos(angle) * far, 0, -Math.sin(angle) * far];
}
