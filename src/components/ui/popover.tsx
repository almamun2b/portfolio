"use client";

import { cn } from "cn";
import {
  cloneElement,
  createContext,
  useContext,
  useId,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from "react";
import type { Align, Side } from "./_internal/floating";
import { floatingClass, useNativePopover } from "./_internal/use-floating";

// A panel next to a button, on the native Popover API: top layer, outside
// press and Esc come from the browser. The trigger is the real button
// (`popoverTarget`), so pressing it again closes the panel, and assistive tech
// reads the expanded state on the button itself.

interface PopoverCtx {
  open: boolean;
  setOpen: (next: boolean) => void;
  contentId: string;
  anchorRef: RefObject<HTMLElement | null>;
  panelRef: RefObject<HTMLDivElement | null>;
  onBeforeToggle: (event: React.ToggleEvent<HTMLElement>) => void;
  onToggle: (event: React.ToggleEvent<HTMLElement>) => void;
}

const Ctx = createContext<PopoverCtx | null>(null);

export function usePopoverContext() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("Popover parts must be used inside <Popover>");
  return ctx;
}

export function Popover({
  open: controlledOpen,
  onOpenChange,
  side = "bottom",
  align = "start",
  matchWidth = false,
  anchorRef: placeAt,
  children,
}: {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  side?: Side;
  align?: Align;
  /** At least as wide as the trigger. */
  matchWidth?: boolean;
  /** Place the panel at this element instead of at the trigger. */
  anchorRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
}) {
  const contentId = useId();
  const { open, anchorRef, panelRef, show, hide, onBeforeToggle, onToggle } =
    useNativePopover({
      open: controlledOpen,
      onOpenChange,
      side,
      align,
      matchWidth,
      placeAt,
    });
  const setOpen = (next: boolean) => {
    if (next) show();
    else hide();
  };
  return (
    <Ctx
      value={{
        open,
        setOpen,
        contentId,
        anchorRef,
        panelRef,
        onBeforeToggle,
        onToggle,
      }}
    >
      {children}
    </Ctx>
  );
}

export function PopoverTrigger({
  children,
  haspopup = "dialog",
  className,
}: {
  /** One <button>, or a component that passes its props to one. */
  children: ReactElement<ButtonHTMLAttributes<HTMLButtonElement>>;
  haspopup?: "dialog" | "menu" | "listbox";
  /** Added to the wrapper, e.g. `w-full` so a full-width button is not sized by its label. */
  className?: string;
}) {
  const { open, contentId, anchorRef } = usePopoverContext();
  return (
    <span
      ref={(node) => {
        anchorRef.current = node;
      }}
      className={cn("inline-flex", className)}
    >
      {cloneElement(children, {
        popoverTarget: contentId,
        "aria-haspopup": haspopup,
        "aria-expanded": open,
        "aria-controls": contentId,
      })}
    </span>
  );
}

/**
 * The panel. Its children mount only while it is open. Focus moves to the
 * `initialFocus` element, else to the panel, and returns to the
 * trigger when it closes from inside.
 */
export function PopoverContent({
  className,
  children,
  role = "dialog",
  initialFocus = "[data-autofocus]",
  onToggle,
  ...props
}: HTMLAttributes<HTMLDivElement> & {
  /** Selector of the element that gets focus when the panel opens. */
  initialFocus?: string;
}) {
  const {
    open,
    contentId,
    anchorRef,
    panelRef,
    onBeforeToggle,
    onToggle: track,
  } = usePopoverContext();
  return (
    <div
      role={role}
      tabIndex={-1}
      {...props}
      id={contentId}
      ref={panelRef}
      popover="auto"
      onBeforeToggle={onBeforeToggle}
      onToggle={(event) => {
        track(event);
        onToggle?.(event);
        if (event.target !== event.currentTarget) return;
        const panel = event.currentTarget;
        const inside = panel.contains(document.activeElement);
        if (event.newState === "open") {
          if (!inside)
            (panel.querySelector<HTMLElement>(initialFocus) ?? panel).focus({
              preventScroll: true,
            });
        } else if (inside || document.activeElement === document.body) {
          anchorRef.current
            ?.querySelector<HTMLElement>("[popovertarget]")
            ?.focus({ preventScroll: true });
        }
      }}
      className={cn(floatingClass, "outline-none", className)}
    >
      {open ? children : null}
    </div>
  );
}
