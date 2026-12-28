import { describe, expect, it } from "vitest";
import {
  chartLayers,
  figureLines,
  FIGURES,
  toChart,
} from "@/components/effects/background/star-chart";

const angleOf = ([x, y]: readonly [number, number]) => Math.atan2(y, x);

describe("the star chart", () => {
  it("has the Pole Star in the middle, and the equator all around", () => {
    expect(Math.hypot(...toChart([2.53, 89.3]))).toBeLessThan(1);
    const equator = [0, 5, 13, 21].map((hours) =>
      Math.hypot(...toChart([hours, 0])),
    );
    for (const far of equator) expect(far).toBeCloseTo(equator[0] ?? 0);
  });

  it("is not a mirror image: the hours run clockwise, as seen from below", () => {
    expect(angleOf(toChart([1, 40]))).toBeLessThan(angleOf(toChart([0, 40])));
  });

  it("lets the pointers of the Great Bear lead to the Pole Star", () => {
    const [dubhe, merak] = FIGURES.ursaMajor?.stars ?? [];
    if (!dubhe || !merak) throw new Error("No Great Bear");
    const [ax, ay] = toChart(merak);
    const [bx, by] = toChart(dubhe);
    // On from Merak through Dubhe, five times as far again.
    expect(Math.hypot(bx + (bx - ax) * 5, by + (by - ay) * 5)).toBeLessThan(4);
  });

  it("draws every line between two stars that are there", () => {
    let lines = 0;
    for (const { stars, lines: paths } of Object.values(FIGURES))
      for (const path of paths) {
        lines += path.length - 1;
        for (const star of path) expect(stars[star]).toBeDefined();
      }
    expect(figureLines()).toHaveLength(lines * 4);
    expect(figureLines().every(Number.isFinite)).toBe(true);
  });

  it("has less to draw on a phone", () => {
    const work = (narrow: boolean) =>
      chartLayers(narrow).reduce(
        (sum, { shape, copies }) =>
          sum + shape.data.length * (copies.data.length / copies.size),
        0,
      );
    expect(work(true)).toBeLessThan(work(false) * 0.7);
  });
});
