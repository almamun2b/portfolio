import { describe, expect, it } from "vitest";
import { cubeDots } from "@/components/effects/background/dot-cube";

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
});
