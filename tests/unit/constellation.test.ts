import { Color } from "three";
import { describe, expect, it } from "vitest";
import {
  createLinks,
  createParticles,
  ROOM,
  wrap,
} from "@/components/effects/background/constellation/particles";
import { createShapes } from "@/components/effects/background/constellation/shapes";

/** From how far down to how far up the camera sees at the back of the room. */
const SEEN = Math.tan(Math.PI / 6) * (30 + ROOM.depth / 2);

const heights = (positions: Float32Array) =>
  Array.from(positions).filter((_, i) => i % 3 === 1);

/** The lines that can be seen, each as "x,y,z,x,y,z" rounded. */
function seenLinks(rise: number) {
  const particles = createParticles(150, 80);
  const links = createLinks(particles);
  particles.place(rise);
  const count = links.update();
  const ends = links.geometry.getAttribute("position").array;
  return Array.from({ length: count }, (_, i) =>
    Array.from(ends.slice(i * 6, i * 6 + 6)),
  );
}

describe("the constellation", () => {
  it("lets what leaves at the top come in at the bottom", () => {
    expect(wrap(34, 66)).toBeCloseTo(-32);
    expect(wrap(-34, 66)).toBeCloseTo(32);
    expect(wrap(12 + 66 * 7, 66)).toBeCloseTo(12);
  });

  it("moves points over the seam only where nobody looks", () => {
    expect(ROOM.height / 2).toBeGreaterThan(SEEN);
    const particles = createParticles(150, 80);
    let before = heights(particles.positions);
    for (let rise = 0; rise < 140; rise += 0.5) {
      particles.place(rise);
      const now = heights(particles.positions);
      now.forEach((y, i) => {
        const last = before[i] ?? 0;
        if (Math.abs(y - last) > 1)
          expect(Math.min(Math.abs(y), Math.abs(last))).toBeGreaterThan(SEEN);
      });
      before = now;
    }
  });

  it("keeps the same lines while the page is scrolled", () => {
    const [first, later] = [seenLinks(0), seenLinks(27)];
    expect(first.length).toBeGreaterThan(100);
    expect(later).toHaveLength(first.length);
    for (const [ax = 0, ay = 0, az = 0, bx = 0, by = 0, bz = 0] of later)
      expect(Math.hypot(bx - ax, by - ay, bz - az)).toBeLessThan(14);
  });

  it("shows shapes wherever the page is", () => {
    const ink = new Color();
    const shapes = createShapes({ a: ink, b: ink, c: ink }, 1);
    for (let rise = 0; rise < 90; rise += 3) {
      shapes.place(rise, 0);
      const seen = shapes.group.children.filter(
        ({ position: { y, z } }) =>
          Math.abs(y) < Math.tan(Math.PI / 6) * (30 - z),
      );
      expect(seen.length).toBeGreaterThanOrEqual(2);
      expect(seen.length).toBeLessThanOrEqual(6);
    }
  });
});
