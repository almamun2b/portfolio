"use client";

import { useState } from "react";
import { AccordionItem } from "@/components/ui/accordion";
import { RichTextEditorLazy } from "@/components/ui/rich-text/lazy";
import { Example, KitGroup } from "./kit";

const START = `<h2>Try it out</h2>
<p>Select some words for <strong>formatting</strong>, or type <code>/</code> on an empty line for every block.</p>
<ul><li><p>Lists, checklists and tables</p></li><li><p>Quotes, callouts and code</p></li></ul>
<figure data-kind="mediaImage"><img src="/projects/library-management-system/desktop-1.jpg" alt="A library's book list" width="480" height="300"><figcaption>Click the picture to describe or resize it, or drag a corner or a side. Align it with the buttons above.</figcaption></figure>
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
