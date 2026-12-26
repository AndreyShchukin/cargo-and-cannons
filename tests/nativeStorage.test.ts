import { describe, expect, it } from 'vitest'
import { openNativeStorage, type NativeStore } from '../src/platform/nativeStorage.ts'
import { createGame } from '../src/state/game.ts'
import { readSave, saveGame, SAVE_KEY } from '../src/state/save.ts'

/** The phone's store as a plain map; `isFull` makes it refuse to write. */
const phone = (records: Record<string, string> = {}) => {
  const kept = new Map(Object.entries(records))
  const state = { isFull: false, writes: 0 }
  const store: NativeStore = {
    keys: async () => ({ keys: [...kept.keys()] }),
    get: async ({ key }) => ({ value: kept.get(key) ?? null }),
    set: async ({ key, value }) => {
      state.writes++
      if (state.isFull) throw new Error('full')
      kept.set(key, value)
    },
    remove: async ({ key }) => {
      kept.delete(key)
    },
  }
  return { store, kept, state }
}

const browser = (records: Record<string, string>) => {
  const kept = new Map(Object.entries(records))
  return {
    kept,
    getItem: (key: string) => kept.get(key) ?? null,
    removeItem: (key: string) => void kept.delete(key),
  }
}

const settled = () => new Promise((done) => setTimeout(done, 0))

describe("the app's own storage", () => {
  it('gives back a game saved in an earlier run', async () => {
    const { store } = phone()
    const game = createGame(7)
    expect(saveGame(await openNativeStorage(store), game)).toBe(true)
    await settled()
    expect(readSave(await openNativeStorage(store)).game).toEqual(game)
  })

  it('shows a record at once, before the phone has written it', async () => {
    const storage = await openNativeStorage(phone().store)
    storage.setItem('a', '1')
    expect(storage.getItem('a')).toBe('1')
    storage.removeItem('a')
    expect(storage.getItem('a')).toBeNull()
  })

  it('writes only the newest of the values that pile up', async () => {
    const { store, kept, state } = phone()
    const storage = await openNativeStorage(store)
    for (const value of ['1', '2', '3', '4']) storage.setItem('a', value)
    await settled()
    expect(kept.get('a')).toBe('4')
    expect(state.writes).toBe(2)
  })

  it('warns on the next save when the phone refused one, and recovers', async () => {
    const { store, state } = phone()
    const storage = await openNativeStorage(store)
    state.isFull = true
    storage.setItem('a', '1')
    await settled()
    expect(storage.getItem('a')).toBeNull()
    expect(() => storage.setItem('a', '2')).toThrow()
    await settled()
    state.isFull = false
    expect(() => storage.setItem('a', '3')).toThrow()
    await settled()
    storage.setItem('a', '4')
    expect(storage.getItem('a')).toBe('4')
  })

  it("moves a trial game over from the browser's storage once", async () => {
    const { store, kept } = phone()
    const old = browser({ [SAVE_KEY]: 'old game', other: 'stays' })
    const from = { storage: old, keys: [SAVE_KEY] }
    expect((await openNativeStorage(store, from)).getItem(SAVE_KEY)).toBe('old game')
    expect(kept.get(SAVE_KEY)).toBe('old game')
    expect([...old.kept.keys()]).toEqual(['other'])
  })

  it('never puts an old trial game over a newer one', async () => {
    const { store } = phone({ [SAVE_KEY]: 'new game' })
    const old = browser({ [SAVE_KEY]: 'old game' })
    const storage = await openNativeStorage(store, { storage: old, keys: [SAVE_KEY] })
    expect(storage.getItem(SAVE_KEY)).toBe('new game')
  })
})
