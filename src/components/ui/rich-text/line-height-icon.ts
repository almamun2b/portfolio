import { createLucideIcon } from "lucide-react";

/** The line spacing sign of other editors: an arrow up and down beside lines of text. Lucide has only a letter between two lines. */
export const LineSpacing = createLucideIcon("line-spacing", [
  ["path", { d: "M5 4v16", key: "stem" }],
  ["path", { d: "m2 7 3-3 3 3", key: "up" }],
  ["path", { d: "m2 17 3 3 3-3", key: "down" }],
  ["path", { d: "M12 5h9", key: "line-1" }],
  ["path", { d: "M12 12h9", key: "line-2" }],
  ["path", { d: "M12 19h9", key: "line-3" }],
]);
