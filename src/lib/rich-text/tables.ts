/**
 * Puts each table of a sanitized post in a box that scrolls sideways, so a wide
 * table never widens the page on a phone. The box can be focused, so the
 * keyboard can scroll it too. Only for sanitized HTML: there "<table" is always
 * a real tag, because text and attribute values are escaped.
 */
export function wrapTables(html: string, label = "Table"): string {
  return html
    .replace(
      /<table(?=[\s>])/g,
      `<div class="table-scroll" role="region" aria-label="${label}" tabindex="0"><table`,
    )
    .replace(/<\/table>/g, "</table></div>");
}
