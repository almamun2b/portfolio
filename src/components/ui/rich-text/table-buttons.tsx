import type { Editor } from "@tiptap/core";
import {
  BetweenHorizontalEnd,
  BetweenVerticalEnd,
  Columns2,
  Rows2,
  Trash2,
} from "lucide-react";

import { ToolbarButton } from "./toolbar-button";

/** Shown only while the cursor is in a table. */
export function TableButtons({ editor }: { editor: Editor }) {
  const run = () => editor.chain().focus();
  return (
    <>
      <ToolbarButton
        icon={BetweenHorizontalEnd}
        label="Add row below"
        onClick={() => run().addRowAfter().run()}
      />
      <ToolbarButton
        icon={BetweenVerticalEnd}
        label="Add column after"
        onClick={() => run().addColumnAfter().run()}
      />
      <ToolbarButton
        icon={Rows2}
        label="Delete row"
        onClick={() => run().deleteRow().run()}
      />
      <ToolbarButton
        icon={Columns2}
        label="Delete column"
        onClick={() => run().deleteColumn().run()}
      />
      <ToolbarButton
        icon={Trash2}
        label="Delete table"
        onClick={() => run().deleteTable().run()}
      />
    </>
  );
}
