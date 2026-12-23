import { cn } from "cn";
import type { ComponentProps } from "react";
import { Spinner } from "./spinner";
import { buttonVariants, type ButtonVariantProps } from "./button-variants";

export type ButtonProps = ComponentProps<"button"> &
  ButtonVariantProps & {
    /** Shows a spinner and blocks a second press while something runs. */
    loading?: boolean;
  };

export function Button({
  className,
  variant,
  size,
  type = "button",
  loading,
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={loading ? true : disabled}
      aria-busy={loading}
      {...props}
    >
      {loading ? <Spinner /> : null}
      {loading && size?.startsWith("icon") ? null : children}
    </button>
  );
}

/** Icon-only button: the accessible name is required, not optional. */
export function IconButton({
  label,
  variant = "ghost",
  size = "icon",
  ...props
}: Omit<ButtonProps, "aria-label"> & { label: string }) {
  return (
    <Button
      variant={variant}
      size={size}
      aria-label={label}
      title={label}
      {...props}
    />
  );
}
