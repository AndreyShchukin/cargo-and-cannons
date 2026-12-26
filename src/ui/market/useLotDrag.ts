import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'

type Held<Load> = Load & { x: number; y: number }

/** A finger that moves less than this has tapped, not dragged. */
const DRAG_START_PX = 8

const zoneAt = <Zone extends string>(zones: readonly Zone[], x: number, y: number): Zone | undefined => {
  const name = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-zone]')?.dataset.zone
  return zones.find((zone) => zone === name)
}

/**
 * Lets a lot be picked up and carried to another part of the scene. A tap stays a plain click,
 * so everything works without dragging, from the keyboard too. The parts of the scene carry their
 * name in `data-zone`; hand in one and the same list of them on every render.
 */
export const useLotDrag = <Zone extends string, Load extends { from: Zone }>(
  zones: readonly Zone[],
  onDrop: (lot: Load, to: Zone) => void,
) => {
  const [held, setHeld] = useState<Held<Load> | undefined>(undefined)
  const [over, setOver] = useState<Zone | undefined>(undefined)
  const start = useRef<{ x: number; y: number; lot: Load; pointer: number } | undefined>(undefined)
  const wasDragged = useRef(false)
  const drop = useRef(onDrop)
  useEffect(() => {
    drop.current = onDrop
  }, [onDrop])

  useEffect(() => {
    const isOurs = (event: globalThis.PointerEvent) => start.current?.pointer === event.pointerId
    const release = () => {
      start.current = undefined
      setHeld(undefined)
      setOver(undefined)
    }
    const move = (event: globalThis.PointerEvent) => {
      const from = start.current
      if (!from || !isOurs(event)) return
      const { clientX: x, clientY: y } = event
      if (!wasDragged.current && Math.hypot(x - from.x, y - from.y) < DRAG_START_PX) return
      wasDragged.current = true
      setHeld({ ...from.lot, x, y })
      setOver(zoneAt(zones, x, y))
    }
    const up = (event: globalThis.PointerEvent) => {
      const from = start.current
      if (!from || !isOurs(event)) return
      if (wasDragged.current) {
        const to = zoneAt(zones, event.clientX, event.clientY)
        if (to && to !== from.lot.from) drop.current(from.lot, to)
      }
      release()
    }
    const cancel = (event: globalThis.PointerEvent) => {
      if (isOurs(event)) release()
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
    }
  }, [zones])

  const grab = useCallback((event: PointerEvent, lot: Load) => {
    // Only a fresh press starts anew: the click that ends a drag must still know it was one.
    wasDragged.current = false
    if (event.button !== 0 || !event.isPrimary) return
    start.current = { x: event.clientX, y: event.clientY, lot, pointer: event.pointerId }
  }, [])
  /** Whether the click just heard was the end of a drag, already dealt with. */
  const isDragEnd = useCallback((detail: number) => detail !== 0 && wasDragged.current, [])
  return { held, over, grab, isDragEnd }
}
