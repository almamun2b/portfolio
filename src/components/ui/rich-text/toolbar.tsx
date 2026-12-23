"use client";

import type { Editor } from "@tiptap/core";
import { Fragment, useRef } from "react";

import { BlockSelect } from "./block-select";
import type { BlockCommand } from "./commands";
import { FontFamilyControl } from "./font-family";
import { FontSizeControl } from "./font-size";
import { InsertMenu } from "./insert-menu";
import { LinkControl } from "./link-control";
import { ToolbarButton, ToolbarDivider } from "./toolbar-button";
import { buildTools } from "./toolbar-items";
import type { EditorFlags } from "./use-editor-flags";
import { isCompact, splitTools, useBarWidth } from "./use-toolbar-overflow";
import { useToolbarKeys } from "./use-toolbar-keys";

export function Toolbar({
  editor,
  flags,
  commands,
  label,
}: {
  editor: Editor;
  flags: EditorFlags;
  commands: BlockCommand[];
  label: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const onKeyDown = useToolbarKeys(ref);
  const width = useBarWidth(ref);
  const compact = isCompact(width);
  const { shown, hidden } = splitTools(
    buildTools(editor, flags, commands),
    width,
  );

  return (
    <div
      ref={ref}
      role="toolbar"
      aria-label={`${label}: formatting`}
      onKeyDown={onKeyDown}
      className="sticky top-0 z-10 flex w-0 min-w-full flex-nowrap items-center gap-0.5 overflow-hidden rounded-t-[15px] border-b border-border bg-muted/60 p-1.5"
    >
      <BlockSelect
        editor={editor}
        value={flags.block}
        commands={commands}
        compact={compact}
      />
      {compact ? null : (
        <>
          <FontFamilyControl editor={editor} flags={flags} />
          <FontSizeControl editor={editor} flags={flags} />
        </>
      )}
      {shown.map((tool, i) => (
        <Fragment key={tool.id}>
          {i === 0 || shown[i - 1]?.group !== tool.group ? (
            <ToolbarDivider />
          ) : null}
          {tool.custom === "link" ? (
            <LinkControl editor={editor} active={flags.link} />
          ) : (
            <ToolbarButton
              icon={tool.icon}
              label={tool.label}
              active={tool.active}
              disabled={tool.disabled}
              title={
                tool.disabled && tool.reason
                  ? `${tool.label}: ${tool.reason}`
                  : tool.label
              }
              onClick={tool.run}
            />
          )}
        </Fragment>
      ))}
      <InsertMenu
        tools={hidden}
        editor={editor}
        flags={flags}
        showTextStyle={compact}
      />
    </div>
  );
}
