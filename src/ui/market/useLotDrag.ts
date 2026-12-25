import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import type { LotKind } from './marketRules.ts'

/** The three places goods can lie: the merchant's stall, the table between, the captain's own. */
export type DropZone = 'stall' | 'table' | 'own'

export type DraggedLot = { from: DropZone; kind: LotKind; size: number }

type Held = DraggedLot & { x: number; y: number }

/** A finger that moves less than this has tapped, not dragged. */
const DRAG_START_PX = 8

const isZone = (value: string | undefined): value is DropZone =>
  value === 'stall' || value === 'table' || value === 'own'

const zoneAt = (x: number, y: number): DropZone | undefined => {
  const zone = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-zone]')?.dataset.zone
  return isZone(zone) ? zone : undefined
}

/**
 * Lets a lot be picked up and carried to another part of the scene. A tap stays a plain click,
 * so everything works without dragging, from the keyboard too.
 */
export const useLotDrag = (onDrop: (lot: DraggedLot, to: DropZone) => void) => {
  const [held, setHeld] = useState<Held | undefined>(undefined)
  const [over, setOver] = useState<DropZone | undefined>(undefined)
  const start = useRef<{ x: number; y: number; lot: DraggedLot; pointer: number } | undefined>(undefined)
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
      setOver(zoneAt(x, y))
    }
    const up = (event: globalThis.PointerEvent) => {
      const from = start.current
      if (!from || !isOurs(event)) return
      if (wasDragged.current) {
        const to = zoneAt(event.clientX, event.clientY)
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
  }, [])

  const grab = useCallback((event: PointerEvent, lot: DraggedLot) => {
    // Only a fresh press starts anew: the click that ends a drag must still know it was one.
    wasDragged.current = false
    if (event.button !== 0 || !event.isPrimary) return
    start.current = { x: event.clientX, y: event.clientY, lot, pointer: event.pointerId }
  }, [])
  /** Whether the click just heard was the end of a drag, already dealt with. */
  const isDragEnd = useCallback((detail: number) => detail !== 0 && wasDragged.current, [])
  return { held, over, grab, isDragEnd }
}
