"use client";

import { cn } from "cn";
import { Minus, Plus, X } from "lucide-react";
import {
  useId,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { controlGroup, GROUP_SIZE, type ControlSize } from "./_internal/sizes";
import { Textarea } from "./field";

const bare =
  // The browser adds its own cross to type="search"; `clearable` is ours.
  "h-full min-w-0 flex-1 bg-transparent py-1 outline-none placeholder:text-muted-foreground/80 disabled:cursor-not-allowed [&::-webkit-search-cancel-button]:hidden";

const inlineButton =
  "grid shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-40";

/** Sets a field's text as if it was typed, so React and native listeners both see it. */
function type(input: HTMLInputElement, change: () => void) {
  change();
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

/**
 * Text field with something before or after the text ("https://", a unit, an
 * icon), an optional clear button and a character count (needs `maxLength`).
 */
export function InputGroup({
  before,
  after,
  clearable = false,
  counter = false,
  size = "md",
  className,
  onInput,
  ...props
}: Omit<ComponentProps<"input">, "size"> & {
  before?: ReactNode;
  after?: ReactNode;
  clearable?: boolean;
  counter?: boolean;
  size?: ControlSize;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [inner, setInner] = useState(() => String(props.defaultValue ?? ""));
  const text = props.value === undefined ? inner : String(props.value);
  const editable = !props.disabled && !props.readOnly;
  return (
    <div
      data-invalid={props["aria-invalid"] ? "" : undefined}
      data-disabled={props.disabled ? "" : undefined}
      className={cn(controlGroup, GROUP_SIZE[size], "gap-2", className)}
    >
      {before ? (
        <span className="shrink-0 text-muted-foreground [&_svg]:size-4">
          {before}
        </span>
      ) : null}
      <input
        ref={ref}
        className={bare}
        onInput={(event) => {
          setInner(event.currentTarget.value);
          onInput?.(event);
        }}
        {...props}
      />
      {counter && props.maxLength ? (
        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
          {text.length}/{props.maxLength}
        </span>
      ) : null}
      {clearable && text && editable ? (
        <button
          type="button"
          aria-label="Clear"
          className={cn(inlineButton, "size-6")}
          onClick={() => {
            const input = ref.current;
            if (!input) return;
            type(input, () => {
              input.setRangeText("", 0, input.value.length);
            });
            input.focus();
          }}
        >
          <X aria-hidden="true" className="size-3.5" />
        </button>
      ) : null}
      {after ? (
        <span className="shrink-0 text-muted-foreground [&_svg]:size-4">
          {after}
        </span>
      ) : null}
    </div>
  );
}

/** Number field with − and + buttons that respect `min`, `max` and `step`. */
export function NumberInput({
  size = "md",
  className,
  label,
  ...props
}: Omit<ComponentProps<"input">, "size" | "type"> & {
  size?: ControlSize;
  /** Names the − and + buttons, e.g. "Quantity". */
  label: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const locked = props.disabled === true || props.readOnly === true;
  const step = (direction: 1 | -1) => {
    const input = ref.current;
    if (!input) return;
    type(input, () => {
      if (direction === 1) input.stepUp();
      else input.stepDown();
    });
  };
  return (
    <div
      data-invalid={props["aria-invalid"] ? "" : undefined}
      data-disabled={props.disabled ? "" : undefined}
      className={cn(controlGroup, GROUP_SIZE[size], "w-40 gap-1", className)}
    >
      <button
        type="button"
        aria-label={`Decrease ${label}`}
        disabled={locked}
        onClick={() => {
          step(-1);
        }}
        className={cn(inlineButton, "size-6")}
      >
        <Minus aria-hidden="true" className="size-3.5" />
      </button>
      <input
        ref={ref}
        type="number"
        inputMode="decimal"
        aria-label={props.id ? undefined : label}
        className={cn(
          bare,
          "[appearance:textfield] text-center tabular-nums [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
        )}
        {...props}
      />
      <button
        type="button"
        aria-label={`Increase ${label}`}
        disabled={locked}
        onClick={() => {
          step(1);
        }}
        className={cn(inlineButton, "size-6")}
      >
        <Plus aria-hidden="true" className="size-3.5" />
      </button>
    </div>
  );
}

/** Textarea with a live character count under it. Needs `maxLength`. */
export function CountedTextarea({
  onInput,
  maxLength,
  ...props
}: ComponentProps<typeof Textarea> & { maxLength: number }) {
  const countId = useId();
  const [inner, setInner] = useState(() => String(props.defaultValue ?? ""));
  const length = String(props.value ?? inner).length;
  return (
    <div className="flex flex-col gap-1.5">
      <Textarea
        maxLength={maxLength}
        onInput={(event) => {
          setInner(event.currentTarget.value);
          onInput?.(event);
        }}
        {...props}
        aria-describedby={cn(props["aria-describedby"], countId)}
      />
      <span
        id={countId}
        className={cn(
          "self-end text-xs text-muted-foreground tabular-nums",
          length >= maxLength * 0.9 && "font-medium text-warning",
        )}
      >
        {length} of {maxLength} characters
      </span>
    </div>
  );
}
