import { useEffect } from 'react'
import { ambience, type AmbienceFile } from './ambience.ts'
import { music, type Mood } from './music.ts'

/** What each place in the game sounds like: its background, and the tunes played there. */
export const SCENES = {
  cabin: { ambience: 'sea', volume: 0.5, mood: 'port' },
  sea: { ambience: 'sea', volume: 1, mood: 'sea' },
  quay: { ambience: 'quay', volume: 1, mood: 'port' },
  market: { ambience: 'market', volume: 1, mood: 'port' },
  tavern: { ambience: 'tavern', volume: 1, mood: 'tavern' },
  bank: { ambience: 'bank', volume: 1, mood: 'port' },
  workshops: { ambience: 'workshops', volume: 1, mood: 'port' },
  shipyard: { ambience: 'shipyard', volume: 1, mood: 'port' },
  /** The band plays on, but low: the guns have the word. */
  battle: { ambience: 'sea', volume: 1, mood: 'sea', quietMusic: true },
} as const satisfies Record<
  string,
  { ambience: AmbienceFile; volume: number; mood: Mood; quietMusic?: boolean }
>

export type SceneId = keyof typeof SCENES

/** Screens lie over one another: what is heard belongs to the topmost one that is open. */
const LAYERS = ['battle', 'port', 'ground'] as const

export type Layer = (typeof LAYERS)[number]

const open = new Map<Layer, SceneId>()

/** The scene heard while these screens are open. */
export const sceneHeard = (screens: ReadonlyMap<Layer, SceneId>): SceneId | undefined => {
  const top = LAYERS.find((layer) => screens.has(layer))
  return top && screens.get(top)
}

const sound = () => {
  const id = sceneHeard(open)
  if (!id) return
  const scene: { ambience: AmbienceFile; volume: number; mood: Mood; quietMusic?: boolean } = SCENES[id]
  ambience.set(scene.ambience, scene.volume)
  music.setQuiet(scene.quietMusic === true)
  music.setMood(scene.mood)
}

/** While the screen is up, the game sounds like `scene`; closing it gives the word back to the one below. */
export const useSoundscape = (layer: Layer, scene: SceneId): void => {
  useEffect(() => {
    open.set(layer, scene)
    sound()
    return () => {
      open.delete(layer)
      // The next scene of the same screen comes in the same breath: do not start the one below for it.
      queueMicrotask(sound)
    }
  }, [layer, scene])
}
