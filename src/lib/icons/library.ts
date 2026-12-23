import type { LucideIcon } from "lucide-react";

export interface LibraryIcon {
  /** As stored and as lucide.dev writes it: "shopping-cart". */
  name: string;
  /** "Shopping cart" */
  label: string;
  /** Other words people search for, from Lucide's own list (ISC licence). */
  words: string;
  Icon: LucideIcon;
}

/** "Grid2x2Check" -> "grid-2x2-check", the names Lucide uses everywhere else. */
export function iconName(component: string): string {
  return component
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1-$2")
    .replace(/([a-zA-Z])(\d)/g, "$1-$2")
    .replace(/(\d)x-(\d)/g, "$1x$2")
    .toLowerCase();
}

export function iconLabel(name: string): string {
  const text = name.replaceAll("-", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "mail-check" also answers to the words of "mail", "trash-2" to those of "trash". */
function wordsOf(name: string, words: Record<string, string>): string {
  const parts = name.split("-");
  return parts
    .map((_, i) => words[parts.slice(0, parts.length - i).join("-")])
    .filter(Boolean)
    .join(" ");
}

/** Lucide still exports icons under the names they used to have ("trash-2", "edit"). */
function oldNames(exports: object): Map<unknown, string[]> {
  const names = new Map<unknown, string[]>();
  for (const [key, icon] of Object.entries(exports) as [string, unknown][]) {
    if (/^Lucide|Icon$|^[a-z]/.test(key)) continue;
    names.set(icon, [...(names.get(icon) ?? []), iconName(key)]);
  }
  return names;
}

let library: Promise<LibraryIcon[]> | undefined;

/**
 * Every icon of the library. It is large, so it is its own download, fetched
 * the first time an icon picker needs it and then kept.
 */
export function loadIconLibrary(): Promise<LibraryIcon[]> {
  library ??= Promise.all([
    import("lucide-react"),
    import("./search-words.json"),
  ]).then(
    ([lucide, { default: words }]) => {
      const old = oldNames(lucide);
      return Object.entries(lucide.icons)
        .map(([component, Icon]) => {
          const name = iconName(component);
          return {
            name,
            label: iconLabel(name),
            words: [wordsOf(name, words), ...(old.get(Icon) ?? [])].join(" "),
            Icon,
          };
        })
        .sort((a, b) => a.name.localeCompare(b.name));
    },
    (error: unknown) => {
      // So opening the picker again tries again.
      library = undefined;
      throw error;
    },
  );
  return library;
}

/** Icons whose name or search words hold every word typed; name matches come first. */
export function searchIcons<T extends Omit<LibraryIcon, "Icon">>(
  icons: T[],
  query: string,
): T[] {
  const wanted = query
    .toLowerCase()
    .split(/[\s-]+/)
    .filter(Boolean);
  if (!wanted.length) return icons;
  const rank = ({ name, words }: T) => {
    if (name === wanted.join("-")) return 0;
    if (wanted.every((word) => name.split("-").includes(word))) return 1;
    if (wanted.every((word) => name.includes(word))) return 2;
    return wanted.every((word) => name.includes(word) || words.includes(word))
      ? 3
      : 4;
  };
  return icons
    .map((icon) => ({ icon, order: rank(icon) }))
    .filter(({ order }) => order < 4)
    .sort((a, b) => a.order - b.order)
    .map(({ icon }) => icon);
}
