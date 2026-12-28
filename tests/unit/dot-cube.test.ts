import { describe, expect, it } from "vitest";
import { cubeDots } from "@/components/effects/background/dot-cube";
import { fieldLayers } from "@/components/effects/background/dot-field";

describe("the dot cube", () => {
  const side = 5;
  const all = cubeDots(side);
  const dots = Array.from({ length: all.length / 4 }, (_, i) => [
    ...all.subarray(i * 4, i * 4 + 4),
  ]);

  it("has dots on the faces only, each one once", () => {
    expect(dots).toHaveLength(2 * (side ** 3 - (side - 2) ** 3));
    for (const [x = 0, y = 0, z = 0] of dots)
      expect(Math.max(Math.abs(x), Math.abs(y), Math.abs(z))).toBe(1);
    expect(new Set(dots.map(String)).size).toBe(dots.length);
  });

  it("has the same dots in both cubes, so each can become the other", () => {
    const cube = (which: number) =>
      dots.filter((dot) => dot[3] === which).map((dot) => dot.slice(0, 3));
    expect(cube(0)).toEqual(cube(1));
  });

  it("has space around it on every side, and less of it on a phone", () => {
    const copies = (narrow: boolean) =>
      fieldLayers(narrow).map(({ copies: { data } }) => data);
    const [loose = new Float32Array()] = copies(false);
    // Each quarter of the page has its share of the loose dots.
    const quarters = [0, 0, 0, 0];
    for (let i = 0; i < loose.length; i += 4) {
      const at = (loose[i] ?? 0) < 0.5 ? 0 : 1;
      const quarter = at + ((loose[i + 1] ?? 0) < 0.5 ? 0 : 2);
      quarters[quarter] = (quarters[quarter] ?? 0) + 1;
    }
    for (const count of quarters)
      expect(count).toBeGreaterThan((loose.length / 4) * 0.2);
    expect(copies(true)[0]?.length).toBeLessThan(loose.length / 2);
  });
});
