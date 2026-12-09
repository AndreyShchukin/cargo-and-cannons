import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'
import {
  FULL_VIEW,
  fitView,
  fullView,
  openingView,
  showsWholeMap,
  panBy,
  zoomAt,
  zoomCentre,
  type MapView,
} from './mapView.ts'
import type { MapPoint } from './projection.ts'

/** Pixels the pointer must travel before a press counts as a drag, not a click. */
const DRAG_THRESHOLD = 4
const WHEEL_STEP = 1.0015
const BUTTON_STEP = 1.5

type Drag = { startX: number; startY: number; lastX: number; lastY: number; moved: boolean }

const aspectOfBox = (element: Element): number | undefined => {
  const { width, height } = element.getBoundingClientRect()
  return width > 0 && height > 0 ? width / height : undefined
}

/**
 * Wheel and button zoom, drag to pan, and a way to tell a drag from a click.
 * The view keeps the shape of the map's box on screen, and first opens
 * centred on `focus`.
 */
export const useMapView = (svgRef: RefObject<SVGSVGElement | null>, focus: MapPoint) => {
  const [view, setView] = useState<MapView>(FULL_VIEW)
  const drag = useRef<Drag | undefined>(undefined)
  const justDragged = useRef(false)
  const focusRef = useRef(focus)
  const hasOpened = useRef(false)

  // Fit the view to the box: centred on the focus at first, then on every resize.
  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const fit = () => {
      const aspect = aspectOfBox(svg)
      if (aspect === undefined) return
      if (hasOpened.current) {
        setView((current) => fitView(current, aspect))
        return
      }
      hasOpened.current = true
      setView(openingView(aspect, focusRef.current))
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(svg)
    return () => observer.disconnect()
  }, [svgRef])

  const toMapUnits = (pixels: number): number => {
    const width = svgRef.current?.getBoundingClientRect().width ?? 1
    return (pixels * view.width) / width
  }

  // React's onWheel is passive, so the page would scroll; listen natively instead.
  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const box = svg.getBoundingClientRect()
      setView((current) =>
        zoomAt(current, WHEEL_STEP ** -event.deltaY, {
          x: current.x + ((event.clientX - box.left) / box.width) * current.width,
          y: current.y + ((event.clientY - box.top) / box.height) * current.height,
        }),
      )
    }
    svg.addEventListener('wheel', onWheel, { passive: false })
    return () => svg.removeEventListener('wheel', onWheel)
  }, [svgRef])

  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    if (event.button !== 0) return
    drag.current = {
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      moved: false,
    }
  }

  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const current = drag.current
    if (!current) return
    const travelled = Math.hypot(event.clientX - current.startX, event.clientY - current.startY)
    if (!current.moved && travelled < DRAG_THRESHOLD) return
    if (!current.moved) event.currentTarget.setPointerCapture(event.pointerId)
    current.moved = true
    const dx = toMapUnits(event.clientX - current.lastX)
    const dy = toMapUnits(event.clientY - current.lastY)
    current.lastX = event.clientX
    current.lastY = event.clientY
    setView((v) => panBy(v, dx, dy))
  }

  const onPointerUp = () => {
    justDragged.current = drag.current?.moved ?? false
    drag.current = undefined
  }

  /** Swallows the click that ends a drag, so panning never selects a port. */
  const onClickCapture = (event: { stopPropagation: () => void }) => {
    if (!justDragged.current) return
    event.stopPropagation()
    justDragged.current = false
  }

  return {
    view,
    isZoomed: !showsWholeMap(view),
    zoomIn: () => setView((v) => zoomCentre(v, BUTTON_STEP)),
    zoomOut: () => setView((v) => zoomCentre(v, 1 / BUTTON_STEP)),
    reset: () => setView((current) => fullView(current.width / current.height)),
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: onPointerUp,
      onClickCapture,
    },
  }
}
