/** "2.4 MB". Decimal units, as file managers and hosting plans count. */
export function formatBytes(bytes: number): string {
  if (bytes < 1000) return `${String(bytes)} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes;
  let unit = "";
  for (const next of units) {
    if (value < 999.5) break;
    value /= 1000;
    unit = next;
  }
  return `${value < 10 ? value.toFixed(1).replace(/\.0$/, "") : String(Math.round(value))} ${unit}`;
}

/**
 * Whether a file fits an `accept` list (".pdf", "image/png", "image/*"), as the
 * file dialog would judge it. Dropped files skip that dialog, so they need this.
 */
export function matchesAccept(
  file: { name: string; type: string },
  accept: string | undefined,
): boolean {
  const rules = (accept ?? "").split(",").map((r) => r.trim().toLowerCase());
  if (rules.every((rule) => !rule)) return true;
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return rules.some((rule) =>
    rule.startsWith(".")
      ? name.endsWith(rule)
      : rule.endsWith("/*")
        ? type.startsWith(rule.slice(0, -1))
        : rule !== "" && type === rule,
  );
}

/** Why a file can't be used, in words; null when it can. */
export function checkFile(
  file: { name: string; type: string; size: number },
  {
    accept,
    maxSize,
  }: { accept?: string | undefined; maxSize?: number | undefined },
): string | null {
  if (!matchesAccept(file, accept)) return "This file type isn't allowed.";
  if (file.size === 0) return "This file is empty.";
  if (maxSize !== undefined && file.size > maxSize)
    return `Too large: ${formatBytes(file.size)}. The limit is ${formatBytes(maxSize)}.`;
  return null;
}
