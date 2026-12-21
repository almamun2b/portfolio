"use client";

import { cn } from "cn";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type HTMLAttributes,
  type ReactElement,
  type ReactNode,
} from "react";

interface PopoverCtx {
  open: boolean;
  setOpen: (next: boolean) => void;
  contentId: string;
  triggerRef: React.RefObject<HTMLSpanElement | null>;
  contentRef: React.RefObject<HTMLDivElement | null>;
  place: () => void;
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
  align = "center",
  children,
}: {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  side?: "top" | "bottom" | "left" | "right";
  align?: "start" | "center" | "end";
  children: ReactNode;
}) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = controlledOpen ?? uncontrolledOpen;
  const contentId = useId();
  const triggerRef = useRef<HTMLSpanElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  const setOpen = useCallback(
    (next: boolean) => {
      if (controlledOpen === undefined) setUncontrolledOpen(next);
      onOpenChange?.(next);
    },
    [controlledOpen, onOpenChange],
  );

  const place = useCallback(() => {
    const el = contentRef.current;
    const anchor = triggerRef.current;
    if (!el || !anchor) return;
    const rect = anchor.getBoundingClientRect();
    const width = el.offsetWidth;
    const height = el.offsetHeight;

    let left =
      align === "end"
        ? rect.right - width
        : align === "start"
          ? rect.left
          : rect.left + (rect.width - width) / 2;
    left = Math.max(8, Math.min(left, window.innerWidth - width - 8));

    const below = rect.bottom + 6;
    const above = rect.top - height - 6;
    const top =
      side === "top"
        ? above >= 8
          ? above
          : below
        : below + height <= window.innerHeight - 8
          ? below
          : Math.max(8, above);

    el.style.left = `${String(left)}px`;
    el.style.top = `${String(top)}px`;
  }, [align, side]);

  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    if (open) {
      if (!el.matches(":popover-open")) el.showPopover();
      place();
    } else if (el.matches(":popover-open")) {
      el.hidePopover();
    }
  }, [open, place]);

  return (
    <Ctx.Provider
      value={{ open, setOpen, contentId, triggerRef, contentRef, place }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function PopoverTrigger({
  children,
  haspopup = "dialog",
  className,
}: {
  children: ReactElement;
  haspopup?: "dialog" | "menu";
  /** Added to the wrapper, e.g. `w-full` so a full-width button is not sized by its label. */
  className?: string;
}) {
  const { open, setOpen, contentId, triggerRef } = usePopoverContext();
  return (
    <span
      ref={triggerRef}
      aria-haspopup={haspopup}
      aria-expanded={open}
      aria-controls={contentId}
      className={cn("inline-flex", className)}
      onClick={() => {
        setOpen(!open);
      }}
    >
      {children}
    </span>
  );
}

export function PopoverContent({
  className,
  children,
  onToggle,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  const { contentId, contentRef, setOpen, place } = usePopoverContext();
  return (
    <div
      id={contentId}
      ref={contentRef}
      popover="auto"
      onToggle={(event) => {
        const isOpen = event.newState === "open";
        if (isOpen) place();
        setOpen(isOpen);
        onToggle?.(event);
      }}
      className={cn(
        "fixed z-50 m-0 rounded-2xl border border-border-strong bg-popover text-popover-foreground shadow-card backdrop-blur-xl",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
