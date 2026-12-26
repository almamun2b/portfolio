/**
 * The characters and emoji the editor offers. Both lists are generated and
 * loaded only when their window opens. The emoji come from emojibase (MIT,
 * https://emojibase.dev), up to Emoji 15 so that phones a few years old have them.
 */
export interface SymbolItem {
  char: string;
  label: string;
  /** Extra words the search finds. */
  words: string;
  /** Shown in place of a character that can't be seen (a space). */
  show: string;
}

export interface SymbolGroup {
  name: string;
  items: SymbolItem[];
}

export type SymbolKind = "characters" | "emoji";

const read = (groups: { name: string; items: string[][] }[]): SymbolGroup[] =>
  groups.map(({ name, items }) => ({
    name,
    items: items.map(([char = "", label = "", words = "", show = char]) => ({
      char,
      label,
      words,
      show,
    })),
  }));

export const loadSymbols: Record<SymbolKind, () => Promise<SymbolGroup[]>> = {
  characters: async () => read((await import("./characters.json")).default),
  emoji: async () => read((await import("./emoji.json")).default),
};

/** Every symbol whose name or words hold all the typed words, once (π is both Maths and Greek). Its own name counts before its other words. */
export function searchSymbols(
  groups: SymbolGroup[],
  query: string,
): SymbolItem[] {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const found = new Map<string, SymbolItem>();
  for (const item of groups.flatMap(({ items }) => items)) {
    const text = `${item.label} ${item.words}`.toLowerCase();
    if (
      item.char === query.trim() ||
      words.every((word) => text.includes(word))
    )
      found.set(item.char, item);
  }
  const typed = words.join(" ");
  const rank = ({ char, label }: SymbolItem) => {
    const name = label.toLowerCase();
    if (char === query.trim() || name === typed) return 0;
    if (name.startsWith(typed)) return 1;
    return name.includes(typed) ? 2 : 3;
  };
  return [...found.values()].sort((a, b) => rank(a) - rank(b));
}

/** "U+20AC", or several for an emoji made of parts. */
export const codeOf = (char: string) =>
  Array.from(char)
    .map(
      (part) =>
        `U+${(part.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, "0")}`,
    )
    .join(" ");
