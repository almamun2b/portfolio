"use client";

import type { Editor } from "@tiptap/core";
import { cn } from "cn";
import {
  Check,
  ChevronDown,
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  Pilcrow,
  TextQuote,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { BlockCommand } from "./commands";

/** value -> label, the command that makes it, its icon and the HTML it becomes. */
const BLOCKS = [
  {
    value: "paragraph",
    label: "Text",
    command: "Text",
    icon: Pilcrow,
    tag: "<p>",
  },
  {
    value: "lede",
    label: "Intro",
    command: "Intro",
    icon: TextQuote,
    tag: "<p.lede>",
  },
  {
    value: "h1",
    label: "Title",
    command: "Title",
    icon: Heading1,
    tag: "<h1>",
  },
  {
    value: "h2",
    label: "Heading",
    command: "Heading",
    icon: Heading2,
    tag: "<h2>",
  },
  {
    value: "h3",
    label: "Subheading",
    command: "Subheading",
    icon: Heading3,
    tag: "<h3>",
  },
  {
    value: "h4",
    label: "Small heading",
    command: "Small heading",
    icon: Heading4,
    tag: "<h4>",
  },
] as const;

/** What kind of text block the cursor is in, and a way to change it. */
export function BlockSelect({
  editor,
  value,
  commands,
  compact = false,
}: {
  editor: Editor;
  value: string;
  commands: BlockCommand[];
  compact?: boolean;
}) {
  const current = BLOCKS.find((b) => b.value === value) ?? BLOCKS[0];
  const CurrentIcon = current.icon;

  return (
    <div className={compact ? "w-28 shrink-0" : "w-36 shrink-0"}>
      <DropdownMenu align="start">
        <DropdownMenuTrigger className="w-full">
          <button
            type="button"
            aria-label={`${current.label}, block type`}
            className="flex h-8 w-full items-center gap-2 rounded-lg border border-input bg-card px-2.5 text-left text-xs font-medium text-foreground transition-colors hover:border-primary/70 focus-visible:outline-2 focus-visible:outline-ring"
          >
            <CurrentIcon
              aria-hidden="true"
              className="size-3.5 shrink-0 text-muted-foreground"
            />
            <span className="min-w-0 flex-1 truncate">{current.label}</span>
            <ChevronDown
              aria-hidden="true"
              className="size-3.5 shrink-0 text-muted-foreground"
            />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-56">
          {BLOCKS.map(
            ({ value: val, label, command: title, icon: Icon, tag }) => (
              <DropdownMenuItem
                key={val}
                icon={<Icon aria-hidden="true" />}
                className={cn(
                  val === value && "bg-muted font-semibold text-primary-strong",
                )}
                onClick={() => {
                  const command = commands.find((c) => c.title === title);
                  if (command)
                    requestAnimationFrame(() => {
                      command.run(editor);
                    });
                }}
              >
                <span className="flex-1">{label}</span>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {tag}
                </span>
                {val === value ? (
                  <Check aria-hidden="true" className="size-3.5 text-primary" />
                ) : null}
              </DropdownMenuItem>
            ),
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
