"use client";

import { useEffect, useState } from "react";

/** How far below the top of the window a heading counts as reached: just under the header. */
const LINE = 140;

/** The id of the section being read: the last heading that passed the header. */
export function useActiveHeading(ids: string[]): string | undefined {
  const [active, setActive] = useState<string>();
  const key = ids.join(" ");

  useEffect(() => {
    const headings = key
      .split(" ")
      .map((id) => document.getElementById(id))
      .filter((heading) => heading !== null);
    let frame = 0;
    const update = () => {
      frame = 0;
      const passed = headings.filter(
        (heading) => heading.getBoundingClientRect().top <= LINE,
      );
      // The last section can be too short to ever reach the line.
      const { scrollHeight } = document.documentElement;
      const atEnd = window.innerHeight + window.scrollY >= scrollHeight - 2;
      setActive((atEnd ? headings.at(-1) : passed.at(-1))?.id);
    };
    const schedule = () => {
      if (frame === 0) frame = requestAnimationFrame(update);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [key]);

  return active;
}
