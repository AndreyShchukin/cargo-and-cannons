import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { placeTooltip, POINTER_GAP, type Spot } from './tooltipPlacement.ts'

type MapTooltipProps = {
  /** Where the port is, as a share (0–1) of the map's width and height. */
  at: Spot
  /** The mouse over the map in pixels, when there is one; the note follows it. */
  pointer: RefObject<Spot | undefined>
  children: ReactNode
}

/**
 * A parchment note beside the mouse pointer (or beside the port, for touch
 * and keyboard). It measures itself and the map, then takes the side where
 * it fits whole, so no line hides past an edge.
 */
export const MapTooltip = ({ at, pointer, children }: MapTooltipProps) => {
  const ref = useRef<HTMLDivElement>(null)
  const [spot, setSpot] = useState<Spot | undefined>(undefined)

  useLayoutEffect(() => {
    const tooltip = ref.current
    const map = tooltip?.offsetParent
    if (!tooltip || !(map instanceof HTMLElement)) return
    const place = (event?: PointerEvent) => {
      if (event && event.pointerType !== 'mouse') return
      const mapSize = { width: map.clientWidth, height: map.clientHeight }
      const box = map.getBoundingClientRect()
      const mouse =
        event?.pointerType === 'mouse'
          ? { x: event.clientX - box.left, y: event.clientY - box.top }
          : pointer.current
      const anchor = mouse ?? { x: at.x * mapSize.width, y: at.y * mapSize.height }
      const size = { width: tooltip.offsetWidth, height: tooltip.offsetHeight }
      setSpot(placeTooltip(anchor, size, mapSize, mouse ? POINTER_GAP : undefined))
    }
    place()
    map.addEventListener('pointermove', place)
    return () => map.removeEventListener('pointermove', place)
  }, [at.x, at.y, pointer, children])

  return (
    <div
      ref={ref}
      className="chart-tooltip pointer-events-none absolute top-0 left-0 z-10 w-64 max-w-[calc(100%-1rem)]"
      style={{
        transform: spot && `translate(${spot.x}px, ${spot.y}px)`,
        visibility: spot ? 'visible' : 'hidden',
      }}
    >
      {children}
    </div>
  )
}
