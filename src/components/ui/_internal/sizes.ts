import { cva, type VariantProps } from "class-variance-authority";

/** One scale of heights and text for every form control, the same as the buttons': 32, 36, 44 and 52px. */
export type ControlSize = "xs" | "sm" | "md" | "lg";

/** Border, fill, hover, focus halo, invalid and disabled states of a field. */
export const controlBase = [
  "w-full rounded-2xl border border-input bg-card text-foreground backdrop-blur-md",
  "placeholder:text-muted-foreground/80",
  "transition-[border-color,box-shadow] duration-200",
  "hover:border-primary/70",
  "focus-visible:border-primary focus-visible:shadow-[0_0_0_4px_color-mix(in_srgb,var(--primary)_22%,transparent)] focus-visible:outline-none",
  "aria-invalid:border-error aria-invalid:focus-visible:shadow-[0_0_0_4px_color-mix(in_srgb,var(--error)_22%,transparent)]",
  "disabled:cursor-not-allowed disabled:opacity-50",
  "[&[readonly]]:bg-muted",
].join(" ");

export const controlVariants = cva(controlBase, {
  variants: {
    size: {
      xs: "h-8 rounded-xl px-2.5 text-xs",
      sm: "h-9 rounded-xl px-3 text-sm",
      md: "h-11 px-4 text-[0.95rem]",
      lg: "h-13 px-4 text-base",
    },
  },
  defaultVariants: { size: "md" },
});

/** The same look for a wrapper that holds an input (chips, prefixes). */
export const controlGroup = [
  "flex w-full items-center border border-input bg-card text-foreground backdrop-blur-md",
  "transition-[border-color,box-shadow] duration-200 hover:border-primary/70",
  "has-[input:focus-visible]:border-primary has-[input:focus-visible]:shadow-[0_0_0_4px_color-mix(in_srgb,var(--primary)_22%,transparent)]",
  "data-invalid:border-error data-invalid:has-[input:focus-visible]:shadow-[0_0_0_4px_color-mix(in_srgb,var(--error)_22%,transparent)]",
  "data-disabled:cursor-not-allowed data-disabled:opacity-50",
].join(" ");

/** Minimum heights, for controls that grow (chips, tags). */
export const GROUP_SIZE: Record<ControlSize, string> = {
  xs: "min-h-8 rounded-xl px-2 text-xs",
  sm: "min-h-9 rounded-xl px-2.5 text-sm",
  md: "min-h-11 rounded-2xl px-3 text-[0.95rem]",
  lg: "min-h-13 rounded-2xl px-3.5 text-base",
};

/** Square boxes and dots: checkbox, radio. */
export const BOX_SIZE: Record<ControlSize, string> = {
  xs: "size-3.5",
  sm: "size-4",
  md: "size-5",
  lg: "size-6",
};

export type ControlVariantProps = VariantProps<typeof controlVariants>;

/** Shared props of the custom controls. */
export interface ControlProps {
  id?: string;
  /** Submits the value with the surrounding form through a hidden input. */
  name?: string;
  disabled?: boolean;
  size?: ControlSize;
  className?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
}
