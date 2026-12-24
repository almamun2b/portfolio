/** 1 … 4 5 [6] 7 8 … 20, as numbers and gaps (null). */
export function pageWindow(page: number, count: number): (number | null)[] {
  const pages = new Set(
    [1, count, page - 1, page, page + 1].filter((n) => n >= 1 && n <= count),
  );
  const sorted = [...pages].sort((a, b) => a - b);
  const out: (number | null)[] = [];
  sorted.forEach((n, i) => {
    const prev = sorted[i - 1];
    if (prev !== undefined && n - prev > 1) out.push(null);
    out.push(n);
  });
  return out;
}
