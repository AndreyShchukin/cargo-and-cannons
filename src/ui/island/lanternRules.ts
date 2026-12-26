import type { QuarterPlaceId } from '../../data/oldQuarter.ts'

/** The rooms of the first town as the lantern sees them, in the paintings' own pixels. */

export const ROOM_WIDTH = 1400
export const ROOM_HEIGHT = 720

/** How far the lantern's light reaches, and how near a thing must be to be made out. */
export const LIGHT_REACH = 290
export const SEEN_WITHIN = 170

export type Point = { x: number; y: number }

export const THING_IDS = ['page', 'find', 'curio'] as const

export type ThingId = (typeof THING_IDS)[number]

/** The middle of each thing in a room. */
export const THINGS: Record<QuarterPlaceId, Record<ThingId, Point>> = {
  belfry: { page: { x: 296, y: 516 }, find: { x: 702, y: 460 }, curio: { x: 1172, y: 416 } },
  bakery: { page: { x: 706, y: 456 }, find: { x: 250, y: 474 }, curio: { x: 1190, y: 476 } },
  pilot: { page: { x: 330, y: 462 }, find: { x: 720, y: 290 }, curio: { x: 1130, y: 476 } },
  dock: { page: { x: 1180, y: 460 }, find: { x: 200, y: 300 }, curio: { x: 300, y: 476 } },
  founder: { page: { x: 690, y: 474 }, find: { x: 300, y: 450 }, curio: { x: 730, y: 305 } },
}

/** Where the captain stands on coming in: by the door, in the dark, with nothing in reach. */
export const DOOR: Record<QuarterPlaceId, Point> = {
  belfry: { x: 500, y: 300 },
  bakery: { x: 960, y: 330 },
  pilot: { x: 530, y: 470 },
  dock: { x: 700, y: 440 },
  founder: { x: 1000, y: 400 },
}

const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y)

export const isSeen = (lantern: Point, thing: Point): boolean =>
  distance(lantern, thing) <= SEEN_WITHIN

/** The lantern kept inside the room, wherever the hand goes. */
export const withinRoom = ({ x, y }: Point): Point => ({
  x: Math.min(ROOM_WIDTH, Math.max(0, x)),
  y: Math.min(ROOM_HEIGHT, Math.max(0, y)),
})
