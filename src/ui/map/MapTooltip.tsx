import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { placeTooltip, type Spot } from './tooltipPlacement.ts'

type MapTooltipProps = {
  /** Where the port is, as a share (0–1) of the map's width and height. */
  at: Spot
  children: ReactNode
}

/**
 * A parchment note beside a port. It measures itself and the map, then
 * takes the side where it fits whole, so no line hides past an edge.
 */
export const MapTooltip = ({ at, children }: MapTooltipProps) => {
  const ref = useRef<HTMLDivElement>(null)
  const [spot, setSpot] = useState<Spot | undefined>(undefined)

  useLayoutEffect(() => {
    const tooltip = ref.current
    const map = tooltip?.offsetParent
    if (!tooltip || !(map instanceof HTMLElement)) return
    const mapSize = { width: map.clientWidth, height: map.clientHeight }
    setSpot(
      placeTooltip(
        { x: at.x * mapSize.width, y: at.y * mapSize.height },
        { width: tooltip.offsetWidth, height: tooltip.offsetHeight },
        mapSize,
      ),
    )
  }, [at.x, at.y, children])

  return (
    <div
      ref={ref}
      className="pointer-events-none absolute top-0 left-0 z-10 w-56 max-w-[calc(100%-1rem)] rounded border border-amber-900/40 bg-amber-50/95 px-3 py-2 text-sm text-stone-800 shadow-lg"
      style={{
        transform: spot && `translate(${spot.x}px, ${spot.y}px)`,
        visibility: spot ? 'visible' : 'hidden',
      }}
    >
      {children}
    </div>
  )
}
