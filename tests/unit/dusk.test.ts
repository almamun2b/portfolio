import { describe, expect, it } from "vitest";
import {
  duskLayers,
  foldedMountains,
} from "@/components/effects/background/dusk";

const corners = () => {
  const data = foldedMountains();
  return Array.from({ length: data.length / 3 }, (_, i) => ({
    x: data[i * 3] ?? 0,
    high: data[i * 3 + 1] ?? 0,
    z: data[i * 3 + 2] ?? 0,
  }));
};

/** The highest point between two places across the page. */
const top = (from: number, to: number) =>
  Math.max(
    ...corners()
      .filter(({ x }) => x > from && x < to)
      .map(({ high }) => high),
  );

describe("the mountains under the flock", () => {
  it("are whole triangles that end at the water", () => {
    expect(foldedMountains().length % 9).toBe(0);
    for (const { high } of corners()) expect(high).toBeGreaterThan(-0.1);
  });

  it("are the same at every visit", () => {
    expect(foldedMountains()).toEqual(foldedMountains());
  });

  it("leave the country open between two massifs of unequal size", () => {
    const [left, middle, right] = [top(-64, -36), top(-14, 6), top(30, 60)];
    expect(right).toBeGreaterThan(left);
    expect(left).toBeGreaterThan(middle);
  });

  it("stay behind the flock, which turns around the middle of the scene", () => {
    for (const { z } of corners()) expect(z).toBeLessThan(-10);
  });

  it("are drawn once more, upside down, for the water", () => {
    const [land] = duskLayers(false);
    expect([...(land?.copies.data ?? [])]).toEqual([1, -1]);
  });

  it("have fewer stars over them on a narrow screen", () => {
    const stars = (narrow: boolean) =>
      duskLayers(narrow)[1]?.copies.data.length ?? 0;
    expect(stars(true)).toBeLessThan(stars(false));
  });
});
