import type { Editor } from "@tiptap/core";
import { Check, Plus } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { FontRows } from "./font-rows";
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
 * The `+` at the end of the bar. It holds the blocks that have no button of their own, and any tool the bar had
 * no room for: a tool is here only while it is not in the bar, so nothing appears twice.
 */
export function InsertMenu({
  tools,
  editor,
  flags,
  showTextStyle,
}: {
  tools: ToolItem[];
  editor: Editor;
  flags: EditorFlags;
  /** Narrow bars have no size field and no font list, so both are here. */
  showTextStyle: boolean;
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
    <DropdownMenu align="end">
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
  );
}
