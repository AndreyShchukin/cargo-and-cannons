import type { WorkshopId } from '../../data/workshops.ts'

/** The yard is drawn on the same stage as the harbours and tavern halls, in pixels. */
export const YARD_WIDTH = 1112
export const YARD_HEIGHT = 552

/** Houses and walls stand on this line; the street runs below it. */
export const STREET = 438

/** The places in the yard a captain can walk up to; each workshop is a place of its own. */
export type YardSpotId = WorkshopId | 'warehouse' | 'houses' | 'land' | 'steward'

export type YardBox = { x: number; y: number; w: number; h: number }

type Span = { x: number; w: number }

export type YardLayout = {
  houses: Span
  land: Span
  /** The open front of each workshop's building, left to right. */
  workshops: readonly Span[]
  warehouse: Span
  /** The middle of the steward's desk. */
  steward: number
}

const ONE_WORKSHOP: YardLayout = {
  houses: { x: 6, w: 178 },
  land: { x: 184, w: 236 },
  workshops: [{ x: 438, w: 404 }],
  warehouse: { x: 868, w: 226 },
  steward: 300,
}

const LAYOUTS: Record<0 | 1 | 2, YardLayout> = {
  0: {
    houses: { x: 14, w: 246 },
    land: { x: 268, w: 452 },
    workshops: [],
    warehouse: { x: 770, w: 270 },
    steward: 330,
  },
  1: ONE_WORKSHOP,
  2: {
    houses: { x: 4, w: 156 },
    land: { x: 160, w: 200 },
    workshops: [
      { x: 376, w: 234 },
      { x: 640, w: 234 },
    ],
    warehouse: { x: 896, w: 206 },
    steward: 250,
  },
}

/** Where everything stands in a port with this many workshops. */
export const layoutFor = (workshops: number): YardLayout =>
  LAYOUTS[workshops === 0 ? 0 : workshops === 1 ? 1 : 2]

/** The open front of a workshop is as wide as its span and keeps the inside view's shape. */
export const FRONT_SHARE = 220 / 360

export const STEWARD_BOX = { w: 184, h: 148 }

export type YardSpot = YardBox & {
  id: YardSpotId
  /** Where the ribbon's top hangs, in pixels from the top of the box. */
  tagY: number
}

/** What can be clicked, in the order it is drawn: the steward's desk stands in front. */
export const yardSpots = (workshopIds: readonly WorkshopId[]): YardSpot[] => {
  const layout = layoutFor(workshopIds.length)
  const landHeight = layout.land.w * 0.6
  return [
    { id: 'houses', ...layout.houses, y: STREET - 238, h: 238, tagY: 26 },
    { id: 'land', ...layout.land, y: STREET - landHeight - 24, h: landHeight + 24, tagY: 0 },
    ...layout.workshops.flatMap((span, index) => {
      const id = workshopIds[index]
      const height = span.w * FRONT_SHARE + 74
      return id ? [{ id, x: span.x - 12, w: span.w + 24, y: STREET - height, h: height, tagY: 22 }] : []
    }),
    { id: 'warehouse', ...layout.warehouse, y: STREET - 286, h: 330, tagY: 56 },
    {
      id: 'steward',
      x: layout.steward - STEWARD_BOX.w / 2,
      w: STEWARD_BOX.w,
      y: 548 - STEWARD_BOX.h,
      h: STEWARD_BOX.h,
      tagY: STEWARD_BOX.h - 40,
    },
  ]
}
