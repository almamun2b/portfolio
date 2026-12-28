"use client";

import { useEffect, useRef } from "react";
import type { Background } from "@/lib/backgrounds";
import { cn } from "cn";
import { loadScene } from "./scenes";
import { runStage } from "./stage";

interface SceneCanvasProps {
  scene: Background;
  /** One frame and no movement. */
  still?: boolean;
  /** Part of a page and not behind all of it. */
  framed?: boolean;
  className?: string;
}

/**
 * A canvas with one of the backgrounds on it. It fades in with the scene's
 * first frame; without WebGL it stays empty. Give it `key={scene}`: a canvas
 * can't change from one scene to another.
 */
export function SceneCanvas({
  scene,
  still = false,
  framed = false,
  className,
}: SceneCanvasProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let dispose: (() => void) | undefined;
    let cancelled = false;
    void loadScene(scene).then((loaded) => {
      if (cancelled || !loaded) return;
      dispose = runStage(canvas, loaded, {
        still,
        framed,
        onReady: () => {
          canvas.dataset.ready = "";
        },
      });
    });
    return () => {
      cancelled = true;
      dispose?.();
      delete canvas.dataset.ready;
    };
  }, [scene, still, framed]);

  return (
    <canvas
      ref={ref}
      data-scene={scene}
      aria-hidden="true"
      className={cn(
        "pointer-events-none size-full opacity-0 transition-opacity duration-400 data-ready:opacity-scene",
        className,
      )}
    />
  );
}
