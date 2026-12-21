"use client";

import { cn } from "cn";
import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  ReactElement,
  ReactNode,
} from "react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
  usePopoverContext,
} from "./popover";

export function DropdownMenu(props: {
  children: ReactNode;
  side?: "top" | "bottom" | "left" | "right";
  align?: "start" | "center" | "end";
}) {
  return <Popover {...props} />;
}

export function DropdownMenuTrigger({
  children,
  className,
}: {
  children: ReactElement;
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
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const items = [
      ...event.currentTarget.querySelectorAll<HTMLElement>(
        '[role="menuitem"]:not(:disabled)',
      ),
    ];
    const index = items.indexOf(document.activeElement as HTMLElement);
    const move = (to: number) => {
      event.preventDefault();
      items.at(to % items.length)?.focus();
    };
    if (event.key === "ArrowDown") move(index + 1);
    else if (event.key === "ArrowUp") move(index <= 0 ? -1 : index - 1);
    else if (event.key === "Home") move(0);
    else if (event.key === "End") move(-1);
    onKeyDown?.(event);
  }

  return (
    <PopoverContent
      role="menu"
      onKeyDown={handleKeyDown}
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
