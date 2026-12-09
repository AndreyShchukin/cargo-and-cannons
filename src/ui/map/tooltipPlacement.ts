export type Size = { width: number; height: number }
export type Spot = { x: number; y: number }

/** Space kept between the tooltip and the edge of the map, in pixels. */
const EDGE_MARGIN = 8

/** Space between the tooltip and the port it describes, in pixels. */
const GAP = 14

/** Space kept from the mouse pointer, clear of the 32 px anchor cursor. */
export const POINTER_GAP = 22

const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value))

/**
 * Where to put a tooltip's top-left corner so all of it stays inside the
 * map: below the port when it fits, above when that fits instead, else on
 * whichever side has more room, and slid sideways off the edges.
 */
export const placeTooltip = (anchor: Spot, tooltip: Size, map: Size, gap = GAP): Spot => {
  const roomBelow = map.height - anchor.y - gap - EDGE_MARGIN
  const roomAbove = anchor.y - gap - EDGE_MARGIN
  const goesBelow =
    tooltip.height <= roomBelow || (tooltip.height > roomAbove && roomBelow >= roomAbove)
  const top = goesBelow ? anchor.y + gap : anchor.y - gap - tooltip.height
  const maxLeft = map.width - tooltip.width - EDGE_MARGIN
  const maxTop = map.height - tooltip.height - EDGE_MARGIN
  return {
    x: clamp(anchor.x - tooltip.width / 2, EDGE_MARGIN, Math.max(EDGE_MARGIN, maxLeft)),
    y: clamp(top, EDGE_MARGIN, Math.max(EDGE_MARGIN, maxTop)),
  }
}
