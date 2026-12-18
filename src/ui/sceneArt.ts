import { preloadQuay } from './quayArt.ts'
import { useEffect, useState } from 'react'
import type { PortId } from '../data/ports.ts'
import { artPortOf } from './sceneStandIns.ts'

/** The two painted views each port has: the harbour seen from the quay and its tavern hall. */
export type SceneKind = 'port' | 'tavern'

const LOADERS = {
  port: import.meta.glob<string>('./portScenes/*.svg', { query: '?raw', import: 'default' }),
  tavern: import.meta.glob<string>('./tavernScenes/*.svg', { query: '?raw', import: 'default' }),
} as const satisfies Record<SceneKind, Record<string, () => Promise<string>>>

const FOLDERS = {
  port: 'portScenes',
  tavern: 'tavernScenes',
} as const satisfies Record<SceneKind, string>

const keyOf = (kind: SceneKind, portId: PortId) => `${kind}:${artPortOf(portId)}`

const loaded = new Map<string, string>()
const pending = new Map<string, Promise<string | undefined>>()

/**
 * Fetches a port's picture once; later calls share the same download. Each picture is its own
 * file, so the game only downloads the ports the player actually reaches.
 */
export const loadSceneArt = (kind: SceneKind, portId: PortId): Promise<string | undefined> => {
  const key = keyOf(kind, portId)
  const ready = loaded.get(key)
  if (ready) return Promise.resolve(ready)
  const waiting = pending.get(key)
  if (waiting) return waiting
  const load = LOADERS[kind][`./${FOLDERS[kind]}/${artPortOf(portId)}.svg`]
  if (!load) return Promise.resolve(undefined)
  const request = load().then(
    (svg) => {
      loaded.set(key, svg)
      pending.delete(key)
      return svg
    },
    () => {
      // A dropped connection: forget the try, so the next visit asks again.
      pending.delete(key)
      return undefined
    },
  )
  pending.set(key, request)
  return request
}

const whenIdle = (work: () => void): (() => void) => {
  if (typeof requestIdleCallback === 'function') {
    const id = requestIdleCallback(work, { timeout: 2000 })
    return () => cancelIdleCallback(id)
  }
  const id = setTimeout(work, 300)
  return () => clearTimeout(id)
}

/**
 * Starts fetching a port's harbour and tavern while the player is still on the map,
 * so they are there by the time the ship docks.
 */
export const usePrefetchScenes = (portId: PortId | undefined): void => {
  useEffect(() => {
    if (!portId) return
    return whenIdle(() => {
      preloadQuay(portId)
      void loadSceneArt('tavern', portId)
    })
  }, [portId])
}

/** The port's picture, or undefined while it is still on its way. */
export const useSceneArt = (kind: SceneKind, portId: PortId): string | undefined => {
  const key = keyOf(kind, portId)
  const [fetched, setFetched] = useState<{ key: string; svg: string } | undefined>(undefined)
  useEffect(() => {
    if (loaded.has(key)) return
    let isLive = true
    void loadSceneArt(kind, portId).then((svg) => {
      if (isLive && svg) setFetched({ key, svg })
    })
    return () => {
      isLive = false
    }
  }, [kind, portId, key])
  return loaded.get(key) ?? (fetched?.key === key ? fetched.svg : undefined)
}
