"use client";

import { useEffect, useState, type RefObject } from "react";
import type { FieldErrors } from "@/lib/action-result";
import { fieldsWith, labelOf } from "./field-target";
import { watchForm } from "./watch-form";

const PAUSE_MS = 150;

/** A field that has to change before the form can be saved. */
export interface Problem {
  name: string;
  label: string;
}

/**
 * What still keeps a form from being saved, kept up to date while it is filled
 * in. Only fields the page can lead to count: for anything else, and when the
 * check itself can't load, the form can be sent and the server decides.
 */
export function useReady(
  ref: RefObject<HTMLFormElement | null>,
  check: (data: FormData) => Promise<FieldErrors | null>,
  active: boolean,
): Problem[] {
  const [problems, setProblems] = useState<Problem[]>([]);
  useEffect(() => {
    const form = ref.current;
    if (!active || !form) return;
    let round = 0;
    const update = async () => {
      const mine = (round += 1);
      const errors = (await check(new FormData(form))) ?? {};
      if (mine !== round) return;
      const next = fieldsWith(form, errors).map((name) => ({
        name,
        label: labelOf(form, name) ?? name,
      }));
      setProblems((now) =>
        JSON.stringify(now) === JSON.stringify(next) ? now : next,
      );
    };
    void update();
    const stop = watchForm(form, PAUSE_MS, () => void update());
    return () => {
      round = -1;
      stop();
    };
  }, [active, check, ref]);
  return problems;
}
