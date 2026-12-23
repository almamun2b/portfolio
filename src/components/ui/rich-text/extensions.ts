import { CodeBlockLowlight } from "@tiptap/extension-code-block-lowlight";
import { Highlight } from "@tiptap/extension-highlight";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { Subscript } from "@tiptap/extension-subscript";
import { Superscript } from "@tiptap/extension-superscript";
import { TableKit } from "@tiptap/extension-table";
import { FontFamily, FontSize, TextStyle } from "@tiptap/extension-text-style";
import { TextAlign } from "@tiptap/extension-text-align";
import { Typography } from "@tiptap/extension-typography";
import { CharacterCount, Placeholder } from "@tiptap/extensions";
import StarterKit from "@tiptap/starter-kit";

import { fontOf } from "@/lib/rich-text/fonts";
import { lowlight } from "@/lib/rich-text/highlight";
import { SAFE_HREF } from "@/lib/rich-text/schema";

import { MediaAlign } from "./align";
import { BackspaceToText } from "./backspace";
import type { BlockCommand } from "./commands";
import { DragHandle } from "./drag-handle";
import { MediaResize } from "./media-resize";
import {
  AudioFile,
  Callout,
  Lede,
  MediaImage,
  MediaVideo,
  VideoEmbed,
} from "./nodes";
import { slashCommand } from "./slash-command";

export const editorExtensions = (commands: BlockCommand[]) => [
  StarterKit.configure({
    heading: { levels: [1, 2, 3, 4] },
    codeBlock: false,
    link: {
      openOnClick: false,
      defaultProtocol: "https",
      isAllowedUri: (url) => SAFE_HREF.test(url),
    },
  }),
  // Without a language nothing is guessed, matching the published page.
  CodeBlockLowlight.configure({ lowlight, defaultLanguage: "plaintext" }),
  TextAlign.configure({ types: ["heading", "paragraph", "lede"] }),
  Highlight,
  TextStyle,
  FontSize,
  // Only fonts picked here: one pasted from another page or document is left behind.
  FontFamily.extend({
    addGlobalAttributes() {
      return [
        {
          types: this.options.types,
          attributes: {
            fontFamily: {
              default: null,
              parseHTML: (element) =>
                fontOf(
                  /font-family:\s*([^;]+)/i
                    .exec(element.getAttribute("style") ?? "")?.[1]
                    ?.trim(),
                )?.stack ?? null,
              renderHTML: ({ fontFamily }) =>
                fontFamily
                  ? { style: `font-family: ${String(fontFamily)}` }
                  : {},
            },
          },
        },
      ];
    },
  }),
  Subscript,
  Superscript,
  TaskList,
  TaskItem.configure({ nested: false }),
  // Fixed column widths: the site lays tables out itself.
  TableKit.configure({ table: { resizable: false } }),
  Typography,
  CharacterCount,
  Placeholder.configure({ placeholder: "Write, or type / to add a block" }),
  BackspaceToText,
  Lede,
  Callout,
  MediaImage,
  MediaVideo,
  VideoEmbed,
  AudioFile,
  slashCommand(commands),
  DragHandle,
  MediaResize,
  MediaAlign,
];
