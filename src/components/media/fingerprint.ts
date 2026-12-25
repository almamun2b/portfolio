/**
 * Tells two files apart by their content: SHA-256 of the file as it was picked.
 * Not of what is sent, because each browser draws a picture a little
 * differently. "web" is a picture the browser redrew and "exact" one that was
 * sent untouched: the second may say where a photo was taken, so it is never
 * given out in place of the first. Null where the browser can't do it (a page
 * that isn't on https).
 */
export async function fingerprintOf(
  original: File,
  sent: File,
): Promise<string | null> {
  // Typed as always there, but missing outside a secure page.
  const subtle = crypto.subtle as SubtleCrypto | undefined;
  if (!subtle) return null;
  const hash = await subtle.digest("SHA-256", await original.arrayBuffer());
  const hex = Array.from(new Uint8Array(hash), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return `${original === sent ? "exact" : "web"}:${hex}`;
}
