"use client";

import { cn } from "cn";
import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  ReactElement,
  ReactNode,
  RefObject,
} from "react";
import type { Align, Side } from "./_internal/floating";
import { moveFocus } from "./_internal/move-focus";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
  usePopoverContext,
} from "./popover";

const MENU_ITEMS = '[role="menuitem"]:not(:disabled)';

export function DropdownMenu(props: {
  children: ReactNode;
  side?: Side;
  align?: Align;
  anchorRef?: RefObject<HTMLElement | null>;
}) {
  return <Popover {...props} />;
}

export function DropdownMenuTrigger({
  children,
  className,
}: {
  children: ReactElement<ButtonHTMLAttributes<HTMLButtonElement>>;
  className?: string;
}) {
  return (
    <PopoverTrigger haspopup="menu" className={className}>
      {children}
    </PopoverTrigger>
  );
}

export function DropdownMenuContent({
  className,
  children,
  onKeyDown,
  onToggle,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <PopoverContent
      role="menu"
      onKeyDown={(event) => {
        moveFocus(event, MENU_ITEMS, { typeahead: true });
        onKeyDown?.(event);
      }}
      onToggle={(event) => {
        if (event.newState === "open")
          event.currentTarget.querySelector<HTMLElement>(MENU_ITEMS)?.focus();
        onToggle?.(event);
      }}
      className={cn("p-1.5", className)}
      {...props}
    >
      {children}
    </PopoverContent>
  );
}

export function DropdownMenuLabel({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-2.5 py-1.5", className)} {...props} />;
}

export function DropdownMenuItem({
  icon,
  className,
  children,
  onClick,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { icon?: ReactNode }) {
  const { setOpen } = usePopoverContext();
  return (
    <button
      type="button"
      role="menuitem"
      onClick={(event) => {
        setOpen(false);
        onClick?.(event);
      }}
      className={cn(
        "flex w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-sm text-popover-foreground transition-colors outline-none hover:bg-muted focus-visible:bg-muted disabled:cursor-not-allowed disabled:opacity-40 [&_svg]:size-4 [&_svg]:shrink-0",
        className,
      )}
      {...props}
    >
      {icon}
      {children}
    </button>
  );
}
