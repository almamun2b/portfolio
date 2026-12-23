/**
 * Whether Next's image optimizer may resize an address: only files of this
 * site, uploads included. Any other image must be `unoptimized`, or <Image>
 * throws.
 */
export const isOwnImage = (src: string): boolean =>
  src.startsWith("/") && !src.startsWith("//");
