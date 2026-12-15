import { useLayoutEffect, useState, type RefObject } from 'react'

/** Room left between two ribbons that had to be moved apart, in screen pixels. */
const RIBBON_GAP = 6

export type RibbonBox = { left: number; right: number; top: number; bottom: number }

const overlaps = (a: RibbonBox, b: RibbonBox) =>
  a.left < b.right + RIBBON_GAP &&
  b.left < a.right + RIBBON_GAP &&
  a.top < b.bottom + RIBBON_GAP &&
  b.top < a.bottom + RIBBON_GAP

/**
 * How far to move each ribbon down so that none covers another: the highest stays put, each
 * lower one drops below whatever it runs into. Ports differ in which places are shut, and a shut
 * place's ribbon carries its note ("Банк · тут немає"), long enough to reach its neighbours.
 */
export const spreadRibbons = (boxes: readonly RibbonBox[]): number[] => {
  const order = boxes.map((_, index) => index)
  order.sort((a, b) => (boxes[a]?.top ?? 0) - (boxes[b]?.top ?? 0))
  const placed: RibbonBox[] = []
  const drops = boxes.map(() => 0)
  for (const index of order) {
    const start = boxes[index]
    if (!start) continue
    const box = { ...start }
    let blocker = placed.find((other) => overlaps(box, other))
    while (blocker) {
      const drop = blocker.bottom + RIBBON_GAP - box.top
      box.top += drop
      box.bottom += drop
      blocker = placed.find((other) => overlaps(box, other))
    }
    drops[index] = box.top - start.top
    placed.push(box)
  }
  return drops
}

/** The drop a ribbon already has, read back from its own style. */
const currentShift = (tag: HTMLElement): number =>
  Number.parseFloat(tag.style.getPropertyValue('--tag-shift')) || 0

/**
 * Measures the ribbons drawn on a scene and works out how far each must drop, in stage pixels,
 * keyed by the spot's `data-place`. `layout` changes whenever any ribbon's text may have.
 */
export const useRibbonShifts = (
  stage: RefObject<HTMLDivElement | null>,
  scale: number,
  layout: string,
): Partial<Record<string, number>> => {
  const [shifts, setShifts] = useState<Partial<Record<string, number>>>({})
  useLayoutEffect(() => {
    const element = stage.current
    if (!element || scale <= 0) return
    const measure = () => {
      const tags = [...element.querySelectorAll<HTMLElement>('[data-place]')].flatMap((spot) => {
        const tag = spot.querySelector<HTMLElement>('.port-tag')
        const place = spot.dataset.place
        return tag && place ? [{ place, tag }] : []
      })
      // Measured where each would hang unmoved, so a ribbon can also move back up.
      const boxes = tags.map(({ tag }) => {
        const rect = tag.getBoundingClientRect()
        const moved = currentShift(tag) * scale
        const { left, right } = rect
        return { left, right, top: rect.top - moved, bottom: rect.bottom - moved }
      })
      const drops = spreadRibbons(boxes)
      const next: Partial<Record<string, number>> = {}
      tags.forEach(({ place }, index) => {
        const drop = Math.ceil((drops[index] ?? 0) / scale)
        if (drop > 0) next[place] = drop
      })
      setShifts((now) => {
        const isSame =
          Object.keys(next).length === Object.keys(now).length &&
          Object.entries(next).every(([place, drop]) => now[place] === drop)
        return isSame ? now : next
      })
    }
    measure()
    // The game's serif font may arrive after the first measure and widen the ribbons.
    let isLive = true
    void document.fonts?.ready.then(() => {
      if (isLive) measure()
    })
    return () => {
      isLive = false
    }
  }, [stage, scale, layout])
  return shifts
}
