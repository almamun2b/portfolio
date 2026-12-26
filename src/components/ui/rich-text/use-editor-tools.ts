import type { Editor } from "@tiptap/core";
import { useEffect, useState, type KeyboardEvent, type RefObject } from "react";

import { themeColor } from "@/lib/rich-text/colors";

import type { TextSide } from "./align";
import type { LetterCase } from "./change-case";
import { clearFormat } from "./clear-format";
import type { BlockCommand } from "./commands";
import type { DialogName, ToolContext } from "./toolbar-items";
import type { EditorFlags } from "./use-editor-flags";
import { useFullScreen } from "./use-full-screen";

const SPELLING = "rte-spelling";
const storedSpelling = () => {
  try {
    return localStorage.getItem(SPELLING) !== "off";
  } catch {
    return true;
  }
};

/** The key by its letter, also on a keyboard set to Bengali. */
const CODES: Record<string, string> = {
  KeyK: "k",
  KeyF: "f",
  Backslash: "\\",
};
const keyOf = (event: KeyboardEvent) =>
  /^[!-~]$/.test(event.key)
    ? event.key.toLowerCase()
    : (CODES[event.code] ?? event.key);

/** What is open or switched on around the text, and the shortcuts for it. */
export function useEditorTools({
  ref,
  editor,
  flags,
  commands,
  canPreview,
}: {
  ref: RefObject<HTMLElement | null>;
  editor: Editor;
  flags: EditorFlags;
  commands: BlockCommand[];
  canPreview: boolean;
}) {
  const [dialog, setDialog] = useState<DialogName | null>(null);
  const [finding, setFinding] = useState(false);
  const [full, setFull] = useState(false);
  const [spelling, setSpelling] = useState(storedSpelling);
  const [ink, setInk] = useState<string>(themeColor("ink", "red"));
  const [mark, setMark] = useState<string | null>(null);
  const [side, setSide] = useState<TextSide>("center");
  const [letterCase, setLetterCase] = useState<LetterCase>("upper");
  useFullScreen(ref, full);

  useEffect(() => {
    editor.view.dom.setAttribute("spellcheck", String(spelling));
  }, [editor, spelling]);

  const toggleFull = () => {
    setFull(!full);
    requestAnimationFrame(() => {
      editor.commands.focus();
    });
  };
  const context: ToolContext = {
    editor,
    flags,
    commands,
    ink,
    mark,
    side,
    setSide,
    letterCase,
    setLetterCase,
    open: setDialog,
    canPreview,
    finding,
    toggleFind: () => {
      setFinding(!finding);
    },
    full,
    toggleFull,
    spelling,
    toggleSpelling: () => {
      setSpelling(!spelling);
      try {
        localStorage.setItem(SPELLING, spelling ? "off" : "on");
      } catch {
        // Then it lasts until the page is left.
      }
      editor.commands.focus();
    },
  };

  // On the way down: the editor itself uses up every Esc it gets.
  const onEscape = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== "Escape" || !full || flags.painting) return;
    const { target, currentTarget } = event;
    // What is open on top of the text closes first.
    const busy =
      (target instanceof Element &&
        target.closest("dialog, [role=search], [popover]") !== currentTarget) ||
      currentTarget.querySelector(":popover-open, .rte-slash");
    if (busy) return;
    event.preventDefault();
    event.stopPropagation();
    toggleFull();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.defaultPrevented) return;
    // A window on top has keys of its own.
    if (event.target instanceof Element && event.target.closest("dialog"))
      return;
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
    const key = keyOf(event);
    const run =
      key === "f" && event.shiftKey
        ? toggleFull
        : event.shiftKey
          ? undefined
          : {
              k: () => {
                setDialog("link");
              },
              f: () => {
                setFinding(true);
                event.currentTarget
                  .querySelector<HTMLElement>('[role="search"] input')
                  ?.focus();
              },
              "\\": () => {
                clearFormat(editor);
              },
            }[key];
    if (!run) return;
    event.preventDefault();
    run();
  };

  return {
    context,
    dialog,
    closeDialog: () => {
      setDialog(null);
      requestAnimationFrame(() => {
        editor.view.focus();
      });
    },
    closeFind: () => {
      setFinding(false);
    },
    setInk,
    setMark,
    onKeyDown,
    onEscape,
  };
}
