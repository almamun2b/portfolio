import { getStyleProperty } from "@tiptap/core";
import { Highlight } from "@tiptap/extension-highlight";
import { Color } from "@tiptap/extension-text-style";

import { textOn } from "@/lib/color/contrast";
import { colorOf, isCustomColor } from "@/lib/rich-text/colors";

/** The colour of text: only one this editor writes, never one of a pasted page. */
export const TextColor = Color.extend({
  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          color: {
            default: null,
            parseHTML: (element) =>
              colorOf("ink", getStyleProperty(element, "color")),
            renderHTML: ({ color }) =>
              color ? { style: `color: ${String(color)}` } : {},
          },
        },
      },
    ];
  },
});

/** The style of a highlight; without a colour it is the site's own. */
export const markStyle = (color: string) =>
  `background-color: ${color}${isCustomColor(color) ? `; color: ${textOn(color)}` : ""}`;

export const TextHighlight = Highlight.extend({
  addAttributes() {
    return {
      color: {
        default: null,
        parseHTML: (element) =>
          colorOf("mark", getStyleProperty(element, "background-color")),
        renderHTML: ({ color }) =>
          color ? { style: markStyle(String(color)) } : {},
      },
    };
  },
}).configure({ multicolor: true });
