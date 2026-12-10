import { describe, expect, it } from 'vitest'
import { coinSound, MUTE_KEY, pickTrack, readMuted, TRACKS } from '../src/audio/music.ts'
import { coinsHeard } from '../src/ui/useGame.ts'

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

  it('pours a purse for big sums and clinks a few coins for small ones', () => {
    expect(coinSound(40)).toBe('coins-few')
    expect(coinSound(-120)).toBe('coins-few')
    expect(coinSound(500)).toBe('coins-many')
    expect(coinSound(-2000)).toBe('coins-many')
  })

  it('clinks for deals and arrival pay, not for daily wages', () => {
    expect(coinsHeard('Ринок: купівля', -300, [])).toBe(-300)
    expect(coinsHeard('Щоденні витрати', -12, [])).toBe(0)
    expect(coinsHeard('Щоденні витрати', 140, [['Доручення: винагорода', 150]])).toBe(150)
    expect(coinsHeard('Щоденні витрати', 50, [['Конвої', 60]])).toBe(0)
  })
})
