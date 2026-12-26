import type { SaveStorage } from '../state/save.ts'

/** The phone's own store for small records (Capacitor Preferences). */
export type NativeStore = {
  keys: () => Promise<{ keys: string[] }>
  get: (options: { key: string }) => Promise<{ value: string | null }>
  set: (options: { key: string; value: string }) => Promise<void>
  remove: (options: { key: string }) => Promise<void>
}

type OldStorage = Pick<Storage, 'getItem' | 'removeItem'>

/**
 * The phone's store, read whole at the start so the game can use it at once,
 * as it does the browser's. Writes go out behind the game's back, one at a
 * time, the newest value of a record replacing one still waiting. A write
 * the phone refused makes the next `setItem` throw, so the player is warned.
 */
export const openNativeStorage = async (
  store: NativeStore,
  /** Where the first trial of the app kept these records: they move over once. */
  old?: { storage: OldStorage; keys: readonly string[] },
): Promise<SaveStorage> => {
  const stored = new Map<string, string>()
  const { keys } = await store.keys()
  for (const key of keys) {
    const { value } = await store.get({ key })
    if (value !== null) stored.set(key, value)
  }
  for (const key of old?.keys ?? []) {
    const value = stored.has(key) ? null : (old?.storage.getItem(key) ?? null)
    if (value === null) continue
    await store.set({ key, value })
    stored.set(key, value)
    old?.storage.removeItem(key)
  }

  /** Records on their way to the phone; undefined for one being removed. */
  const waiting = new Map<string, string | undefined>()
  let isWriting = false
  let hasFailed = false

  const write = async () => {
    if (isWriting) return
    isWriting = true
    for (let next = waiting.entries().next(); !next.done; next = waiting.entries().next()) {
      const [key, value] = next.value
      try {
        if (value === undefined) await store.remove({ key })
        else await store.set({ key, value })
        if (value === undefined) stored.delete(key)
        else stored.set(key, value)
        hasFailed = false
      } catch {
        hasFailed = true
      }
      // Something newer may have come meanwhile; that one is written next.
      if (waiting.get(key) === value) waiting.delete(key)
    }
    isWriting = false
  }

  return {
    getItem: (key) => (waiting.has(key) ? waiting.get(key) : stored.get(key)) ?? null,
    setItem: (key, value) => {
      const hadFailed = hasFailed
      hasFailed = false
      waiting.set(key, value)
      void write()
      if (hadFailed) throw new Error('The phone did not keep the last record')
    },
    removeItem: (key) => {
      waiting.set(key, undefined)
      void write()
    },
  }
}
