import { Extension } from "@tiptap/core";
import { ReactRenderer } from "@tiptap/react";
import Suggestion, { type SuggestionProps } from "@tiptap/suggestion";

import type { BlockCommand } from "./commands";
import { SlashList, type SlashListHandle } from "./slash-list";

type Props = SuggestionProps<BlockCommand, BlockCommand>;

function renderMenu() {
  let list: ReactRenderer<SlashListHandle> | null = null;
  let unmount: (() => void) | undefined;
  const close = () => {
    unmount?.();
    list?.destroy();
    list = null;
  };
  const props = ({ items, command }: Props) => ({ items, command });
  return {
    onStart: (start: Props) => {
      list = new ReactRenderer(SlashList, {
        editor: start.editor,
        props: props(start),
      });
      list.element.classList.add("rte-slash");
      list.element.style.zIndex = "60";
      // Inside the editor, which can lie over the whole page (full screen).
      const { element } = list;
      start.editor.view.dom.closest(".rte")?.append(element);
      const release = start.mount(element);
      unmount = () => {
        release();
        element.remove();
      };
    },
    onUpdate: (next: Props) => list?.updateProps(props(next)),
    onKeyDown: ({ event }: { event: KeyboardEvent }) => {
      if (event.key === "Escape") {
        close();
        return true;
      }
      return list?.ref?.onKeyDown(event) ?? false;
    },
    onExit: close,
  };
}

/** Typing "/" at the start of a word opens the block menu. */
export const slashCommand = (commands: BlockCommand[]) =>
  Extension.create({
    name: "slashCommand",
    addProseMirrorPlugins() {
      return [
        Suggestion<BlockCommand, BlockCommand>({
          editor: this.editor,
          char: "/",
          allow: ({ editor }) => !editor.isActive("codeBlock"),
          items: ({ query }) => {
            const wanted = query.toLowerCase();
            return commands.filter(
              (c) =>
                !c.disabled &&
                `${c.title} ${c.keywords}`.toLowerCase().includes(wanted),
            );
          },
          command: ({ editor, range, props }) => {
            props.run(editor, range);
          },
          render: renderMenu,
        }),
      ];
    },
  });
