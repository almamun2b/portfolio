import type { Editor } from "@tiptap/core";
import { cn } from "cn";

import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { SITE_FONTS } from "@/lib/rich-text/fonts";

import { applyFont } from "./font-family";
import { commonFonts } from "./use-fonts";

/** "Default" and the fonts as menu rows; used by the `+` menu on narrow bars. */
export function FontRows({
  editor,
  value,
}: {
  editor: Editor;
  value: string | null;
}) {
  return [{ name: "Default", stack: "" }, ...SITE_FONTS, ...commonFonts()].map(
    ({ name, stack }) => (
      <DropdownMenuItem
        key={name}
        role="menuitem"
        aria-current={value === stack || undefined}
        className={cn(value === stack && "font-semibold text-primary")}
        onClick={() =>
          requestAnimationFrame(() => {
            applyFont(editor, stack);
          })
        }
      >
        <span style={stack ? { fontFamily: stack } : undefined}>{name}</span>
      </DropdownMenuItem>
    ),
  );
}
