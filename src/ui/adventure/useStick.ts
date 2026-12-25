import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import type { Push } from '../../engine/roam.ts'
import { KEYS_DOWN, KEYS_LEFT, KEYS_RIGHT, KEYS_UP } from '../battle/helmsman.ts'

/** A thumb stick that appears where the finger lands, and the arrow keys or WASD beside it. */

/** Pixels from the middle of the stick to a full push. */
export const STICK_REACH = 52
/** A shake of the finger smaller than this moves nobody. */
const DEAD_ZONE = 0.16

export type Stick = {
  /** Where it was put down and where the thumb is, in pixels of the screen. */
  shown: { x: number; y: number; dx: number; dy: number } | undefined
  push: () => Push
  handlers: {
    onPointerDown: (event: PointerEvent<HTMLElement>) => void
    onPointerMove: (event: PointerEvent<HTMLElement>) => void
    onPointerUp: (event: PointerEvent<HTMLElement>) => void
    onPointerCancel: (event: PointerEvent<HTMLElement>) => void
  }
}

const WAYS = [
  { keys: KEYS_LEFT, x: -1, y: 0 },
  { keys: KEYS_RIGHT, x: 1, y: 0 },
  { keys: KEYS_UP, x: 0, y: -1 },
  { keys: KEYS_DOWN, x: 0, y: 1 },
] as const

export const useStick = (): Stick => {
  const [shown, setShown] = useState<Stick['shown']>(undefined)
  const finger = useRef<{ id: number; x: number; y: number } | undefined>(undefined)
  const thumb = useRef<Push>({ x: 0, y: 0 })
  const held = useRef(new Set<number>())

  useEffect(() => {
    const wayOf = (key: string) =>
      WAYS.findIndex(({ keys }) => (keys as readonly string[]).includes(key))
    const down = (event: KeyboardEvent) => {
      const way = wayOf(event.key)
      if (way < 0) return
      held.current.add(way)
      event.preventDefault()
    }
    const up = ({ key }: KeyboardEvent) => held.current.delete(wayOf(key))
    const letGo = () => held.current.clear()
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', letGo)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', letGo)
    }
  }, [])

  const push = useCallback((): Push => {
    if (finger.current) return thumb.current
    const x = [...held.current].reduce((sum, way) => sum + (WAYS[way]?.x ?? 0), 0)
    const y = [...held.current].reduce((sum, way) => sum + (WAYS[way]?.y ?? 0), 0)
    return { x, y }
  }, [])

  const handlers = useMemo((): Stick['handlers'] => {
    const release = ({ pointerId }: PointerEvent<HTMLElement>) => {
      if (finger.current?.id !== pointerId) return
      finger.current = undefined
      thumb.current = { x: 0, y: 0 }
      setShown(undefined)
    }
    return {
      onPointerDown: (event) => {
        if (finger.current) return
        event.currentTarget.setPointerCapture(event.pointerId)
        finger.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
        thumb.current = { x: 0, y: 0 }
        setShown({ x: event.clientX, y: event.clientY, dx: 0, dy: 0 })
      },
      onPointerMove: (event) => {
        const from = finger.current
        if (from?.id !== event.pointerId) return
        const x = event.clientX - from.x
        const y = event.clientY - from.y
        const off = Math.hypot(x, y) || 1
        const strength = Math.min(1, off / STICK_REACH)
        const [dx, dy] = [(x / off) * strength, (y / off) * strength]
        thumb.current = strength < DEAD_ZONE ? { x: 0, y: 0 } : { x: dx, y: dy }
        setShown({ x: from.x, y: from.y, dx: dx * STICK_REACH, dy: dy * STICK_REACH })
      },
      onPointerUp: release,
      onPointerCancel: release,
    }
  }, [])

  return { shown, push, handlers }
}
