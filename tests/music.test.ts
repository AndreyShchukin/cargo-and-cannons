import { describe, expect, it } from 'vitest'
import { MUTE_KEY, pickTrack, readMuted, TRACKS } from '../src/audio/music.ts'

describe('background music', () => {
  it('plays calm tunes in port and dances at sea', () => {
    for (let i = 0; i < 20; i++) {
      expect(pickTrack('port', undefined, () => i / 20).mood).toBe('port')
      expect(pickTrack('sea', undefined, () => i / 20).mood).toBe('sea')
    }
  })

  it('never plays the same tune twice in a row', () => {
    for (const track of TRACKS) {
      for (let i = 0; i < 10; i++) {
        expect(pickTrack(track.mood, track.file, () => i / 10).file).not.toBe(track.file)
      }
    }
  })

  it('remembers the mute choice', () => {
    const store = new Map<string, string>()
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
    }
    expect(readMuted(storage)).toBe(false)
    store.set(MUTE_KEY, '1')
    expect(readMuted(storage)).toBe(true)
    expect(readMuted(undefined)).toBe(false)
  })
})
