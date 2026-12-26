const BLOCKS =
  "h[1-6]|p|ul|ol|li|blockquote|div|table|tbody|thead|tr|th|td|figure|figcaption|hr";

/**
 * Breaks the editor's one-line HTML into indented lines to read and change.
 * Only the space between blocks is added, which the editor drops again; a
 * paragraph's text and a code block stay exactly as they are.
 */
export function formatHtml(html: string): string {
  const parts = html.split(
    new RegExp(`(<pre[\\s\\S]*?</pre>|</?(?:${BLOCKS})\\b[^>]*>)`, "gi"),
  );
  const lines: string[] = [];
  let depth = 0;
  let line = "";
  // Inside these, everything up to the closing tag is one line.
  let inline = false;
  const push = (text: string) => {
    if (text) lines.push(`${"  ".repeat(Math.max(0, depth))}${text}`);
  };
  for (const part of parts) {
    if (!part) continue;
    const tag = /^<(\/?)([a-z][a-z\d]*)/i.exec(part);
    const name = tag?.[2]?.toLowerCase() ?? "";
    if (inline) {
      line += part;
      if (tag?.[1] && /^(?:p|h[1-6]|figcaption)$/.test(name)) {
        push(line);
        line = "";
        inline = false;
      }
    } else if (/^(?:p|h[1-6]|figcaption)$/.test(name) && !tag?.[1]) {
      line = part;
      inline = true;
    } else if (name === "hr" || name === "pre" || !tag) push(part.trim());
    else if (tag[1]) {
      depth -= 1;
      push(part);
    } else {
      push(part);
      depth += 1;
    }
  }
  push(line);
  return lines.join("\n");
}
