import { describe, expect, it } from "vitest";
import {
  createBodies,
  PLANETS,
} from "@/components/effects/background/solar-system/bodies";
import { createCamera } from "@/components/effects/background/solar-system/camera";
import { KINDS } from "@/components/effects/background/solar-system/planet-shader";
import type { Frame } from "@/components/effects/background/stage";

const ASPECT = 1.6;

/** Lets the planets run for some seconds, with the pointer resting at a place. */
function run(narrow: boolean, seconds: number, pointer = { x: 0, y: 0 }) {
  const bodies = createBodies(narrow);
  const frame = (time: number): Frame => ({
    time,
    pointer,
    eased: { x: 0, y: 0 },
    attention: 0,
    scroll: 0,
  });
  let view = { aim: { x: 0, y: 0 }, zoom: 1 };
  for (let time = 0; time <= seconds; time += 0.1) {
    const { aim, zoom } = bodies.advance(
      frame(time),
      createCamera(frame(time), ASPECT, view.aim, view.zoom),
    );
    view = { aim: { ...aim }, zoom };
  }
  const camera = createCamera(frame(seconds), ASPECT, view.aim, view.zoom);
  return { balls: bodies.balls(frame(seconds), camera), zoom: view.zoom };
}
type Balls = ReturnType<typeof run>["balls"];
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
    const depths = run(false, 1).balls.map(({ z }) => z);
    expect(depths).toEqual([...depths].sort((a, b) => a - b));
  });

  it("brings the planet at the pointer near, and only that one", () => {
    const far = run(false, 3).balls;
    const { x, y } = find(far, "earth");
    const { balls, zoom } = run(false, 3, { x, y });
    expect(find(balls, "earth").size).toBeGreaterThan(
      find(far, "earth").size * 3,
    );
    expect(find(balls, "saturn").size).toBeLessThan(
      find(far, "saturn").size * 1.5,
    );
    expect(zoom).toBeGreaterThan(1.2);
  });

  it("lets the Moon circle the Earth", () => {
    const pointer = find(run(false, 3).balls, "earth");
    const angleAt = (seconds: number) => {
      const { balls } = run(false, seconds, pointer);
      const [earth, moon] = [find(balls, "earth"), find(balls, "moon")];
      const away = Math.hypot((moon.x - earth.x) * ASPECT, moon.y - earth.y);
      expect(away).toBeGreaterThan(earth.size * 0.7);
      return Math.atan2(moon.y - earth.y, (moon.x - earth.x) * ASPECT);
    };
    expect(Math.abs(angleAt(6) - angleAt(3))).toBeGreaterThan(0.3);
  });

  it("lets the planets come by on their own when nobody points", () => {
    // A visit is seven seconds long, after a pause of four.
    expect(run(true, 3).zoom).toBeCloseTo(1, 1);
    expect(run(true, 9).zoom).toBeGreaterThan(1.2);
  });
});
