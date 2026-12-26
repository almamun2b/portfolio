import { getImageProps } from "next/image";
import { isOwnImage } from "@/lib/media/own-image";
import { mediaPixels } from "./media-size";

export type ImageSizes = Record<string, { width: number; height: number }>;

/** The text column of a post (PostArticle), and what is left beside a phone's margins. */
const COLUMN = 800;
/** Enough steps for a phone, a tablet, and a sharp desktop screen. */
const WIDTHS = new Set(["640w", "828w", "1200w", "1920w"]);

const IMG = /<img\s([^>]*?)\s*\/?>/g;
const attribute = (name: string, text: string) =>
  new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(text)?.[1];
const plain = (text: string) => text.replaceAll("&amp;", "&");
const escaped = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll('"', "&quot;");

/** The addresses of this site's own pictures in a post, for looking up their sizes. */
export function ownImages(html: string): string[] {
  const found = [...html.matchAll(IMG)].map(([, attributes = ""]) =>
    plain(attribute("src", attributes) ?? ""),
  );
  return [...new Set(found.filter(isOwnImage))];
}

/**
 * Lets the browser take each picture of a sanitized post in the size it needs,
 * instead of the original file, and only once it comes near. One with a known
 * size also keeps its place while it loads. Pictures of other sites stay as
 * they are, but wait their turn as well.
 */
export function withResponsiveImages(
  html: string,
  sizes: ImageSizes = {},
): string {
  return html.replace(IMG, (_tag, attributes: string) => {
    const rest = attributes.replace(/\s*(?:loading|decoding)="[^"]*"/g, "");
    const lazy = 'loading="lazy" decoding="async"';
    const src = plain(attribute("src", rest) ?? "");
    if (!isOwnImage(src)) return `<img ${rest} ${lazy}>`;

    // A width the author chose, else the picture's own up to the column.
    const chosen = mediaPixels(attribute("width", rest));
    const own = sizes[src];
    const shown = Math.min(chosen ?? own?.width ?? COLUMN, COLUMN);
    const { srcSet = "" } = getImageProps({
      src,
      alt: "",
      width: 1920,
      height: 1080,
      sizes: "100vw",
    }).props;
    const steps = srcSet
      .split(", ")
      .filter((step) => WIDTHS.has(step.slice(step.lastIndexOf(" ") + 1)))
      .join(", ");
    const place =
      chosen === null && own
        ? ` width="${String(own.width)}" height="${String(own.height)}"`
        : "";
    return `<img ${rest}${place} srcset="${escaped(steps)}" sizes="(min-width: ${String(shown + 64)}px) ${String(shown)}px, 92vw" ${lazy}>`;
  });
}
