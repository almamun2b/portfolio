"use client";

import { cn } from "cn";
import { Fragment, useLayoutEffect, useRef, useState } from "react";
import { cleanCode, pasteCode } from "@/lib/one-time-code";
import { FormValue } from "./_internal/form-value";
import type { ControlProps, ControlSize } from "./_internal/sizes";
import { useControllableState } from "./_internal/use-controllable-state";

const BOX: Record<ControlSize, string> = {
  xs: "h-8 max-w-8 rounded-xl text-sm",
  sm: "h-9 max-w-9 rounded-xl text-base",
  md: "h-11 max-w-11 rounded-2xl text-lg",
  lg: "h-13 max-w-13 rounded-2xl text-xl",
};

/**
 * A one-time code, one box per character: `length` 4 draws four boxes, 6 draws
 * six. Behind the boxes is a single real text field, so pasting a code fills
 * every box, phones offer the code from the message, and a screen reader meets
 * one labelled field instead of six. A press on a box, or the arrows, chooses
 * the character that typing replaces.
 */
export function OtpInput({
  length = 6,
  letters = false,
  groupSize,
  label,
  value: controlled,
  defaultValue = "",
  onValueChange,
  onComplete,
  id,
  name,
  disabled,
  size = "md",
  className,
  ...aria
}: ControlProps & {
  /** How many characters, and boxes. */
  length?: number;
  /** Take letters as well as digits. */
  letters?: boolean;
  /** A dash after every so many boxes, as codes are often written. */
  groupSize?: number;
  /** Accessible name, unless a <label htmlFor> names the control. */
  label: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Called with the code as soon as every box is filled. */
  onComplete?: (value: string) => void;
}) {
  const rules = { length, letters };
  const [value, setValue] = useControllableState({
    value: controlled,
    defaultValue: cleanCode(defaultValue, rules),
    onChange: onValueChange,
  });
  const inputRef = useRef<HTMLInputElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  /** The box to go to once a new value is on the page. */
  const next = useRef<number | null>(null);
  /** The characters that typing replaces; null while the field isn't focused. */
  const [range, setRange] = useState<[number, number] | null>(null);

  /** Goes to a box: its character is selected, so typing replaces it. */
  const goTo = (box: number, filled = value.length) => {
    const from = Math.max(0, Math.min(box, filled, length - 1));
    const to = Math.min(from + 1, filled);
    inputRef.current?.setSelectionRange(from, to);
    setRange([from, to]);
  };

  useLayoutEffect(() => {
    if (next.current === null) return;
    const box = next.current;
    next.current = null;
    if (document.activeElement === inputRef.current) goTo(box);
  });

  const change = (code: string, box: number) => {
    next.current = box;
    if (code === value) {
      goTo(box);
      return;
    }
    setValue(code);
    if (code.length === length) onComplete?.(code);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.shiftKey || event.ctrlKey || event.metaKey || event.altKey)
      return;
    const from = event.currentTarget.selectionStart ?? 0;
    const to = event.currentTarget.selectionEnd ?? from;
    const target = {
      ArrowLeft: from - 1,
      ArrowRight: from + 1,
      Home: 0,
      End: length,
    }[event.key];
    if (target !== undefined) {
      event.preventDefault();
      goTo(target);
    } else if (event.key === "Backspace" && to - from === 1) {
      // Then on to the box before, as if the caret stood behind the character.
      event.preventDefault();
      change(value.slice(0, from) + value.slice(to), from - 1);
    }
  };

  return (
    <div className={cn("relative w-full", className)}>
      <div
        ref={rowRef}
        aria-hidden="true"
        className="flex items-center gap-2 sm:gap-2.5"
      >
        {Array.from({ length }, (_, index) => {
          const active =
            range !== null &&
            index >= range[0] &&
            index < Math.max(range[1], range[0] + 1);
          return (
            <Fragment key={index}>
              {groupSize && index > 0 && index % groupSize === 0 ? (
                <span className="h-0.5 w-2 shrink-0 rounded-full bg-border-strong sm:w-3" />
              ) : null}
              <span
                data-box={index}
                data-active={active}
                className={cn(
                  "grid min-w-0 flex-1 place-items-center border border-input bg-card font-semibold text-foreground tabular-nums backdrop-blur-md",
                  "transition-[border-color,box-shadow] duration-200",
                  aria["aria-invalid"] && "border-error",
                  active &&
                    (aria["aria-invalid"]
                      ? "shadow-focus-error"
                      : "border-primary shadow-focus"),
                  disabled && "opacity-50",
                  BOX[size],
                )}
              >
                {value[index] ??
                  (active ? (
                    <span className="h-[1.1em] w-px bg-foreground motion-safe:animate-pulse" />
                  ) : null)}
              </span>
            </Fragment>
          );
        })}
      </div>
      <input
        ref={inputRef}
        id={id}
        type="text"
        inputMode={letters ? "text" : "numeric"}
        autoComplete="one-time-code"
        autoCapitalize={letters ? "characters" : "off"}
        spellCheck={false}
        aria-label={id ? undefined : label}
        {...aria}
        disabled={disabled}
        value={value}
        onChange={(event) => {
          const { value: typed, selectionStart } = event.target;
          const before = typed.slice(0, selectionStart ?? typed.length);
          change(cleanCode(typed, rules), cleanCode(before, rules).length);
        }}
        onPaste={(event) => {
          event.preventDefault();
          const at = event.currentTarget.selectionStart ?? 0;
          const text = event.clipboardData.getData("text");
          const code = pasteCode(value, text, at, rules);
          change(code, Math.min(at + cleanCode(text, rules).length, length));
        }}
        onKeyDown={onKeyDown}
        onClick={(event) => {
          const boxes = [
            ...(rowRef.current?.querySelectorAll("[data-box]") ?? []),
          ];
          const box = boxes.findIndex(
            (node) => event.clientX <= node.getBoundingClientRect().right,
          );
          goTo(box < 0 ? length : box);
        }}
        onFocus={() => {
          goTo(value.length);
        }}
        // Shift with the arrows and Ctrl+A select several boxes.
        onSelect={(event) => {
          const { selectionStart, selectionEnd } = event.currentTarget;
          if (document.activeElement === event.currentTarget)
            setRange([selectionStart ?? 0, selectionEnd ?? 0]);
        }}
        onBlur={() => {
          setRange(null);
        }}
        className="absolute inset-0 size-full cursor-text bg-transparent text-transparent caret-transparent outline-none selection:bg-transparent selection:text-transparent disabled:cursor-not-allowed"
      />
      <FormValue
        name={name}
        values={[value]}
        disabled={disabled}
        onReset={() => {
          setValue(cleanCode(defaultValue, rules));
        }}
      />
    </div>
  );
}
