import { useLayoutEffect, useRef, useState } from 'react'
import type { MapPoint } from './projection.ts'

/**
 * A ship that moves further than this between two frames has jumped (about
 * 5 nm): the world ran on a whole day while the player's day was cut short,
 * on arrival at anchor. Gliding there instead keeps her from teleporting.
 */
export const JUMP = 1.5

/** How long the glide over a jump takes, in real milliseconds. */
export const GLIDE_MS = 700

export type Glide = { from: MapPoint; start: number }

type Glides = ReadonlyMap<string, Glide>

const apart = (a: MapPoint, b: MapPoint): number => Math.hypot(a.x - b.x, a.y - b.y)

const eased = (t: number): number => 1 - (1 - t) ** 3

/** Where a ship is drawn at `now`: at her place, or partway along her glide there. */
export const glidingAt = (at: MapPoint, glide: Glide | undefined, now: number): MapPoint => {
  if (!glide) return at
  const t = (now - glide.start) / GLIDE_MS
  if (t >= 1) return at
  const k = eased(Math.max(0, t))
  return {
    x: glide.from.x + (at.x - glide.from.x) * k,
    y: glide.from.y + (at.y - glide.from.y) * k,
  }
}

/**
 * The glides after a frame: a ship that has jumped from where she was last
 * drawn starts one, finished glides end, ships out of sight are forgotten.
 */
export const nextGlides = (
  glides: Glides,
  ships: readonly { id: string; at: MapPoint }[],
  lastDrawn: ReadonlyMap<string, MapPoint>,
  now: number,
): Map<string, Glide> => {
  const next = new Map<string, Glide>()
  for (const { id, at } of ships) {
    const glide = glides.get(id)
    if (glide && now - glide.start < GLIDE_MS) {
      next.set(id, glide)
      continue
    }
    const last = lastDrawn.get(id)
    if (!glide && last && apart(last, at) > JUMP) next.set(id, { from: last, start: now })
  }
  return next
}

/** True when `next` holds a glide that `before` did not: a ship has just jumped. */
const hasNewGlide = (next: Glides, before: Glides): boolean =>
  [...next].some(([id, glide]) => before.get(id) !== glide)

/**
 * Ships as drawn, with any sudden jump smoothed into a short glide. Ships
 * that leave sight are forgotten, so one seen again far off simply appears.
 */
export const useGlide = <T extends { id: string; at: MapPoint }>(ships: readonly T[]): T[] => {
  const [{ glides, now }, setClock] = useState<{ glides: Glides; now: number }>({
    glides: new Map(),
    now: 0,
  })
  const shown = ships.map((ship) => ({
    ...ship,
    at: glidingAt(ship.at, glides.get(ship.id), now),
  }))
  const lastDrawn = useRef<ReadonlyMap<string, MapPoint>>(new Map())
  // Before the browser paints: a jump found here is redrawn as the glide's first step.
  useLayoutEffect(() => {
    const time = performance.now()
    const next = nextGlides(glides, ships, lastDrawn.current, time)
    lastDrawn.current = new Map(shown.map(({ id, at }) => [id, at]))
    if (next.size === 0 && glides.size === 0) return
    if (hasNewGlide(next, glides)) {
      setClock({ glides: next, now: time })
      return
    }
    // While the clock is stopped nothing else redraws the map, so the glide asks for frames itself.
    const frame = requestAnimationFrame(() =>
      setClock({
        glides: nextGlides(next, ships, new Map(), performance.now()),
        now: performance.now(),
      }),
    )
    return () => cancelAnimationFrame(frame)
  }, [glides, now, ships, shown])
  return shown
}
