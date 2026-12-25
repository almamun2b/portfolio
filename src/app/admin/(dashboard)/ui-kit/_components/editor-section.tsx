"use client";

import { useState } from "react";
import { renderPreview } from "@/components/forms/render-preview";
import { AccordionItem } from "@/components/ui/accordion";
import { RichTextEditorLazy } from "@/components/ui/rich-text/lazy";
import { Example, KitGroup } from "./kit";

const START = `<h2>Try it out</h2>
<p>Select some words for <strong>formatting</strong>, or type <code>/</code> on an empty line for every block. Text takes <span style="color: var(--ink-red)">colours</span> and <mark style="background-color: var(--mark-yellow)">highlights</mark> that stay readable in both themes.</p>
<ul><li><p>Lists, checklists and tables</p><ul><li><p>Lists in lists, with Tab and Shift+Tab</p></li></ul></li><li><p>Quotes, callouts and code</p></li></ul>
<ol style="list-style-type: lower-roman"><li><p>Numbers, letters, Roman, Greek and Bengali numerals</p></li><li><p>Each behind the arrow beside its button</p></li></ol>
<p data-indent="1" style="line-height: 1.75">Moved in by one step, with more room between the lines. The + at the end of the toolbar has special characters, emoji, find and replace, the source code and an accessibility check.</p>
<figure data-kind="mediaImage"><img src="/projects/library-management-system/desktop-1.jpg" alt="A library's book list" width="480" height="300"><figcaption>Click the picture to change, describe or resize it, or drag a corner or a side. Align it with the buttons above.</figcaption></figure>
<table><tbody><tr><th><p>Shortcut</p></th><th><p>What it does</p></th></tr><tr><td><p>Ctrl+K</p></td><td><p>Adds a link</p></td></tr><tr><td><p>Ctrl+F</p></td><td><p>Finds and replaces words</p></td></tr></tbody></table>
<blockquote><p>Nothing you write here is saved.</p></blockquote>`;

export function EditorSection() {
  const [html, setHtml] = useState(START);
  return (
    <KitGroup
      title="Rich text editor"
      description="The same editor the blog uses."
    >
      <Example title="Editor" kind="custom">
        <RichTextEditorLazy
          value={START}
          onHtmlChange={setHtml}
          renderPreview={renderPreview}
          label="Example article"
        />
        <AccordionItem title="The HTML it produces">
          <pre
            tabIndex={0}
            aria-label="HTML"
            className="max-h-80 overflow-auto rounded-2xl bg-muted p-4 text-xs whitespace-pre-wrap focus-visible:outline-2 focus-visible:outline-ring"
          >
            {html}
          </pre>
        </AccordionItem>
      </Example>
    </KitGroup>
  );
}
