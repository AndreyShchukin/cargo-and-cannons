import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import {
  FULL_VIEW,
  bufferedCamera,
  canReuseSheet,
  resizeCamera,
  sheetTransform,
  fullView,
  openingView,
  moveCamera,
  sheetStyle,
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
/** Quiet time after the last wheel step before the chart is redrawn at its new scale. */
const WHEEL_SETTLE_MS = 180
/** How far a wheel turn may magnify the painted chart before it must be redrawn. */
const WHEEL_MAX_STRETCH = 3
const BUTTON_STEP = 1.5

type Pixel = { x: number; y: number }

type Press = { start: Pixel; last: Pixel }

/**
 * Wheel and button zoom, drag to pan, pinch with two fingers, and a way to
 * tell a drag from a tap. The view keeps the shape of the map's box on
 * screen, and first opens centred on `focus`. Moves are gathered and drawn
 * once per frame, however many touch events a phone sends.
 */
export const useMapView = (viewportRef: RefObject<HTMLDivElement | null>, focus: MapPoint) => {
  const [camera, setCamera] = useState({ view: FULL_VIEW, sheet: FULL_VIEW })
  const { view, sheet } = camera
  const layerRef = useRef<HTMLDivElement>(null)
  const painted = useRef(camera)
  const box = useRef({ left: 0, top: 0, width: 0, height: 0 })
  /** The newest view, ahead of React while a frame is pending. */
  const latest = useRef<MapView>(FULL_VIEW)
  const frame = useRef(0)
  const presses = useRef(new Map<number, Press>())
  /** Set once the current gesture has moved the map; its closing click is swallowed. */
  const moved = useRef(false)
  const justDragged = useRef(false)
  const focusRef = useRef(focus)
  const pinch = useRef<{ view: MapView; start: [Pixel, Pixel] } | undefined>(undefined)
  /** Set while wheel steps keep coming: the chart is stretched, not redrawn, until they stop. */
  const wheeling = useRef(false)
  const wheelTimer = useRef(0)
  const [boxWidth, setBoxWidth] = useState(1)

  // A gesture only moves the shared layer. React owns the raster, labels and hit targets
  // and updates them at sheet boundaries and on release, including after a cancelled touch.
  const draw = useCallback(() => {
    frame.current = 0
    const layer = layerRef.current
    if (!layer) return
    const next = latest.current
    const current = painted.current
    const moving = (presses.current.size > 0 && moved.current) || wheeling.current
    layer.toggleAttribute('data-moving', moving)
    // A wheel turn is short and redrawn as soon as it rests, so it may stretch the picture further.
    if (moving && canReuseSheet(current, next, wheeling.current ? WHEEL_MAX_STRETCH : undefined)) {
      layer.style.transform = sheetTransform(current, next)
      return
    }
    const fresh = moving
      ? bufferedCamera(next, box.current.width)
      : moveCamera(current, next, box.current.width)
    // A round trip can end on the original view, with the last temporary transform still set.
    layer.style.transform = sheetTransform(fresh, next)
    if (fresh !== current) {
      painted.current = fresh
      // Swap both viewBoxes and the offset before the browser paints their new edges.
      flushSync(() => setCamera(fresh))
    }
  }, [])

  const change = useCallback((update: (current: MapView) => MapView) => {
    latest.current = update(latest.current)
    if (!frame.current) frame.current = requestAnimationFrame(draw)
  }, [draw])

  useLayoutEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    const fit = () => {
      const rect = viewport.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      const previous = box.current
      const { width, height, left, top } = rect
      box.current = { width, height, left, top }
      if (previous.width === width && previous.height === height) return
      setBoxWidth(width)
      const fresh = previous.width
        ? resizeCamera(painted.current, latest.current, previous.width, rect)
        : bufferedCamera(openingView(width / height, focusRef.current, width), width)
      latest.current = fresh.view
      painted.current = fresh
      setCamera(fresh)
      if (pinch.current) {
        const [a, b] = presses.current.values()
        if (a && b) pinch.current = { view: fresh.view, start: [a.last, b.last] }
      }
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(viewport)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame.current)
      frame.current = 0
    }
  }, [viewportRef])

  /** A pointer's spot inside the map's box, in pixels. */
  const pixelOf = (event: PointerEvent<SVGSVGElement>): Pixel => {
    const { left, top } = box.current
    return { x: event.clientX - left, y: event.clientY - top }
  }

  // React's onWheel is passive, so the page would scroll; listen natively instead.
  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    const onWheel = (event: WheelEvent) => {
      if (event.target instanceof Element && event.target.closest('.chart-controls')) return
      event.preventDefault()
      const { left, top, width, height } = viewport.getBoundingClientRect()
      if (!width || !height) return
      // A wheel turn sends many small steps. Treat them as one gesture and draw the
      // chart afresh once, when the wheel rests, instead of at every step.
      wheeling.current = true
      window.clearTimeout(wheelTimer.current)
      wheelTimer.current = window.setTimeout(() => {
        wheeling.current = false
        change((v) => v)
      }, WHEEL_SETTLE_MS)
      change((v) => zoomAt(v, WHEEL_STEP ** -event.deltaY, {
        x: v.x + ((event.clientX - left) / width) * v.width,
        y: v.y + ((event.clientY - top) / height) * v.height,
      }))
    }
    viewport.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      viewport.removeEventListener('wheel', onWheel)
      window.clearTimeout(wheelTimer.current)
    }
  }, [viewportRef, change])

  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    if (presses.current.size >= 2) return
    if (presses.current.size === 0) {
      moved.current = false
      justDragged.current = false
      // The viewport stays fixed while the two SVG layers move underneath the gesture.
      const rect = viewportRef.current?.getBoundingClientRect()
      if (rect) box.current = { ...box.current, left: rect.left, top: rect.top }
    }
    const at = pixelOf(event)
    presses.current.set(event.pointerId, { start: at, last: at })
    // A second finger makes it a pinch: never a tap on what lies under them.
    const [a, b] = presses.current.values()
    if (a && b) {
      pinch.current = { view: latest.current, start: [a.last, b.last] }
      moved.current = true
      for (const [id] of presses.current) captureSafely(event.currentTarget, id)
    }
  }

  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const press = presses.current.get(event.pointerId)
    if (!press) return
    const at = pixelOf(event)
    const gesture = pinch.current
    if (gesture) {
      press.last = at
      const [a, b] = presses.current.values()
      // Both fingers use the same starting camera, even if the browser sends one first.
      if (a && b) change(() => pinchBy(gesture.view, gesture.start, [a.last, b.last], box.current))
      return
    }
    const threshold = event.pointerType === 'mouse' ? DRAG_THRESHOLD.mouse : DRAG_THRESHOLD.touch
    const travelled = Math.hypot(at.x - press.start.x, at.y - press.start.y)
    if (!moved.current && travelled < threshold) return
    if (!moved.current) captureSafely(event.currentTarget, event.pointerId)
    moved.current = true
    const { width } = box.current
    const dx = at.x - press.last.x
    const dy = at.y - press.last.y
    press.last = at
    change((v) => panBy(v, (dx * v.width) / width, (dy * v.width) / width))
  }

  const onPointerUp = (event: PointerEvent<SVGSVGElement>) => {
    if (!presses.current.delete(event.pointerId)) return
    pinch.current = undefined
    if (presses.current.size === 0) {
      justDragged.current = moved.current
      if (moved.current) change((v) => v)
    }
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
    sheet,
    layerRef,
    layerStyle: sheetStyle(camera),
    currentView: () => latest.current,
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
