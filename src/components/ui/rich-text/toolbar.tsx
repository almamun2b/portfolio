"use client";

import { Fragment, useRef } from "react";

import { BlockSelect } from "./block-select";
import { ColorChoices } from "./color-control";
import { FontFamilyControl } from "./font-family";
import { FontSizeControl } from "./font-size";
import { InsertMenu } from "./insert-menu";
import { BarTool } from "./split-button";
import { TableGrid } from "./table-grid";
import { ToolbarDivider } from "./toolbar-button";
import { buildTools, type ToolContext, type ToolPanel } from "./toolbar-items";
import { isCompact, splitTools, useBarWidth } from "./use-toolbar-overflow";
import { useToolbarKeys } from "./use-toolbar-keys";

export function Toolbar({
  context,
  label,
  onInk,
  onMark,
}: {
  context: ToolContext;
  label: string;
  /** Remembers the colour last used, so its button puts it on again. */
  onInk: (color: string) => void;
  onMark: (color: string | null) => void;
}) {
  const { editor, flags, commands } = context;
  const ref = useRef<HTMLDivElement>(null);
  const onKeyDown = useToolbarKeys(ref);
  const width = useBarWidth(ref);
  const compact = isCompact(width);
  const { shown, end, hidden } = splitTools(buildTools(context), width);

  const panelOf = (name: ToolPanel) => {
    if (name === "table") return <TableGrid editor={editor} />;
    if (name === "ink")
      return (
        <ColorChoices
          use="ink"
          value={flags.ink}
          onPick={(color) => {
            const chain = editor.chain().focus();
            if (color === null) {
              chain.unsetColor().run();
              return;
            }
            onInk(color);
            chain.setColor(color).run();
          }}
        />
      );
    return (
      <ColorChoices
        use="mark"
        value={flags.mark ?? (flags.highlight ? "" : null)}
        onPick={(color) => {
          const chain = editor.chain().focus();
          if (color === null) {
            chain.unsetHighlight().run();
            return;
          }
          onMark(color || null);
          chain.setMark("highlight", { color: color || null }).run();
        }}
      />
    );
  };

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
          <BarTool
            tool={tool}
            panel={tool.panel ? panelOf(tool.panel.name) : null}
          />
        </Fragment>
      ))}
      <span className="flex-1" />
      {end.length ? <ToolbarDivider /> : null}
      {end.map((tool) => (
        <BarTool key={tool.id} tool={tool} panel={null} />
      ))}
      <InsertMenu
        tools={hidden}
        editor={editor}
        flags={flags}
        showTextStyle={compact}
        panelOf={panelOf}
      />
    </div>
  );
}
