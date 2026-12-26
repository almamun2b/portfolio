import { CaseLower, CaseUpper, createLucideIcon } from "lucide-react";

import type { LetterCase } from "./change-case";

/** "Tt": every word starts with a capital. Lucide has no sign for it. */
const CaseTitle = createLucideIcon("case-title", [
  ["path", { d: "M3 7V5h11v2", key: "bar" }],
  ["path", { d: "M8.5 5v14", key: "stem" }],
  ["path", { d: "M6.5 19h4", key: "foot" }],
  ["path", { d: "M18 9v8a2 2 0 0 0 2 2h1", key: "small-stem" }],
  ["path", { d: "M15.5 12H21", key: "small-bar" }],
]);

/** "Aa.": a capital at the start, a full stop at the end. */
const CaseSentence = createLucideIcon("case-sentence", [
  ["path", { d: "m2 17 4-10 4 10", key: "capital" }],
  ["path", { d: "M3.4 13.5h5.2", key: "capital-bar" }],
  ["circle", { cx: "15", cy: "14", r: "3", key: "small" }],
  ["path", { d: "M18 11v6", key: "small-stem" }],
  ["path", { d: "M22 17h.01", key: "stop" }],
]);

export const CASE_ICONS = {
  upper: CaseUpper,
  lower: CaseLower,
  title: CaseTitle,
  sentence: CaseSentence,
} satisfies Record<LetterCase, unknown>;
