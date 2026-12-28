import { describe, expect, it } from "vitest";
import {
  buildThings,
  type ThingName,
} from "@/components/effects/background/things";
import { UNPACK } from "@/components/effects/background/web";

const NAMES: ThingName[] = [
  "cube",
  "tag",
  "hexagon",
  "braces",
  "pyramid",
  "hash",
  "octahedron",
  "parens",
];
const { edges, faces } = buildThings(NAMES);
/** Every fourth number, from the first or a later one. */
const each = (numbers: number[], from: number) =>
  numbers.filter((_, i) => i % 4 === from);

describe("the things in the webs", () => {
  it("says of every edge and corner which thing it belongs to", () => {
    const all = NAMES.map((_, i) => i);
    const owner = (packed: number) => packed & 4095;
    expect([...new Set(each(edges, 1).map(owner))]).toEqual(all);
    // Only the solids have faces.
    expect([...new Set(each(faces, 1).map(owner))]).toEqual([0, 2, 4, 6]);
  });

  it("packs numbers a graphics card can hold exactly", () => {
    for (const number of [...edges, ...each(faces, 0), ...each(faces, 1)])
      expect(Math.fround(number)).toBe(number);
  });

  // With mod() and + 0.5 some cards rounded the number of a thing up: half of a
  // tag hung on the next thing, and its faces were a beam of light in between.
  it("reads the number of a thing without rounding it", () => {
    expect(UNPACK).toContain("return int(both) & 4095;");
    const rounded = each(edges, 1).some(
      (packed) => (Math.fround(packed + 0.5) & 4095) !== (packed & 4095),
    );
    expect(rounded).toBe(true);
  });

  it("draws an edge that two faces share once", () => {
    const { edges: cube } = buildThings(["cube"]);
    expect(cube).toHaveLength(12 * 4);
    const { edges: pyramid } = buildThings(["pyramid"]);
    expect(pyramid).toHaveLength(6 * 4);
  });
});
