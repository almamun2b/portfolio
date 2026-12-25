"use client";

import { ChevronDown } from "lucide-react";
import { cn } from "cn";
import { useRef, type ReactNode } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

import { OptionRows } from "./option-rows";
import { ToolbarButton } from "./toolbar-button";
import type { ToolItem } from "./toolbar-items";

const ARROW =
  "grid h-8 w-[18px] shrink-0 cursor-pointer place-items-center rounded-lg text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring aria-expanded:bg-muted aria-expanded:text-foreground";

/** One tool of the bar: a button, and behind its ▾ the other ways to use it. */
export function BarTool({
  tool,
  panel,
}: {
  tool: ToolItem;
  /** What ▾ opens for a tool with a panel of its own. */
  panel: ReactNode;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const button = (
    <ToolbarButton
      icon={tool.icon}
      label={tool.barLabel ?? tool.label}
      disabled={tool.disabled}
      {...(tool.active === undefined ? {} : { active: tool.active })}
      {...(tool.color ? { color: tool.color } : {})}
      {...(tool.shortcut ? { shortcut: tool.shortcut } : {})}
      {...(tool.disabled && tool.reason
        ? { title: `${tool.label}: ${tool.reason}` }
        : {})}
      onClick={tool.run}
    />
  );
  const arrow = (label: string) => (
    <button type="button" aria-label={label} title={label} className={ARROW}>
      <ChevronDown aria-hidden="true" className="size-3" />
    </button>
  );

  if (tool.options && tool.listOnly)
    return (
      <DropdownMenu>
        <DropdownMenuTrigger>
          <ToolbarButton
            icon={tool.icon}
            label={tool.label}
            className={cn(
              "w-10 gap-0.5",
              tool.active && "bg-primary/15 text-primary-strong",
            )}
          >
            <ChevronDown aria-hidden="true" className="size-3 shrink-0" />
          </ToolbarButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent aria-label={tool.options.label} className="w-60">
          <OptionRows options={tool.options.list} />
        </DropdownMenuContent>
      </DropdownMenu>
    );
  if (tool.options)
    return (
      <span ref={ref} className="inline-flex">
        {button}
        <DropdownMenu anchorRef={ref}>
          <DropdownMenuTrigger>{arrow(tool.options.label)}</DropdownMenuTrigger>
          <DropdownMenuContent
            aria-label={tool.options.label}
            className="w-max min-w-44"
          >
            <OptionRows options={tool.options.list} />
          </DropdownMenuContent>
        </DropdownMenu>
      </span>
    );
  if (tool.panel)
    return (
      <span ref={ref} className="inline-flex">
        {button}
        <Popover anchorRef={ref}>
          <PopoverTrigger>{arrow(tool.panel.label)}</PopoverTrigger>
          <PopoverContent aria-label={tool.panel.label} className="p-3">
            {panel}
          </PopoverContent>
        </Popover>
      </span>
    );
  return button;
}
