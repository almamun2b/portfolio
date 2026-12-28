// © Md Abdul Mamun

import { BufferAttribute, BufferGeometry } from "three";
import { seeds } from "../gl-scene";

/** The room the points drift in. It is higher than what is ever seen of it. */
export const ROOM = { height: 66, depth: 40 } as const;
const LINK_DISTANCE = 14;
const MAX_LINKS = 1200;

/**
 * What leaves at the top comes in again at the bottom, so the page never runs
 * out of new things. The place is counted from the middle.
 */
export function wrap(place: number, height: number): number {
  const at = (place / height + 0.5) % 1;
  return ((at + 1) % 1) * height - height / 2;
}

export interface Particles {
  geometry: BufferGeometry;
  /** Where the points are seen: x, y, z of each. */
  positions: Float32Array;
  count: number;
  step: () => void;
  /** Puts every point at its place, with the whole room risen by `rise`. */
  place: (rise: number) => void;
}

export function createParticles(count: number, width: number): Particles {
  const chance = seeds(count, 5);
  const home = new Float32Array(count * 3);
  const velocity = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const [x = 0, y = 0, z = 0, vx = 0, vy = 0] = chance.subarray(i * 5);
    home.set(
      [(x - 0.5) * width, (y - 0.5) * ROOM.height, (z - 0.5) * ROOM.depth],
      i * 3,
    );
    velocity.set([(vx - 0.5) * 0.018, (vy - 0.5) * 0.018], i * 2);
  }
  const positions = home.slice();
  const geometry = new BufferGeometry();
  const attribute = new BufferAttribute(positions, 3);
  geometry.setAttribute("position", attribute);

  return {
    geometry,
    positions,
    count,
    step() {
      for (let i = 0; i < count; i++) {
        const x = (home[i * 3] ?? 0) + (velocity[i * 2] ?? 0);
        home[i * 3] = x;
        home[i * 3 + 1] = (home[i * 3 + 1] ?? 0) + (velocity[i * 2 + 1] ?? 0);
        if (Math.abs(x) > width / 2)
          velocity[i * 2] = -Math.sign(x) * Math.abs(velocity[i * 2] ?? 0);
      }
    },
    place(rise) {
      for (let i = 0; i < count; i++) {
        positions[i * 3] = home[i * 3] ?? 0;
        positions[i * 3 + 1] = wrap((home[i * 3 + 1] ?? 0) + rise, ROOM.height);
      }
      attribute.needsUpdate = true;
    },
  };
}

/**
 * Lines between points that are close to each other. The closer they are the
 * clearer the line, so none ever appears or goes at once. One buffer is
 * allocated up front and only its draw range changes.
 */
export function createLinks({ positions, count }: Particles) {
  const ends = new Float32Array(MAX_LINKS * 6);
  const colors = new Float32Array(MAX_LINKS * 8).fill(1);
  const geometry = new BufferGeometry();
  const endsAttribute = new BufferAttribute(ends, 3);
  const colorAttribute = new BufferAttribute(colors, 4);
  geometry.setAttribute("position", endsAttribute);
  geometry.setAttribute("color", colorAttribute);
  const limit = LINK_DISTANCE * LINK_DISTANCE;

  const update = () => {
    let links = 0;
    for (let i = 0; i < count && links < MAX_LINKS; i++) {
      const ax = positions[i * 3] ?? 0;
      const ay = positions[i * 3 + 1] ?? 0;
      const az = positions[i * 3 + 2] ?? 0;
      for (let j = i + 1; j < count && links < MAX_LINKS; j++) {
        const dx = (positions[j * 3] ?? 0) - ax;
        const dz = (positions[j * 3 + 2] ?? 0) - az;
        // The nearest of the other one's places: over the seam, if need be.
        const dy = wrap((positions[j * 3 + 1] ?? 0) - ay, ROOM.height);
        const far = dx * dx + dy * dy + dz * dz;
        if (far >= limit) continue;
        const at = links * 6;
        ends[at] = ax;
        ends[at + 1] = ay;
        ends[at + 2] = az;
        ends[at + 3] = ax + dx;
        ends[at + 4] = ay + dy;
        ends[at + 5] = az + dz;
        const clear = 1 - far / limit;
        colors[links * 8 + 3] = clear;
        colors[links * 8 + 7] = clear;
        links += 1;
      }
    }
    geometry.setDrawRange(0, links * 2);
    endsAttribute.needsUpdate = true;
    colorAttribute.needsUpdate = true;
    return links;
  };

  return { geometry, update };
}
