import { Color, Mesh, TorusGeometry, type Object3D } from "three";
import { describe, expect, it } from "vitest";
import {
  createLinks,
  createParticles,
  ROOM,
  wrap,
} from "@/components/effects/background/constellation-2/particles";
import {
  createShapes,
  HEIGHT,
} from "@/components/effects/background/constellation-2/shapes";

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

/** How far from the middle the page ends at the depth of a shape. */
const edge = ({ position }: Object3D) =>
  Math.tan(Math.PI / 6) * (30 - position.z);

const allShapes = () => {
  const ink = new Color();
  return createShapes({ a: ink, b: ink, c: ink }, 1);
};
const seenShapes = ({ group }: ReturnType<typeof createShapes>) =>
  group.children.filter((shape) => Math.abs(shape.position.y) < edge(shape));

describe("the second constellation", () => {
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

  it("opens on the picture of the first one: six solids and two rings", () => {
    const shapes = allShapes();
    shapes.place(0, 14);
    expect(seenShapes(shapes)).toHaveLength(8);
    const rings = shapes.group.children.filter(
      (shape) =>
        shape instanceof Mesh && shape.geometry instanceof TorusGeometry,
    );
    expect(rings).toHaveLength(4);
    // Where the first Constellation has them, and facing the page.
    expect(
      rings.slice(0, 2).map((ring) => ring.position.toArray().map(Math.round)),
    ).toEqual([
      [25, -10, -15],
      [-30, 15, -20],
    ]);
    for (const { rotation } of rings)
      expect([rotation.x, rotation.y].map(Math.abs)).toEqual([0, 0]);
  });

  it("has new shapes coming up as the page is read, and never none", () => {
    const shapes = allShapes();
    const met = new Set<Object3D>();
    for (let rise = 0; rise < HEIGHT; rise += 3) {
      shapes.place(rise, 14);
      const seen = seenShapes(shapes);
      expect(seen.length).toBeGreaterThanOrEqual(2);
      expect(seen.length).toBeLessThanOrEqual(8);
      for (const shape of seen) met.add(shape);
    }
    expect(met.size).toBe(shapes.group.children.length);
  });

  it("brings a shape back only where nobody looks", () => {
    const shapes = allShapes();
    for (const shape of shapes.group.children)
      expect(HEIGHT / 2 - 9).toBeGreaterThan(edge(shape));
  });
});
