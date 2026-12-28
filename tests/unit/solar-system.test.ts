import { describe, expect, it } from "vitest";
import {
  createBodies,
  PLANETS,
} from "@/components/effects/background/solar-system/bodies";
import {
  createCamera,
  STOPS,
  STRETCH,
} from "@/components/effects/background/solar-system/camera";
import { KINDS } from "@/components/effects/background/solar-system/planet-shader";
import type { Frame } from "@/components/effects/background/stage";

const ASPECT = 1.6;

interface Moment {
  seconds?: number;
  pointer?: { x: number; y: number };
  scroll?: number;
}

/** Lets the planets run for some seconds, with the pointer and the page at a place. */
function run({ seconds = 3, pointer, scroll = 0 }: Moment = {}) {
  const bodies = createBodies();
  const at = pointer ?? { x: 0, y: 0 };
  const draw = (time: number) => {
    const frame: Frame = {
      time,
      pointer: at,
      eased: at,
      attention: pointer ? 1 : 0,
      scroll,
    };
    const passed = bodies.advance(frame);
    return bodies.balls(
      frame,
      createCamera(frame, ASPECT, bodies.places()),
      passed,
    );
  };
  for (let time = 0; time < seconds; time += 0.1) draw(time);
  return draw(seconds);
}
type Balls = ReturnType<typeof run>;
const find = (balls: Balls, kind: keyof typeof KINDS) => {
  const ball = balls.find((each) => each.kind === KINDS[kind]);
  if (!ball) throw new Error(`No ${kind}`);
  return ball;
};

describe("the solar system", () => {
  it("has the eight planets, and draws the farthest first", () => {
    expect(PLANETS.map(({ kind }) => kind)).toEqual([
      "mercury",
      "venus",
      "earth",
      "mars",
      "jupiter",
      "saturn",
      "uranus",
      "neptune",
    ]);
    const depths = run().map(({ z }) => z);
    expect(depths).toEqual([...depths].sort((a, b) => a - b));
  });

  it("moves a planet a little with the pointer, and never makes it larger", () => {
    const before = find(run(), "jupiter");
    const pointer = { x: before.x + 0.05, y: before.y };
    const touched = find(run({ pointer }), "jupiter");
    expect(touched.x).toBeGreaterThan(before.x);
    expect(touched.x).toBeLessThan(pointer.x);
    expect(touched.lean).not.toBeCloseTo(before.lean, 3);
    // The camera turns with the pointer too, hence not exactly the same.
    expect(touched.size / before.size).toBeCloseTo(1, 1);
  });

  it("lets no planet come near by itself", () => {
    for (const seconds of [6, 9, 20])
      expect(find(run({ seconds }), "earth").size).toBeLessThan(0.06);
  });

  it("flies to every planet as the page is scrolled", () => {
    const visited = STOPS.flatMap(({ planet }) => planet ?? []);
    expect(visited.sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    STOPS.forEach((stop, i) => {
      if (stop.planet === undefined) return;
      const kind = PLANETS[stop.planet]?.kind ?? "earth";
      const there = find(run({ scroll: i * STRETCH }), kind);
      expect(there.x).toBeCloseTo(stop.x, 2);
      expect(there.y).toBeCloseTo(stop.y, 2);
      expect(there.size).toBeCloseTo(stop.size, 2);
      expect(there.solid).toBeGreaterThan(0.2);
    });
  });

  it("never jumps on the way, also not where the journey starts again", () => {
    let last = createCamera(frameAt(0), ASPECT, createBodies().places()).sun;
    for (let scroll = 0.02; scroll < STRETCH * 21; scroll += 0.02) {
      const { sun } = createCamera(
        frameAt(scroll),
        ASPECT,
        createBodies().places(),
      );
      expect(
        Math.hypot(...sun.map((at, i) => at - (last[i] ?? 0))),
      ).toBeLessThan(2.5);
      last = sun;
    }
  });

  it("lets the Moon circle the Earth", () => {
    const angleAt = (seconds: number) => {
      const balls = run({ seconds, scroll: STRETCH * 2 });
      const [earth, moon] = [find(balls, "earth"), find(balls, "moon")];
      const away = Math.hypot((moon.x - earth.x) * ASPECT, moon.y - earth.y);
      expect(away).toBeGreaterThan(earth.size * 0.7);
      return Math.atan2(moon.y - earth.y, (moon.x - earth.x) * ASPECT);
    };
    expect(Math.abs(angleAt(6) - angleAt(3))).toBeGreaterThan(0.3);
  });
});

function frameAt(scroll: number): Frame {
  const rest = { x: 0, y: 0 };
  return { time: 0, pointer: rest, eased: rest, attention: 0, scroll };
}
