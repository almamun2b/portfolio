"use client";

import { useEffect, useRef } from "react";

/** Without the background on Save-Data, or when the file can't be loaded. */
const loadScene = () => {
  const { connection } = navigator as Navigator & {
    connection?: { saveData?: boolean };
  };
  return connection?.saveData
    ? Promise.resolve(null)
    : import("./scene").catch(() => null);
};

// The owner wants the background as early as possible, so the scene is on its
// way as soon as this file runs, before React has reached the canvas.
const scene = typeof window === "undefined" ? null : loadScene();

/**
 * Fixed, full-screen constellation behind the page (ported from uniqtrix).
 * The page's CSS glows remain as the fallback when WebGL is unavailable. It
 * renders at 30 fps and stops under reduced motion, "Pause animations", and
 * hidden tabs.
 */
export function ConstellationBackground() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let dispose: (() => void) | undefined;
    let cancelled = false;
    void scene?.then((loaded) => {
      if (cancelled || !loaded) return;
      dispose = loaded.createConstellation(canvas, () => {
        canvas.dataset.ready = "";
      });
    });
    return () => {
      cancelled = true;
      dispose?.();
      delete canvas.dataset.ready;
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 size-full opacity-0 transition-opacity duration-400 data-ready:opacity-scene"
    />
  );
}
