"use client";

import type { Editor } from "@tiptap/core";
import { Select } from "@/components/ui/select";
import { CODE_LANGUAGES } from "@/lib/rich-text/highlight";

const OPTIONS = [
  { value: "plain", label: "Plain code" },
  ...CODE_LANGUAGES.map(([language, label]) => ({ value: language, label })),
];

/** Which language the code block under the cursor is coloured as. */
export function CodeLanguage({
  editor,
  value,
}: {
  editor: Editor;
  value: string;
}) {
  return (
    <div className="w-40">
      <Select
        aria-label="Code language"
        value={value || "plain"}
        className="h-8 rounded-lg pr-8 pl-2.5 text-xs"
        onChange={(event) => {
          const next = event.target.value;
          editor
            .chain()
            .focus()
            .updateAttributes("codeBlock", {
              language: next === "plain" ? null : next,
            })
            .run();
        }}
      >
        {OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </Select>
    </div>
  );
}
