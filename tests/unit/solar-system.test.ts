import { describe, expect, it } from "vitest";
import {
  createBodies,
  PLANETS,
} from "@/components/effects/background/solar-system/bodies";
import {
  createCamera,
  createGlide,
  project,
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
    return bodies.balls(frame, createCamera(frame, ASPECT), passed);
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

  it("moves only a little with every screen that is scrolled", () => {
    for (let scroll = 0; scroll < 12; scroll += 0.5) {
      const [here, there] = [run({ scroll }), run({ scroll: scroll + 1 })];
      for (const { kind } of PLANETS) {
        const [a, b] = [find(here, kind), find(there, kind)];
        const moved = Math.hypot((b.x - a.x) * ASPECT, b.y - a.y);
        expect(moved, `${kind} from ${String(scroll)}`).toBeLessThan(0.45);
        expect(b.size / a.size).toBeGreaterThan(0.85);
        expect(b.size / a.size).toBeLessThan(1.15);
      }
    }
  });

  it("keeps the sun in sight all the way down", () => {
    for (let scroll = 0; scroll < 20; scroll += 0.25)
      for (const aspect of [0.46, ASPECT]) {
        const camera = createCamera(frameAt(scroll), aspect);
        const { x, y } = project(camera, camera.sun);
        expect(Math.abs(x)).toBeLessThan(0.7);
        expect(Math.abs(y)).toBeLessThan(0.85);
      }
  });

  it("drifts calmly after a leap down the page, and stops there", () => {
    const glide = createGlide();
    let last = 0;
    let fastest = 0;
    for (let i = 0; i < 60 * 30; i++) {
      const at = glide(9, 1 / 60);
      const step = at - last;
      if (i === 0) expect(step).toBeLessThan(0.002);
      fastest = Math.max(fastest, step * 60);
      expect(at).toBeLessThan(9.05);
      last = at;
    }
    expect(fastest).toBeLessThan(0.6);
    expect(last).toBeCloseTo(9, 1);
  });

  it("lets the Moon circle the Earth", () => {
    const angleAt = (seconds: number) => {
      const balls = run({ seconds, scroll: 2 });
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
