/**
 * Adds the tags in `raw` (separated by commas, semicolons or new lines) to
 * `current`, and says in words what was left out: repeats, tags that are too
 * long, and tags over the limit.
 */
export function addTags(
  current: string[],
  raw: string,
  {
    max = Infinity,
    maxLength = Infinity,
  }: { max?: number | undefined; maxLength?: number },
): { tags: string[]; message: string } {
  const tags = [...current];
  const repeated: string[] = [];
  let tooLong = 0;
  let over = 0;
  for (const part of raw.split(/[,;\n]/)) {
    const tag = part.trim().replace(/\s+/g, " ");
    if (!tag) continue;
    if (tags.some((t) => t.toLowerCase() === tag.toLowerCase()))
      repeated.push(tag);
    else if (tag.length > maxLength) tooLong++;
    else if (tags.length >= max) over++;
    else tags.push(tag);
  }
  const message = [
    repeated.length ? `Already added: ${repeated.join(", ")}.` : "",
    tooLong ? `A tag can have at most ${String(maxLength)} characters.` : "",
    over ? `You can add at most ${String(max)} tags.` : "",
  ]
    .filter(Boolean)
    .join(" ");
  return { tags, message };
}
