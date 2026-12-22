"use client";

import { useEffect, useEffectEvent, useRef } from "react";

/**
 * Hidden inputs that carry a custom control's value in a normal form post, one
 * per value, so Server Actions read it like any field. Resetting the form
 * calls `onReset`, because React state doesn't reset by itself.
 */
export function FormValue({
  name,
  values,
  disabled,
  onReset,
}: {
  name: string | undefined;
  values: string[];
  disabled?: boolean | undefined;
  onReset?: () => void;
}) {
  const marker = useRef<HTMLSpanElement>(null);
  const reset = useEffectEvent(() => {
    onReset?.();
  });
  useEffect(() => {
    const form = marker.current?.closest("form");
    if (!form) return;
    const listener = () => {
      reset();
    };
    form.addEventListener("reset", listener);
    return () => {
      form.removeEventListener("reset", listener);
    };
  }, []);

  if (!name) return null;
  return (
    <span ref={marker} hidden>
      {values.map((value, index) => (
        <input
          key={`${String(index)}-${value}`}
          type="hidden"
          name={name}
          value={value}
          disabled={disabled}
        />
      ))}
    </span>
  );
}
