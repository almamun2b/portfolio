const SIZE = 768;

/**
 * Same words, close vectors: every word turns on one place. Enough to test
 * that the search is wired up; how good real vectors are is for the evals.
 */
export function vectorOf(text: string): number[] {
  const vector = new Array<number>(SIZE).fill(0);
  for (const word of text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? []) {
    let hash = 7;
    for (const char of word)
      hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % SIZE;
    vector[hash] = (vector[hash] ?? 0) + 1;
  }
  const length = Math.hypot(...vector) || 1;
  return vector.map((n) => n / length);
}
