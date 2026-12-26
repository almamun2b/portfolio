"use client";

import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import {
  CaseSensitive,
  ChevronDown,
  ChevronUp,
  WholeWord,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";

import {
  closeFind,
  find,
  foundIn,
  replaceMatches,
  stepMatch,
} from "./find-replace";
import { ToolbarButton } from "./toolbar-button";

/** The search line under the toolbar. The matches are coloured in the text as you type. */
export function FindPanel({
  editor,
  onClose,
}: {
  editor: Editor;
  onClose: () => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState(() => {
    const { doc, selection } = editor.state;
    const { $from, $to, from, to } = selection;
    // The selected words are what one usually looks for.
    return {
      text: $from.sameParent($to) ? doc.textBetween(from, to) : "",
      matchCase: false,
      wholeWord: false,
    };
  });
  const [replacement, setReplacement] = useState("");
  const [done, setDone] = useState("");
  const { total, current } = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const found = foundIn(e.state);
      return { total: found.matches.length, current: found.current };
    },
  });

  useEffect(() => {
    find(editor, query);
  }, [editor, query]);
  useEffect(() => {
    // Without a selection, so its menu doesn't lie over this panel.
    editor.commands.setTextSelection(editor.state.selection.from);
    ref.current?.focus();
    ref.current?.select();
  }, [editor]);

  const change = (next: Partial<typeof query>) => {
    setDone("");
    setQuery((now) => ({ ...now, ...next }));
  };
  const close = () => {
    closeFind(editor);
    onClose();
  };
  const replace = (all: boolean) => {
    const count = replaceMatches(editor, replacement, all);
    setDone(all ? `${count} replaced` : "");
    // The buttons go off when nothing is left, and would drop the focus.
    if (all) ref.current?.focus();
  };
  const status = done
    ? done
    : !query.text
      ? ""
      : total
        ? `${current + 1} of ${total}`
        : "No match";

  return (
    <div
      role="search"
      aria-label="Find and replace"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          close();
        }
        // This lies inside the post's form, which Enter would send.
        if (
          event.key !== "Enter" ||
          !(event.target instanceof HTMLInputElement)
        )
          return;
        event.preventDefault();
        if (event.target === ref.current)
          stepMatch(editor, event.shiftKey ? -1 : 1);
        else replace(false);
      }}
      className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border bg-muted/40 p-2"
    >
      <div className="flex min-w-0 grow basis-72 flex-wrap items-center gap-1">
        <Input
          ref={ref}
          size="xs"
          aria-label="Find"
          placeholder="Find"
          autoComplete="off"
          spellCheck={false}
          value={query.text}
          onChange={(event) => {
            change({ text: event.target.value });
          }}
          className="w-auto min-w-16 flex-1"
        />
        <span
          role="status"
          className="w-16 shrink-0 text-center text-xs text-muted-foreground tabular-nums"
        >
          {status}
        </span>
        <ToolbarButton
          icon={ChevronUp}
          label="Previous match"
          disabled={!total}
          onClick={() => {
            stepMatch(editor, -1);
          }}
        />
        <ToolbarButton
          icon={ChevronDown}
          label="Next match"
          disabled={!total}
          onClick={() => {
            stepMatch(editor, 1);
          }}
        />
        <ToolbarButton
          icon={CaseSensitive}
          label="Match case"
          active={query.matchCase}
          onClick={() => {
            change({ matchCase: !query.matchCase });
          }}
        />
        <ToolbarButton
          icon={WholeWord}
          label="Whole word"
          active={query.wholeWord}
          onClick={() => {
            change({ wholeWord: !query.wholeWord });
          }}
        />
      </div>
      <div className="flex min-w-0 grow basis-72 items-center gap-1.5">
        <Input
          size="xs"
          aria-label="Replace with"
          placeholder="Replace with"
          autoComplete="off"
          value={replacement}
          onChange={(event) => {
            setReplacement(event.target.value);
          }}
          className="min-w-24"
        />
        <Button
          size="xs"
          variant="outline"
          disabled={!total}
          onClick={() => {
            replace(false);
          }}
        >
          Replace
        </Button>
        <Button
          size="xs"
          variant="outline"
          disabled={!total}
          onClick={() => {
            replace(true);
          }}
        >
          All
        </Button>
        <ToolbarButton icon={X} label="Close find" onClick={close} />
      </div>
    </div>
  );
}
