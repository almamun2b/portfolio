"use client";

import { cn } from "cn";
import Link from "next/link";
import type { Route } from "next";
import {
  createContext,
  useContext,
  useId,
  type ComponentProps,
  type ReactNode,
  type RefObject,
} from "react";
import { useFormStatus } from "react-dom";
import { moveFocus } from "./_internal/move-focus";
import { floatingClass, useNativePopover } from "./_internal/use-floating";

// Action menu on the native Popover API: it renders in the top layer (so a
// table's overflow can't clip it), light-dismisses on outside click, and
// closes on Esc. We add the menu keyboard pattern (arrows, Home/End, typing a
// letter) and place it under its button.

const MENU_ITEMS =
  '[role="menuitem"]:not([aria-disabled="true"]):not(:disabled)';

const CloseContext = createContext<() => void>(() => undefined);

const itemClass =
  "flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-popover-foreground transition-colors outline-none hover:bg-muted focus-visible:bg-muted aria-disabled:cursor-not-allowed aria-disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground";

export function Dropdown({
  label,
  trigger,
  named = false,
  triggerRef,
  triggerClassName,
  align = "start",
  children,
}: {
  /** Accessible name of the menu, and of the trigger button unless `named`. */
  label: string;
  trigger: ReactNode;
  /** What the button shows is its name already. */
  named?: boolean;
  triggerRef?: RefObject<HTMLButtonElement | null>;
  triggerClassName?: string;
  align?: "start" | "end";
  children: ReactNode;
}) {
  const id = useId();
  const { open, anchorRef, panelRef, hide, onBeforeToggle, onToggle } =
    useNativePopover({ align });

  return (
    <>
      <button
        type="button"
        ref={(node) => {
          anchorRef.current = node;
          if (triggerRef) triggerRef.current = node;
        }}
        popoverTarget={id}
        aria-label={named ? undefined : label}
        aria-haspopup="menu"
        aria-expanded={open}
        className={cn(
          "inline-grid size-9 cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring",
          triggerClassName,
        )}
      >
        {trigger}
      </button>
      <div
        id={id}
        ref={panelRef}
        popover="auto"
        role="menu"
        aria-label={label}
        onKeyDown={(event) => {
          moveFocus(event, MENU_ITEMS, { typeahead: true });
        }}
        onBeforeToggle={onBeforeToggle}
        onToggle={(event) => {
          onToggle(event);
          if (event.newState === "open")
            event.currentTarget
              .querySelector<HTMLElement>(MENU_ITEMS)
              ?.focus({ preventScroll: true });
        }}
        className={cn(floatingClass, "min-w-52 p-1.5")}
      >
        <CloseContext value={hide}>{children}</CloseContext>
      </div>
    </>
  );
}

export function DropdownItem({
  icon,
  disabledReason,
  onSelect,
  className,
  children,
  ...props
}: Omit<ComponentProps<"button">, "onClick"> & {
  icon?: ReactNode;
  /** When set, the item is inert and this explains why. */
  disabledReason?: string;
  onSelect: () => void;
}) {
  const close = useContext(CloseContext);
  const disabled = Boolean(disabledReason);
  return (
    <button
      type="button"
      role="menuitem"
      aria-disabled={disabled || undefined}
      title={disabledReason}
      onClick={() => {
        if (disabled) return;
        close();
        onSelect();
      }}
      className={cn(itemClass, className)}
      {...props}
    >
      {icon}
      {children}
    </button>
  );
}

export function DropdownLink({
  href,
  icon,
  children,
  target,
}: {
  href: string;
  icon?: ReactNode;
  children: ReactNode;
  /** "_blank" for the public site, so the admin stays open. */
  target?: "_blank";
}) {
  const close = useContext(CloseContext);
  return (
    <Link
      href={href as Route}
      role="menuitem"
      onClick={close}
      target={target}
      className={itemClass}
    >
      {icon}
      {children}
      {target ? <span className="sr-only"> (opens in a new tab)</span> : null}
    </Link>
  );
}

export function DropdownSeparator() {
  return <div role="separator" className="my-1.5 h-px bg-border" />;
}

/** Wraps a form (e.g. sign-out) so its submit button is a menu item. */
export function DropdownForm({ children, ...props }: ComponentProps<"form">) {
  return (
    <form {...props} role="none">
      {children}
    </form>
  );
}

export function DropdownSubmit({
  icon,
  children,
  className,
}: {
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      role="menuitem"
      disabled={pending}
      aria-busy={pending}
      className={cn(itemClass, "disabled:cursor-progress", className)}
    >
      {icon}
      {children}
    </button>
  );
}
