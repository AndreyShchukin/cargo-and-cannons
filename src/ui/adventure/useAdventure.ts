import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { isAway, onAwayChange } from '../../platform/app.ts'

/** The clockwork of a live 3D adventure: steady steps, one drawing per screen frame, pauses. */

/** What draws the adventure: made once the 3D code has come. */
export type AdventureStage<Run> = {
  render: (frame: { run: Run; width: number; height: number; ratio: number }) => void
  dispose: () => void
}

export type StageMaker<Run> = (
  gl: HTMLCanvasElement,
  overlay: HTMLCanvasElement,
) => AdventureStage<Run>

type Timed = { time: number; end?: string }

export type AdventureOptions<Run extends Timed> = {
  start: () => Run
  /** One step of the game under the player's hands. */
  step: (run: Run, dt: number) => Run
  load: () => Promise<StageMaker<Run>>
  /** Heard after each step. */
  onStep?: (before: Run, after: Run) => void
  /** Seconds the last moment plays out before the card comes up. */
  finale: (run: Run) => number
  onFinish: (run: Run) => void
}

export type Readiness = 'loading' | 'ready' | 'failed'

export type Adventure<Run> = {
  glRef: RefObject<HTMLCanvasElement | null>
  overlayRef: RefObject<HTMLCanvasElement | null>
  /** The run as the panels show it, refreshed a few times a second. */
  run: Run
  ready: Readiness
  isPaused: boolean
  isStarted: boolean
  /** Starts, goes on or stops for a while. */
  setPaused: (value: boolean) => void
}

const STEP = 1 / 60
/** A frame that took longer than this (a hidden tab, a stall) is not caught up. */
const MAX_FRAME = 0.1
const PANEL_MS = 100

export const useAdventure = <Run extends Timed>(options: AdventureOptions<Run>): Adventure<Run> => {
  const glRef = useRef<HTMLCanvasElement>(null)
  const overlayRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<AdventureStage<Run> | undefined>(undefined)
  const [run, setRun] = useState(options.start)
  const runRef = useRef(run)
  const [ready, setReady] = useState<Readiness>('loading')
  const [isPaused, setPausedState] = useState(true)
  const [isStarted, setStarted] = useState(false)
  const pausedRef = useRef(true)
  const optionsRef = useRef(options)
  useEffect(() => {
    optionsRef.current = options
  })

  const setPaused = useCallback((value: boolean) => {
    pausedRef.current = value
    setPausedState(value)
    if (!value) setStarted(true)
  }, [])

  useEffect(() => {
    let cancelled = false
    let made: AdventureStage<Run> | undefined
    optionsRef.current
      .load()
      .then((make) => {
        const gl = glRef.current
        const overlay = overlayRef.current
        if (cancelled || !gl || !overlay) return
        made = make(gl, overlay)
        stageRef.current = made
        setReady('ready')
      })
      .catch(() => {
        if (!cancelled) setReady('failed')
      })
    return () => {
      cancelled = true
      stageRef.current = undefined
      made?.dispose()
    }
  }, [])

  useEffect(() => {
    let frame = 0
    let last = performance.now()
    let carry = 0
    let lastPanel = 0
    let endedAt: number | undefined
    const tick = (now: number) => {
      const { step, onStep, finale, onFinish } = optionsRef.current
      if (!pausedRef.current) carry += Math.min(MAX_FRAME, (now - last) / 1000)
      last = now
      let current = runRef.current
      while (carry >= STEP) {
        carry -= STEP
        const before = current
        current = step(before, STEP)
        onStep?.(before, current)
        if (current.end) endedAt ??= current.time
      }
      runRef.current = current
      const gl = glRef.current
      if (stageRef.current && gl)
        stageRef.current.render({
          run: current,
          width: gl.clientWidth,
          height: gl.clientHeight,
          ratio: Math.min(1.75, window.devicePixelRatio || 1),
        })
      if (now - lastPanel > PANEL_MS) {
        lastPanel = now
        setRun(current)
      }
      if (endedAt !== undefined && current.time - endedAt >= finale(current)) {
        onFinish(current)
        return
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [])

  // A tab put away stops the game rather than letting it run on unseen.
  useEffect(() => {
    const onHide = () => {
      if (document.hidden || isAway()) setPaused(true)
    }
    document.addEventListener('visibilitychange', onHide)
    const stopWatching = onAwayChange(onHide)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      stopWatching()
    }
  }, [setPaused])

  return { glRef, overlayRef, run, ready, isPaused, isStarted, setPaused }
}
