import { readPalette, type Palette } from "./palette";

// Everything the backgrounds have in common: size, pointer, scroll, theme,
// when to move and when to stand still, and slow devices. A scene only draws.

export interface Frame {
  /** Seconds of movement so far; stands still while the scene is paused. */
  time: number;
  /** Where the pointer is, from -1 to 1 (y up). */
  pointer: { x: number; y: number };
  /** The same, following smoothly behind it. */
  eased: { x: number; y: number };
  /** 1 while the pointer moves over the page, falling to 0 when it rests. */
  attention: number;
  /** How far down the page is, in screens; follows smoothly. */
  scroll: number;
}

export interface Scene {
  /** Resolves once the graphics card has built the shaders. */
  ready: Promise<void>;
  resize: (width: number, height: number, ratio: number) => void;
  recolor: (palette: Palette) => void;
  draw: (frame: Frame) => void;
  dispose: () => void;
}

/** Undefined without WebGL: the page's CSS glows stay. */
export type CreateScene = (
  canvas: HTMLCanvasElement,
  options: { narrow: boolean },
) => Scene | undefined;

export interface SceneModule {
  createScene: CreateScene;
  /** Frames per second at most. Phones never get more than 30. */
  fps: number;
  /**
   * The scene's name and `__CREDIT__`. It stands in the file of each scene, and
   * not in one place for all, so that it goes wherever that file goes.
   */
  copyright: string;
}

export interface StageOptions {
  onReady: () => void;
  /** One frame and no movement, for a small picture of the scene. */
  still?: boolean;
  /** Part of a page and not behind all of it: scrolling changes nothing. */
  framed?: boolean;
}

/** Far enough in for every scene to have taken its shape. */
const START = 14;
const NARROW = 768;
const MAX_RATIO = 1.5;

/** Moves `from` toward `to`; the same speed at any frame rate. */
const follow = (from: number, to: number, seconds: number, speed: number) =>
  from + (to - from) * (1 - Math.exp(-seconds * speed));

/** The pointer may be outside a canvas that is not the whole page. */
const toEdge = (at: number) => Math.min(1.3, Math.max(-1.3, at));

/** Follows the pointer and the scroll position. */
function createSenses(canvas: HTMLCanvasElement, framed: boolean) {
  const frame: Frame = {
    time: START,
    pointer: { x: 0, y: 0 },
    eased: { x: 0, y: 0 },
    attention: 0,
    scroll: 0,
  };
  let moved = -Infinity;
  const onPointer = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    frame.pointer.x = toEdge(((event.clientX - box.left) / box.width) * 2 - 1);
    frame.pointer.y = toEdge(1 - ((event.clientY - box.top) / box.height) * 2);
    moved = event.timeStamp;
  };
  window.addEventListener("pointermove", onPointer, { passive: true });
  return {
    frame,
    advance(now: number, seconds: number) {
      frame.time += seconds;
      frame.eased.x = follow(frame.eased.x, frame.pointer.x, seconds, 2.4);
      frame.eased.y = follow(frame.eased.y, frame.pointer.y, seconds, 2.4);
      const attention = now - moved < 1200 ? 1 : 0;
      frame.attention = follow(frame.attention, attention, seconds, 2);
      const scroll = framed
        ? 0
        : window.scrollY / Math.max(1, window.innerHeight);
      frame.scroll = follow(frame.scroll, scroll, seconds, 3);
    },
    dispose() {
      window.removeEventListener("pointermove", onPointer);
    },
  };
}

/**
 * Watches how long frames really take. When a device can't keep up it is given
 * less to do: first fewer pixels, then fewer frames.
 */
function createGovernor(fps: number, ratio: number) {
  const quality = { fps, ratio };
  let slow = 0;
  let count = 0;
  return {
    quality,
    /** True when the resolution changed. */
    note(milliseconds: number): boolean {
      count += 1;
      if (milliseconds > (1000 / quality.fps) * 1.6) slow += 1;
      if (count < 45) return false;
      const struggling = slow > count / 2;
      slow = 0;
      count = 0;
      if (!struggling) return false;
      if (quality.ratio > 1) {
        quality.ratio = 1;
        return true;
      }
      if (quality.fps > 30) quality.fps = 30;
      else if (quality.ratio > 0.75) {
        quality.ratio = 0.75;
        return true;
      }
      return false;
    },
  };
}

/** Runs a scene on a canvas until the returned function is called. */
export function runStage(
  canvas: HTMLCanvasElement,
  { createScene, fps, copyright }: SceneModule,
  { onReady, still = false, framed = false }: StageOptions,
): (() => void) | undefined {
  const narrow = canvas.clientWidth < NARROW;
  const created = createScene(canvas, { narrow });
  if (!created) return undefined;
  const scene = created;
  canvas.dataset.copyright = copyright;

  const governor = createGovernor(
    narrow ? Math.min(fps, 30) : fps,
    Math.min(window.devicePixelRatio, MAX_RATIO),
  );
  const senses = createSenses(canvas, framed);
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  // Nothing is drawn before the shaders are built.
  let ready = false;
  let raf = 0;
  let last = 0;

  const draw = () => {
    if (ready) scene.draw(senses.frame);
  };
  const resize = () => {
    scene.resize(
      canvas.clientWidth,
      canvas.clientHeight,
      governor.quality.ratio,
    );
    draw();
  };
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const passed = now - last;
    // A little early is fine, or a 60 Hz screen would drop every other frame.
    if (passed < 1000 / governor.quality.fps - 4) return;
    last = now;
    // After a pause the scene goes on from where it stopped.
    senses.advance(now, Math.min(passed, 100) / 1000);
    if (governor.note(passed)) resize();
    else draw();
  };
  const paused = () =>
    still ||
    reduceMotion.matches ||
    document.hidden ||
    document.documentElement.dataset.motion === "paused";
  const play = () => {
    cancelAnimationFrame(raf);
    if (!ready) return;
    if (paused()) {
      draw();
      return;
    }
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };
  // The browser can take the graphics card away (a sleeping laptop, too many
  // pages). The canvas then goes, and the page's CSS glows are what is left.
  const onLost = () => {
    ready = false;
    cancelAnimationFrame(raf);
    delete canvas.dataset.ready;
  };

  const size = new ResizeObserver(resize);
  size.observe(canvas);
  // The smooth scroll puts classes on <html> too: those change nothing here.
  let state = "";
  const theme = new MutationObserver(() => {
    const { classList, dataset } = document.documentElement;
    const next = `${String(classList.contains("light"))} ${dataset.motion ?? ""}`;
    if (next === state) return;
    state = next;
    scene.recolor(readPalette());
    play();
  });
  theme.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class", "data-motion"],
  });
  document.addEventListener("visibilitychange", play);
  reduceMotion.addEventListener("change", play);
  canvas.addEventListener("webglcontextlost", onLost);

  let disposed = false;
  scene.recolor(readPalette());
  void scene.ready.then(
    () => {
      if (disposed) return;
      ready = true;
      play();
      onReady();
    },
    () => undefined, // The shaders didn't build: the CSS glows stay.
  );

  return () => {
    disposed = true;
    ready = false;
    cancelAnimationFrame(raf);
    size.disconnect();
    theme.disconnect();
    senses.dispose();
    document.removeEventListener("visibilitychange", play);
    reduceMotion.removeEventListener("change", play);
    canvas.removeEventListener("webglcontextlost", onLost);
    scene.dispose();
  };
}
