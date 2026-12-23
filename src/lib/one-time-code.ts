export interface CodeRules {
  /** How many characters the code has. */
  length: number;
  /** Letters count too; they become capitals. */
  letters?: boolean;
}

/** The characters of `text` that can be in the code: "123 456" and "123-456" are 123456. */
export function cleanCode(text: string, { length, letters }: CodeRules) {
  const kept = letters
    ? text.toUpperCase().replace(/[^A-Z0-9]/g, "")
    : text.replace(/\D/g, "");
  return kept.slice(0, length);
}

/**
 * The code after pasting `text` at box `at`. A whole code replaces what is
 * there, wherever it is pasted; a part of one fills the boxes from `at` on.
 */
export function pasteCode(
  code: string,
  text: string,
  at: number,
  rules: CodeRules,
) {
  const pasted = cleanCode(text, rules);
  if (!pasted) return code;
  if (pasted.length === rules.length) return pasted;
  return (code.slice(0, at) + pasted + code.slice(at + pasted.length)).slice(
    0,
    rules.length,
  );
}
