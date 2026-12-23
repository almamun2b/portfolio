export type Side = "top" | "bottom" | "left" | "right";
export type Align = "start" | "center" | "end";

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(value, max));

const OPPOSITE: Record<Side, Side> = {
  top: "bottom",
  bottom: "top",
  left: "right",
  right: "left",
};

/**
 * Where a floating panel goes next to its anchor, in viewport pixels. It flips
 * to the opposite side when it doesn't fit and that side has more room. A panel
 * above or below starts at its anchor's left edge; with no room there it lines
 * up with the other edge instead of sliding away from its button. It is then
 * kept inside the viewport. Pure, so it can be unit tested.
 */
export function placeFloating({
  anchor,
  panel,
  viewport,
  side,
  align,
  offset = 6,
  margin = 8,
}: {
  anchor: Box;
  panel: { width: number; height: number };
  viewport: { width: number; height: number };
  side: Side;
  align: Align;
  offset?: number;
  margin?: number;
}): { left: number; top: number; side: Side } {
  const room: Record<Side, number> = {
    top: anchor.top - offset - margin,
    bottom: viewport.height - (anchor.top + anchor.height) - offset - margin,
    left: anchor.left - offset - margin,
    right: viewport.width - (anchor.left + anchor.width) - offset - margin,
  };
  const vertical = side === "top" || side === "bottom";
  const needed = vertical ? panel.height : panel.width;
  const other = OPPOSITE[side];
  const placed = needed > room[side] && room[other] > room[side] ? other : side;

  const along = (start: number, length: number, size: number) =>
    align === "start"
      ? start
      : align === "end"
        ? start + length - size
        : start + (length - size) / 2;

  const inside = (x: number) =>
    x >= margin && x + panel.width <= viewport.width - margin;
  const alongX = (): number => {
    const wanted = along(anchor.left, anchor.width, panel.width);
    if (inside(wanted) || align === "center") return wanted;
    const flipped =
      align === "start"
        ? anchor.left + anchor.width - panel.width
        : anchor.left;
    return inside(flipped) ? flipped : wanted;
  };

  const left = vertical
    ? alongX()
    : placed === "left"
      ? anchor.left - offset - panel.width
      : anchor.left + anchor.width + offset;
  const top = vertical
    ? placed === "top"
      ? anchor.top - offset - panel.height
      : anchor.top + anchor.height + offset
    : along(anchor.top, anchor.height, panel.height);

  return {
    left: clamp(
      left,
      margin,
      Math.max(margin, viewport.width - panel.width - margin),
    ),
    top: clamp(
      top,
      margin,
      Math.max(margin, viewport.height - panel.height - margin),
    ),
    side: placed,
  };
}
