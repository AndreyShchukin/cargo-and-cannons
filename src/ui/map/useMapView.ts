import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import {
  FULL_VIEW,
  bufferedCamera,
  canReuseSheet,
  covers,
  resizeCamera,
  sheetTransform,
  fullView,
  openingView,
  moveCamera,
  sheetStyle,
  zoomOf,
  panBy,
  pinchBy,
  zoomStep,
  snapToStage,
  type MapCamera,
  type MapView,
} from './mapView.ts'
import { preloadTiles } from './basemap.ts'
import type { MapPoint } from './projection.ts'

/** Pixels the pointer must travel before a press counts as a drag, not a click. */
const DRAG_THRESHOLD = { mouse: 4, touch: 10 }
/** Wheel travel (in pixels) that moves the chart one zoom stage. */
const WHEEL_NOTCH = 50
/** How long the chart glides from one zoom stage to the next. */
const STAGE_MS = 220
/** Longest wait for the next stage's tiles before the chart is redrawn anyway. */
const TILE_WAIT_MS = 600
/** Zooming out waits less: the old tiles stay under the new ones until they arrive. */
const OUT_TILE_WAIT_MS = 250
/** Wheel steps right after a stage are the same turn's tail, not a new one. */
const STAGE_REST_MS = 140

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
  useLayoutEffect(() => {
    focusRef.current = focus
  })
  const pinch = useRef<{ view: MapView; start: [Pixel, Pixel] } | undefined>(undefined)
  /** Set while the chart glides to the next zoom stage, and briefly after. */
  const stepping = useRef(false)
  const wheelTravel = useRef(0)
  const [boxWidth, setBoxWidth] = useState(1)

  // A gesture only moves the shared layer. React owns the raster, labels and hit targets
  // and updates them at sheet boundaries and on release, including after a cancelled touch.
  const draw = useCallback(() => {
    frame.current = 0
    const layer = layerRef.current
    if (!layer) return
    const next = latest.current
    const current = painted.current
    const moving = presses.current.size > 0 && moved.current
    layer.toggleAttribute('data-moving', moving)
    if (moving && canReuseSheet(current, next)) {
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
        ? resizeCamera(painted.current, latest.current, previous.width, rect, focusRef.current)
        : bufferedCamera(openingStage(width / height, focusRef.current, width), width)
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

  /**
   * Zoom one stage in (+1) or out (-1) around a spot on screen. Closer, the drawn chart
   * glides there as one picture while the finer tiles load; farther, the wider stage
   * appears at once. Either way the chart is redrawn once, at the new stage.
   */
  const stepZoom = useCallback((direction: 1 | -1, at?: Pixel) => {
    const layer = layerRef.current
    if (!layer || stepping.current || presses.current.size > 0) return
    const { width, height } = box.current
    if (!width || !height) return
    const from = latest.current
    const spot = at ?? { x: width / 2, y: height / 2 }
    const target = zoomStep(from, direction, {
      x: from.x + (spot.x / width) * from.width,
      y: from.y + (spot.y / height) * from.height,
    })
    if (target === from) return
    stepping.current = true
    latest.current = target
    const fresh = bufferedCamera(target, width)
    const pixelsPerUnit = (width / target.width) * Math.min(2, window.devicePixelRatio || 1)
    const tiles = preloadTiles(fresh.sheet, pixelsPerUnit)
    const wait = (ms: number) => new Promise((done) => window.setTimeout(done, ms))
    const glide = (camera: MapCamera) => {
      layer.toggleAttribute('data-moving', true)
      layer.style.transition = `transform ${STAGE_MS}ms ease-out`
      layer.style.transform = sheetTransform(camera, target)
    }
    const rest = () => window.setTimeout(() => (stepping.current = false), STAGE_REST_MS)

    if (covers(painted.current.sheet, target)) {
      // Zooming in: the painted chart already holds the next stage, so glide into it
      // and redraw it sharp once the glide and the finer tiles are both done.
      glide(painted.current)
      void Promise.all([wait(STAGE_MS), Promise.race([tiles, wait(TILE_WAIT_MS)])]).then(() => {
        if (layerRef.current === layer) {
          layer.style.transition = ''
          layer.style.transform = sheetTransform(fresh, target)
          layer.toggleAttribute('data-moving', false)
          painted.current = fresh
          flushSync(() => setCamera(fresh))
        }
        rest()
      })
      return
    }

    // Zooming out shows chart beyond the painted sheet. A glide out would ask Chrome to
    // show parts of the layer it has not painted yet, and they flash as the brown table
    // beneath. So the wider stage is drawn in one go, once its tiles are ready.
    void Promise.race([tiles, wait(OUT_TILE_WAIT_MS)]).then(() => {
      if (layerRef.current === layer) {
        layer.style.transition = ''
        layer.style.transform = sheetTransform(fresh, target)
        painted.current = fresh
        flushSync(() => setCamera(fresh))
      }
      rest()
    })
  }, [])

  // React's onWheel is passive, so the page would scroll; listen natively instead.
  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    const onWheel = (event: WheelEvent) => {
      if (event.target instanceof Element && event.target.closest('.chart-controls')) return
      event.preventDefault()
      // A turn of the wheel moves the chart by whole stages, never by the many small
      // steps a wheel or trackpad sends; steps during a stage belong to that stage.
      if (stepping.current) {
        wheelTravel.current = 0
        return
      }
      const lines = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 40 : 1
      wheelTravel.current += event.deltaY * lines
      if (Math.abs(wheelTravel.current) < WHEEL_NOTCH) return
      const direction = wheelTravel.current < 0 ? 1 : -1
      wheelTravel.current = 0
      const { left, top } = viewport.getBoundingClientRect()
      stepZoom(direction, { x: event.clientX - left, y: event.clientY - top })
    }
    viewport.addEventListener('wheel', onWheel, { passive: false })
    return () => viewport.removeEventListener('wheel', onWheel)
  }, [viewportRef, stepZoom])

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
    const pinched = pinch.current
    pinch.current = undefined
    // A pinch always ends on one of the few fixed zooms, around the fingers' middle.
    if (pinched) {
      const [other] = presses.current.values()
      const lifted = pixelOf(event)
      const middle = other ? { x: (other.last.x + lifted.x) / 2, y: (other.last.y + lifted.y) / 2 } : lifted
      const { width, height } = box.current
      change((current) =>
        snapToStage(current, {
          x: current.x + (middle.x / Math.max(1, width)) * current.width,
          y: current.y + (middle.y / Math.max(1, height)) * current.height,
        }),
      )
    }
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


  return {
    view,
    sheet,
    layerRef,
    layerStyle: sheetStyle(camera),
    currentView: () => latest.current,
    isZoomed: zoomOf(view) > 1.001,
    /** Map units per screen pixel, so touch targets can keep a finger's size at any zoom. */
    unitsPerPixel: view.width / Math.max(1, boxWidth),
    zoomIn: () => stepZoom(1),
    zoomOut: () => stepZoom(-1),
    recenter: () => change((current) => openingStage(current.width / current.height, focus, boxWidth)),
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

/** The opening chart, on the nearest of the fixed zoom stages. */
const openingStage = (aspect: number, centre: MapPoint, screenWidth: number) =>
  snapToStage(openingView(aspect, centre, screenWidth), centre)
