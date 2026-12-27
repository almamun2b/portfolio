import { lowlight } from "./highlight";

type Nodes = ReturnType<typeof lowlight.highlight>["children"];

const ENTITIES: Record<string, string> = {
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&amp;": "&",
};

const plain = (html: string) =>
  html.replace(
    /&(?:lt|gt|quot|#39|amp);/g,
    (entity) => ENTITIES[entity] ?? entity,
  );
const escaped = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

const toHtml = (nodes: Nodes): string =>
  nodes
    .map((node) => {
      if (node.type === "text") return escaped(node.value);
      if (node.type !== "element") return "";
      const names = node.properties.className;
      return `<span class="${Array.isArray(names) ? names.join(" ") : ""}">${toHtml(node.children)}</span>`;
    })
    .join("");

/**
 * Colours the code blocks of a sanitized post, with the grammars and class names
 * the editor uses. It runs when the post is shown, so older posts have it too
 * and nothing extra is stored. A block without a language we know, or with tags
 * of its own inside, stays as it is.
 */
export function highlightCode(html: string): string {
  return html.replace(
    /(<pre\b[^>]*><code class="language-([\w-]+)">)([^<]*)(?=<\/code>)/g,
    (whole: string, open: string, language: string, code: string) =>
      language !== "plaintext" && lowlight.registered(language)
        ? open + toHtml(lowlight.highlight(language, plain(code)).children)
        : whole,
  );
}
