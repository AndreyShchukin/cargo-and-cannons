import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'
import {
  FULL_VIEW,
  fitView,
  fullView,
  openingView,
  zoomOf,
  panBy,
  pinchBy,
  zoomAt,
  zoomCentre,
  type MapView,
} from './mapView.ts'
import type { MapPoint } from './projection.ts'

/** Pixels the pointer must travel before a press counts as a drag, not a click. */
const DRAG_THRESHOLD = { mouse: 4, touch: 10 }
const WHEEL_STEP = 1.0015
const BUTTON_STEP = 1.5

type Pixel = { x: number; y: number }

type Press = { start: Pixel; last: Pixel }

const aspectOfBox = (element: Element): number | undefined => {
  const { width, height } = element.getBoundingClientRect()
  return width > 0 && height > 0 ? width / height : undefined
}

/**
 * Wheel and button zoom, drag to pan, pinch with two fingers, and a way to
 * tell a drag from a tap. The view keeps the shape of the map's box on
 * screen, and first opens centred on `focus`. Moves are gathered and drawn
 * once per frame, however many touch events a phone sends.
 */
export const useMapView = (svgRef: RefObject<SVGSVGElement | null>, focus: MapPoint) => {
  const [view, setView] = useState<MapView>(FULL_VIEW)
  /** The newest view, ahead of React while a frame is pending. */
  const latest = useRef<MapView>(FULL_VIEW)
  const frame = useRef(0)
  const presses = useRef(new Map<number, Press>())
  /** Set once the current gesture has moved the map; its closing click is swallowed. */
  const moved = useRef(false)
  const justDragged = useRef(false)
  const focusRef = useRef(focus)
  const hasOpened = useRef(false)
  const [boxWidth, setBoxWidth] = useState(1)

  const change = (update: (current: MapView) => MapView) => {
    latest.current = update(latest.current)
    if (frame.current) return
    frame.current = requestAnimationFrame(() => {
      frame.current = 0
      setView(latest.current)
    })
  }

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  // Fit the view to the box: centred on the focus at first, then on every resize.
  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const fit = () => {
      const aspect = aspectOfBox(svg)
      if (aspect === undefined) return
      const width = svg.getBoundingClientRect().width
      setBoxWidth(width)
      const next = hasOpened.current
        ? fitView(latest.current, aspect)
        : openingView(aspect, focusRef.current, width)
      hasOpened.current = true
      latest.current = next
      setView(next)
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(svg)
    return () => observer.disconnect()
  }, [svgRef])

  const boxOf = () => svgRef.current?.getBoundingClientRect()

  /** A pointer's spot inside the map's box, in pixels. */
  const pixelOf = (event: { clientX: number; clientY: number }): Pixel => {
    const box = boxOf()
    return { x: event.clientX - (box?.left ?? 0), y: event.clientY - (box?.top ?? 0) }
  }

  // React's onWheel is passive, so the page would scroll; listen natively instead.
  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const box = svg.getBoundingClientRect()
      latest.current = zoomAt(latest.current, WHEEL_STEP ** -event.deltaY, {
        x: latest.current.x + ((event.clientX - box.left) / box.width) * latest.current.width,
        y: latest.current.y + ((event.clientY - box.top) / box.height) * latest.current.height,
      })
      setView(latest.current)
    }
    svg.addEventListener('wheel', onWheel, { passive: false })
    return () => svg.removeEventListener('wheel', onWheel)
  }, [svgRef])

  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    if (presses.current.size === 0) moved.current = false
    const at = pixelOf(event)
    presses.current.set(event.pointerId, { start: at, last: at })
    // A second finger makes it a pinch: never a tap on what lies under them.
    if (presses.current.size > 1) {
      moved.current = true
      for (const [id] of presses.current) captureSafely(event.currentTarget, id)
    }
  }

  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const press = presses.current.get(event.pointerId)
    if (!press) return
    const at = pixelOf(event)
    const others = [...presses.current.entries()].filter(([id]) => id !== event.pointerId)
    const partner = others[0]?.[1]
    if (partner) {
      const box = boxOf()
      const before = press.last
      press.last = at
      if (!box) return
      change((v) => pinchBy(v, [before, partner.last], [at, partner.last], box))
      return
    }
    const threshold = event.pointerType === 'mouse' ? DRAG_THRESHOLD.mouse : DRAG_THRESHOLD.touch
    const travelled = Math.hypot(at.x - press.start.x, at.y - press.start.y)
    if (!moved.current && travelled < threshold) return
    if (!moved.current) captureSafely(event.currentTarget, event.pointerId)
    moved.current = true
    const width = boxOf()?.width ?? 1
    const dx = at.x - press.last.x
    const dy = at.y - press.last.y
    press.last = at
    change((v) => panBy(v, (dx * v.width) / width, (dy * v.width) / width))
  }

  const onPointerUp = (event: PointerEvent<SVGSVGElement>) => {
    presses.current.delete(event.pointerId)
    if (presses.current.size === 0) justDragged.current = moved.current
  }

  /** Swallows the click that ends a drag or pinch, so moving the map never picks a port. */
  const onClickCapture = (event: { stopPropagation: () => void }) => {
    if (!justDragged.current) return
    event.stopPropagation()
    justDragged.current = false
  }

  const zoomBy = (factor: number) => change((v) => zoomCentre(v, factor))

  return {
    view,
    isZoomed: zoomOf(view) > 1.001,
    /** Map units per screen pixel, so touch targets can keep a finger's size at any zoom. */
    unitsPerPixel: view.width / Math.max(1, boxWidth),
    zoomIn: () => zoomBy(BUTTON_STEP),
    zoomOut: () => zoomBy(1 / BUTTON_STEP),
    recenter: () => change((current) => openingView(current.width / current.height, focus, boxWidth)),
    reset: () => change((current) => fullView(current.width / current.height)),
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: onPointerUp,
      onClickCapture,
    },
  }
}

/** Keeps the gesture's pointers on the map even when a finger slides over a port or the HUD. */
const captureSafely = (element: Element, pointerId: number) => {
  try {
    element.setPointerCapture(pointerId)
  } catch {
    // The pointer is already gone (lifted between events); nothing to hold.
  }
}
