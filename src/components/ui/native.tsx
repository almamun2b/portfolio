import { cn } from "cn";
import type { ComponentProps, ReactNode } from "react";
import { BOX_SIZE, type ControlSize } from "./_internal/sizes";
import { Input } from "./field";
import { Spinner } from "./spinner";

// The browser's own controls, tinted with the theme. They need no JavaScript,
// use the platform's pickers on phones, and submit like any field. The custom
// versions (Checkbox, RadioGroup, Slider, ColorPicker, FileDropzone,
// LoadingBar, DatePicker) sit beside them for when more is needed. Native
// date, time, month and week fields are <Input type="date" /> and so on.

type Native = Omit<ComponentProps<"input">, "size" | "type"> & {
  size?: ControlSize;
};

const focus =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const disabled = "disabled:cursor-not-allowed disabled:opacity-50";

function Box({
  type,
  size = "md",
  className,
  children,
  ...props
}: Native & { type: "checkbox" | "radio"; children?: ReactNode }) {
  const box = (
    <input
      type={type}
      className={cn(
        "shrink-0 cursor-pointer accent-primary",
        BOX_SIZE[size],
        focus,
        disabled,
        !children && className,
      )}
      {...props}
    />
  );
  if (!children) return box;
  return (
    <label
      className={cn(
        "inline-flex min-h-6 w-fit cursor-pointer items-center gap-2.5 text-sm has-disabled:cursor-not-allowed has-disabled:opacity-60",
        className,
      )}
    >
      {box}
      {children}
    </label>
  );
}

/** The browser's checkbox. Pass children to label it. */
export function NativeCheckbox(props: Native & { children?: ReactNode }) {
  return <Box type="checkbox" {...props} />;
}

/** The browser's radio button; give the group one `name`. */
export function NativeRadio(props: Native & { children?: ReactNode }) {
  return <Box type="radio" {...props} />;
}

export function NativeRange({ className, size: _size, ...props }: Native) {
  return (
    <input
      type="range"
      className={cn(
        "h-6 w-full cursor-pointer accent-primary",
        focus,
        disabled,
        className,
      )}
      {...props}
    />
  );
}

const SWATCH: Record<ControlSize, string> = {
  xs: "h-8 w-11 rounded-xl",
  sm: "h-9 w-12 rounded-xl",
  md: "h-11 w-16 rounded-2xl",
  lg: "h-13 w-18 rounded-2xl",
};

/** The browser's colour well; its value is always `#rrggbb`. */
export function NativeColor({ className, size = "md", ...props }: Native) {
  return (
    <input
      type="color"
      className={cn(
        "cursor-pointer border border-input bg-card p-1 [&::-moz-color-swatch]:rounded-lg [&::-moz-color-swatch]:border-0 [&::-webkit-color-swatch]:rounded-lg [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0",
        SWATCH[size],
        focus,
        disabled,
        className,
      )}
      {...props}
    />
  );
}

const FILE: Record<ControlSize, string> = {
  xs: "text-xs file:h-8 file:px-3",
  sm: "text-sm file:h-9 file:px-4",
  md: "text-[0.95rem] file:h-11 file:px-5",
  lg: "text-base file:h-13 file:px-6",
};

/** While `loading` the field itself dims, with a spinner at its end. */
export function NativeFile({
  className,
  size = "md",
  loading = false,
  ...props
}: Native & { loading?: boolean }) {
  return (
    <span className="relative block w-full">
      <input
        type="file"
        aria-busy={loading ? true : undefined}
        className={cn(
          "transition-opacity",
          loading && "pointer-events-none opacity-50",
          "w-full cursor-pointer rounded-full pr-10 text-muted-foreground file:mr-3 file:cursor-pointer file:rounded-full file:border file:border-solid file:border-border-strong file:bg-muted file:font-semibold file:text-foreground hover:file:border-primary",
          FILE[size],
          focus,
          disabled,
          className,
        )}
        {...props}
      />
      {loading ? (
        <Spinner className="absolute top-1/2 right-3 -mt-2 text-primary-strong" />
      ) : null}
    </span>
  );
}

/** The browser's progress bar. Leave out `value` while the length is unknown. */
export function NativeProgress({
  className,
  ...props
}: ComponentProps<"progress">) {
  return (
    <progress
      max={100}
      className={cn(
        "h-2 w-full appearance-none overflow-hidden rounded-full bg-primary/20 indeterminate:bg-primary/45 motion-safe:indeterminate:animate-pulse",
        "[&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-transparent [&::-webkit-progress-value]:bg-primary [&:indeterminate::-moz-progress-bar]:bg-transparent",
        className,
      )}
      {...props}
    />
  );
}

/** One plain field for a one-time code; OtpInput draws a box per character. */
export function NativeOtp({
  length = 6,
  letters = false,
  className,
  ...props
}: Omit<ComponentProps<typeof Input>, "type" | "maxLength"> & {
  length?: number;
  /** Take letters as well as digits. */
  letters?: boolean;
}) {
  return (
    <Input
      type="text"
      inputMode={letters ? "text" : "numeric"}
      autoCapitalize={letters ? "characters" : "off"}
      spellCheck={false}
      autoComplete="one-time-code"
      maxLength={length}
      pattern={`${letters ? "[A-Za-z0-9]" : "[0-9]"}{${String(length)}}`}
      title={`${String(length)} ${letters ? "letters or digits" : "digits"}`}
      className={cn("font-mono tracking-[0.4em]", className)}
      {...props}
    />
  );
}
