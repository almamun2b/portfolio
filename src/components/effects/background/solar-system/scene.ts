// © Md Abdul Mamun

import {
  attribute,
  clear,
  createProgram,
  getContext,
  release,
  resizeCanvas,
  type Program,
} from "../gl";
import type { Layer } from "../gl-scene";
import type { CreateScene } from "../stage";
import { createBodies, PLANETS, type Ball } from "./bodies";
import {
  aimProgram,
  createCamera,
  createGlide,
  project,
  seen,
  type Camera,
} from "./camera";
import {
  KINDS,
  PLANET_FRAGMENT,
  PLANET_VERTEX,
  SUN_FRAGMENT,
} from "./planet-shader";
import { createSky } from "./sky";
import { smallThings } from "./small-things";

// Solar system: the sun and its eight planets, with the Milky Way behind them.
// Scrolling turns it slowly, and never faster than is calm. Everything keeps its
// real colours, but only a little of its light: it is a background.

const SUN = 1.3;
/** How much of their real light they get: this is a background. */
const SUNLIGHT = 0.19;
const PLANETLIGHT = 0.32;
const SKYLIGHT = 0.25;
/** How far the square of a planet goes, in its radii: room for air or rings. */
const ROOM: Partial<Record<number, number>> = {
  [KINDS.saturn]: 2.4,
  [KINDS.uranus]: 1.95,
};

function buildLayer(gl: WebGL2RenderingContext, layer: Layer) {
  const { vertex, fragment, shape, copies, mode } = layer;
  const vertices = gl.createVertexArray();
  gl.bindVertexArray(vertices);
  attribute(gl, 0, shape.data, shape.size);
  attribute(gl, 1, copies.data, copies.size, true);
  return {
    program: createProgram(gl, vertex, fragment, [shape.name, copies.name]),
    draw: () => {
      gl.bindVertexArray(vertices);
      gl.drawArraysInstanced(
        mode === "strip" ? gl.TRIANGLE_STRIP : gl.TRIANGLES,
        0,
        shape.data.length / shape.size,
        copies.data.length / copies.size,
      );
    },
  };
}

/** Which way the sunlight comes from, as the camera sees it. */
function lightAt(camera: Camera, place: Ball["place"]) {
  const [x, y, z] = seen(camera, place);
  const [sx, sy, sz] = seen(camera, camera.sun);
  const away = Math.hypot(sx - x, sy - y, sz - z) || 1;
  // A little from our side too, or the near planets would only show their night.
  const light = [(sx - x) / away, (sy - y) / away, (sz - z) / away + 1.1];
  const long = Math.hypot(...light);
  return light.map((part) => part / long) as [number, number, number];
}

/** The axis of a planet: up from the plane of the orbits, and leaning. */
function poleOf(camera: Camera, lean: number): [number, number, number] {
  const side = camera.roll + lean;
  const up = Math.cos(-camera.tilt * 0.8);
  return [
    -Math.sin(-side) * up,
    Math.cos(side) * up,
    Math.sin(-camera.tilt * 0.8),
  ];
}

export const fps = 60;
export const copyright = `Solar system ${__CREDIT__}`;

export const createScene: CreateScene = (canvas, { narrow }) => {
  const gl = getContext(canvas);
  if (!gl) return undefined;

  const sky = createSky(gl, narrow);
  const things = smallThings(
    PLANETS.map(({ orbit }) => orbit),
    narrow,
  );
  const behind = things.behind.map((layer) => buildLayer(gl, layer));
  const before = things.before.map((layer) => buildLayer(gl, layer));
  const planet = createProgram(gl, PLANET_VERTEX, PLANET_FRAGMENT, ["aCorner"]);
  const sun = createProgram(gl, PLANET_VERTEX, SUN_FRAGMENT, ["aCorner"]);
  const square = gl.createVertexArray();
  gl.bindVertexArray(square);
  attribute(gl, 0, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), 2);
  const programs = [
    ...sky.programs,
    ...[...behind, ...before].map(({ program }) => program),
    planet,
    sun,
  ];

  const bodies = createBodies();
  const glide = createGlide();

  return {
    ready: Promise.all(programs.map(({ ready }) => ready)).then(
      () => undefined,
    ),
    resize(width, height, ratio) {
      resizeCanvas(gl, width, height, ratio);
      sky.renew();
    },
    recolor(palette) {
      for (const program of programs) program.recolor(palette);
      sky.renew();
    },
    draw(now) {
      const { drawingBufferWidth: width, drawingBufferHeight: height } = gl;
      const aspect = width / height;
      const seconds = bodies.advance(now);
      const frame = { ...now, scroll: glide(now.scroll, seconds) };
      const camera = createCamera(frame, aspect);
      const aim = (program: Program) => {
        aimProgram(program, frame, camera, { width, height });
      };
      const drawSquare = () => {
        gl.bindVertexArray(square);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1);
      };

      // Text runs over the sun as soon as the page is scrolled, and on a phone always.
      const reading = Math.min(1, Math.max(0, frame.scroll * 1.6));
      const calm = 1 - 0.4 * Math.max(reading, 0.6 * (1 - camera.wide));

      clear(gl);
      sky.draw(
        aim,
        [
          frame.eased.x * 0.012 + Math.sin(frame.scroll * 0.4) * 0.05,
          frame.eased.y * 0.012 - frame.scroll * 0.07,
          1 + 0.05 * Math.sin(frame.scroll * 0.9),
        ],
        SKYLIGHT * (1 - 0.3 * Math.max(reading, 1 - camera.wide)),
      );
      for (const { program, draw } of behind) {
        aim(program);
        draw();
      }

      const middle = project(camera, camera.sun);
      const drawSun = () => {
        // Behind the camera, or about to pass it.
        const solid = Math.min(1, Math.max(0, (-middle.z - 5) / 6));
        if (solid === 0) return;
        const size = SUN * middle.scale;
        aim(sun);
        sun.set("uBody", middle.x, middle.y, size, 3.6);
        // Near by it fills much of the screen, so it gets less light there.
        const large = Math.min(1, 0.2 / size);
        sun.set(
          "uShow",
          SUNLIGHT * calm * solid * large,
          1,
          2 / (size * height),
        );
        drawSquare();
      };
      let sunDrawn = false;
      for (const ball of bodies.balls(frame, camera, seconds)) {
        if (!sunDrawn && ball.z > middle.z) {
          drawSun();
          sunDrawn = true;
        }
        const room = ROOM[ball.kind] ?? 1.3;
        const reach = ball.size * room;
        if (
          ball.solid === 0 ||
          Math.abs(ball.x) > 1 + reach / aspect ||
          Math.abs(ball.y) > 1 + reach
        )
          continue;
        aim(planet);
        planet.set("uBody", ball.x, ball.y, ball.size, room);
        planet.set("uKind", ball.kind);
        planet.set("uLight", ...lightAt(camera, ball.place));
        planet.set("uPole", ...poleOf(camera, ball.lean));
        planet.set("uTurn", ball.turn);
        planet.set(
          "uShow",
          PLANETLIGHT * ball.bright,
          ball.solid,
          2 / (ball.size * height),
        );
        drawSquare();
      }
      if (!sunDrawn) drawSun();

      for (const { program, draw } of before) {
        aim(program);
        draw();
      }
    },
    dispose() {
      for (const program of programs) program.dispose();
      release(gl);
    },
  };
};
