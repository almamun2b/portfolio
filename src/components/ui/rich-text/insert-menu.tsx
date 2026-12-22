import type { Editor } from "@tiptap/core";
import { Check, Plus } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { PresetRows } from "./font-size";
import { ToolbarButton } from "./toolbar-button";
import { WEB_GROUP, type ToolItem } from "./toolbar-items";
import type { EditorFlags } from "./use-editor-flags";

function Heading({ children }: { children: string }) {
  return (
    <DropdownMenuLabel className="pt-2 pb-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
      {children}
    </DropdownMenuLabel>
  );
}

/**
 * The `+` after the text controls, where its menu has room to open straight down. It holds the blocks that have no button of their own, and any tool the bar had
 * no room for: a tool is here only while it is not in the bar, so nothing appears twice.
 */
export function InsertMenu({
  tools,
  editor,
  flags,
  showTextSize,
}: {
  tools: ToolItem[];
  editor: Editor;
  flags: EditorFlags;
  /** Narrow bars have no size field, so the sizes are listed here. */
  showTextSize: boolean;
}) {
  const blocks = tools.filter((t) => t.menuOnly && t.group !== WEB_GROUP);
  const more = tools.filter((t) => !t.menuOnly);
  const web = tools.filter((t) => t.group === WEB_GROUP);
  const rows = (list: ToolItem[]) =>
    list.map((tool) => (
      <DropdownMenuItem
        key={tool.id}
        icon={<tool.icon aria-hidden="true" />}
        disabled={tool.disabled}
        title={tool.disabled ? tool.reason : undefined}
        role="menuitem"
        // After the menu has handed focus back to its button, so the editor gets it.
        onClick={() => requestAnimationFrame(tool.run)}
      >
        {tool.label}
        {tool.active ? (
          <Check aria-hidden="true" className="ml-auto text-primary" />
        ) : null}
      </DropdownMenuItem>
    ));

  return (
    <DropdownMenu>
      <DropdownMenuTrigger>
        <ToolbarButton icon={Plus} label="Insert and more tools" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="max-h-80 w-56 overflow-y-auto">
        {blocks.length ? <Heading>Insert</Heading> : null}
        {rows(blocks)}
        {more.length ? <Heading>More tools</Heading> : null}
        {rows(more)}
        {web.length ? <Heading>From a web address</Heading> : null}
        {rows(web)}
        {showTextSize ? (
          <>
            <Heading>Text size</Heading>
            <PresetRows
              editor={editor}
              value={flags.fontSize}
              plain={flags.block === "paragraph"}
            />
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
