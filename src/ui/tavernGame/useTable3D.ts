import { useEffect, useRef, useState, type RefObject } from 'react'
import type { TavernMatch } from '../../engine/games/tavernTable.ts'
import { rivalLook } from './rivalLooks.ts'
import type { RoomOptions, Stage } from './room3d.ts'

export const isCalm = (): boolean =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true

export type TableHandle<T> = {
  canvas: RefObject<HTMLCanvasElement | null>
  /** The table once its code has come and it is drawn. */
  table: T | undefined
  isBroken: boolean
}

/**
 * Sets up the picture of a match. The 3D code is fetched only when somebody
 * sits down to play. `open` must not change between renders.
 */
export const useTable3D = <T extends Stage>(
  match: TavernMatch,
  open: (canvas: HTMLCanvasElement, options: RoomOptions) => Promise<T>,
): TableHandle<T> => {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [table, setTable] = useState<T | undefined>(undefined)
  const [isBroken, setBroken] = useState(false)
  const [opening] = useState(() => ({ look: rivalLook(match.rival), stake: match.stake }))

  useEffect(() => {
    let cancelled = false
    let made: T | undefined
    const host = canvas.current
    if (!host) return
    open(host, { ...opening, isCalm: isCalm() })
      .then((stage) => {
        made = stage
        if (cancelled) stage.dispose()
        else setTable(stage)
      })
      .catch(() => {
        if (!cancelled) setBroken(true)
      })
    return () => {
      cancelled = true
      setTable(undefined)
      made?.dispose()
    }
  }, [open, opening])

  // The cards over the picture leave the board its room, also after the screen is turned.
  useEffect(() => {
    if (!table) return
    const host = canvas.current?.parentElement
    if (!host) return
    const measure = () => {
      const { height, width } = host.getBoundingClientRect()
      const [top, bottom] = [...host.querySelectorAll('[data-hud]')].map((each) =>
        each.getBoundingClientRect(),
      )
      if (!top || !bottom) return
      const isShort = width > height && height <= 500
      table.setInsets(
        isShort
          ? { top: 4, bottom: 4, left: bottom.right + 6, right: 12 }
          : { top: top.bottom + 4, bottom: height - bottom.top + 4, left: 4, right: 4 },
      )
    }
    measure()
    const watcher = new ResizeObserver(measure)
    watcher.observe(host)
    for (const each of host.querySelectorAll('[data-hud]')) watcher.observe(each)
    return () => watcher.disconnect()
  }, [table])

  return { canvas, table, isBroken }
}

/** Whether the time given to showing this table's last move has passed. A match just opened is at rest. */
export const useSettled = (table: object, showMs: () => number): boolean => {
  const [settled, setSettled] = useState<object>(table)
  const latest = useRef(showMs)
  useEffect(() => {
    latest.current = showMs
  })
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(table), latest.current())
    return () => window.clearTimeout(timer)
  }, [table])
  return settled === table
}
