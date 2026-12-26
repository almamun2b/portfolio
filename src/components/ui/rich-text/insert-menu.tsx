import type { Editor } from "@tiptap/core";
import { cn } from "cn";
import { Check, ChevronDown, Plus } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent } from "@/components/ui/popover";

import { FontRows } from "./font-rows";
import { PresetRows } from "./font-size";
import { OptionRows } from "./option-rows";
import { keysLabel } from "./shortcut";
import { ToolbarButton } from "./toolbar-button";
import { SECTIONS, type ToolItem, type ToolPanel } from "./toolbar-items";
import type { EditorFlags } from "./use-editor-flags";

function Heading({ children }: { children: string }) {
  return (
    <DropdownMenuLabel className="pt-2 pb-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
      {children}
    </DropdownMenuLabel>
  );
}

/** One tool as a menu row. A tool with choices unfolds them right under it. */
function ToolRow({
  tool,
  onPanel,
}: {
  tool: ToolItem;
  onPanel: (name: ToolPanel) => void;
}) {
  const [unfolded, setUnfolded] = useState(false);
  const { options, panel } = tool;
  const run = () => {
    // After the menu has handed focus back to its button, so the editor gets it.
    requestAnimationFrame(() => {
      if (panel) onPanel(panel.name);
      else tool.run();
    });
  };
  const content = (
    <>
      <tool.icon aria-hidden="true" />
      <span className="min-w-0 flex-1">{tool.label}</span>
      {tool.shortcut && !options ? (
        <kbd
          aria-hidden="true"
          className="font-sans text-xs text-muted-foreground"
        >
          {keysLabel(tool.shortcut)}
        </kbd>
      ) : null}
      {tool.active && !options ? (
        <Check aria-hidden="true" className="text-primary" />
      ) : null}
      {options ? (
        <ChevronDown
          aria-hidden="true"
          className={cn("transition-transform", unfolded && "rotate-180")}
        />
      ) : null}
    </>
  );
  if (!options)
    return (
      <DropdownMenuItem
        disabled={tool.disabled}
        title={tool.disabled ? tool.reason : undefined}
        onClick={run}
      >
        {content}
      </DropdownMenuItem>
    );
  return (
    <>
      <button
        type="button"
        role="menuitem"
        // Its button may be of no use here while one of its choices is.
        disabled={options.list.every((option) => option.disabled)}
        aria-expanded={unfolded}
        onClick={() => {
          setUnfolded(!unfolded);
        }}
        className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-sm text-popover-foreground transition-colors outline-none hover:bg-muted focus-visible:bg-muted disabled:cursor-not-allowed disabled:opacity-40 [&_svg]:size-4 [&_svg]:shrink-0"
      >
        {content}
      </button>
      {unfolded ? <OptionRows options={options.list} inset /> : null}
    </>
  );
}

/**
 * The `+` at the end of the bar. It holds the tools that have no button of their own, and any tool the bar had
 * no room for: a tool is here only while it is not in the bar, so nothing appears twice.
 */
export function InsertMenu({
  tools,
  editor,
  flags,
  showTextStyle,
  panelOf,
}: {
  tools: ToolItem[];
  editor: Editor;
  flags: EditorFlags;
  /** Narrow bars have no size field and no font list, so both are here. */
  showTextStyle: boolean;
  panelOf: (name: ToolPanel) => ReactNode;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [panel, setPanel] = useState<ToolPanel | null>(null);
  const opened = tools.find((tool) => tool.panel?.name === panel)?.panel;

  return (
    <span ref={ref} className="inline-flex">
      <DropdownMenu align="end">
        <DropdownMenuTrigger>
          <ToolbarButton icon={Plus} label="Insert and more tools" />
        </DropdownMenuTrigger>
        <DropdownMenuContent className="max-h-[min(24rem,48dvh)] w-64 overflow-y-auto">
          {SECTIONS.map((section) => {
            const list = tools.filter((tool) => tool.section === section);
            if (!list.length) return null;
            return (
              <div key={section} role="group" aria-label={section}>
                <Heading>{section}</Heading>
                {list.map((tool) => (
                  <ToolRow key={tool.id} tool={tool} onPanel={setPanel} />
                ))}
              </div>
            );
          })}
          {showTextStyle ? (
            <>
              <Heading>Text size</Heading>
              <PresetRows
                editor={editor}
                value={flags.fontSize}
                plain={flags.block === "paragraph"}
              />
              <Heading>Font</Heading>
              <FontRows editor={editor} value={flags.fontFamily} />
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
      {/* The colours and the table size of a tool that is in this menu, in the same place. */}
      <Popover
        open={opened !== undefined}
        onOpenChange={(open) => {
          if (!open) setPanel(null);
        }}
        align="end"
        anchorRef={ref}
      >
        <PopoverContent aria-label={opened?.label ?? "Choices"} className="p-3">
          {panel ? panelOf(panel) : null}
        </PopoverContent>
      </Popover>
    </span>
  );
}
