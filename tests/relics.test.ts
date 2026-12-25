import { describe, expect, it } from 'vitest'
import { RELIC_IDS, RELIC_TASTE, RELICS, type Relic, type RelicId } from '../src/data/relics.ts'
import * as career from '../src/engine/career.ts'
import { createGame } from '../src/state/game.ts'
import { OPEN_PORT_IDS } from '../src/data/ports.ts'
import { bestRelicPort, relicPrice } from '../src/engine/relics.ts'
import { sellRelicHere, withRelic } from '../src/state/treasure.ts'
import { relicEffect } from '../src/ui/treasure/treasureText.ts'

const plain = career.createCareer()
const having = (...relics: RelicId[]) => ({ ...plain, relics })

/** Every figure a captain's skills and relics can change. */
const figures = (of: career.Career) => {
  const prowess = career.prowessOf(of)
  return {
    speed: career.speedFactor(of),
    ocean: career.oceanSpeedFactorOf(of),
    night: career.nightSpeedFactorOf(of),
    haggle: career.haggleOf(of),
    deal: career.dealOf(of),
    wages: career.wageFactorOf(of),
    sight: career.lookoutFactorOf(of),
    storm: career.stormFactorOf(of),
    sickness: career.sicknessFactorOf(of),
    yard: career.repairFactorOf(of),
    gunnery: prowess.gunnery,
    boarding: prowess.boarding,
    repair: prowess.repair,
    aim: prowess.deck?.aim ?? 0,
    dread: career.dreadOf(of),
  }
}

describe('relics', () => {
  it('each change something for the captain, and only what they say', () => {
    const before = figures(plain)
    for (const id of RELIC_IDS) {
      const after = figures(having(id))
      const changed = Object.keys(before).filter(
        (key) => before[key as keyof typeof before] !== after[key as keyof typeof after],
      )
      expect(changed, id).toHaveLength(Object.keys((RELICS[id] as Relic).powers).length)
    }
  })

  it('help the captain, never hinder', () => {
    const all = figures(having(...RELIC_IDS))
    const none = figures(plain)
    for (const cost of ['wages', 'storm', 'sickness', 'yard', 'dread'] as const)
      expect(all[cost]).toBeLessThan(none[cost])
    for (const gain of [
      'speed',
      'ocean',
      'night',
      'haggle',
      'deal',
      'sight',
      'boarding',
      'gunnery',
      'repair',
      'aim',
    ] as const)
      expect(all[gain]).toBeGreaterThan(none[gain])
  })

  it('the ring moves prices by exactly what it says', () => {
    expect(career.haggleOf(having('ring'))).toBeCloseTo(RELICS.ring.powers.haggle)
    expect(career.dealOf(having('ring'))).toBeCloseTo(RELICS.ring.powers.deal)
  })

  it('a compass speeds the ship up at once, and is found only once', () => {
    const game = createGame(3)
    const found = withRelic(game, 'compass')
    expect(found.shipSpeed).toBeGreaterThan(game.shipSpeed)
    const again = withRelic(found, 'compass')
    expect(again.career).toEqual(found.career)
    expect(again.spareRelics).toEqual(['compass'])
  })

  it('sells only the spare one, at the price of the port', () => {
    const one = withRelic(createGame(3), 'compass')
    expect(sellRelicHere(one, 'compass')).toEqual({ ok: false, error: 'no-spare' })
    const two = withRelic(one, 'compass')
    const sold = sellRelicHere(two, 'compass')
    if (!sold.ok) throw new Error(sold.error)
    expect(sold.price).toBe(relicPrice('compass', 'lisbon'))
    expect(sold.state.player.gold).toBe(two.player.gold + sold.price)
    expect(sold.state.spareRelics).toEqual([])
    expect(sold.state.career.relics).toEqual(['compass'])
    const atSea = { ...two, location: { kind: 'sea' as const, at: { lat: 38, lon: -12 } } }
    expect(sellRelicHere(atSea, 'compass')).toEqual({ ok: false, error: 'at-sea' })
  })

  it('fetch a different price in different ports, dear in all of them', () => {
    for (const id of RELIC_IDS) {
      const prices = OPEN_PORT_IDS.map((portId) => relicPrice(id, portId))
      expect(new Set(prices).size).toBeGreaterThan(15)
      expect(Math.min(...prices)).toBeGreaterThanOrEqual(RELICS[id].value * RELIC_TASTE.min - 50)
      expect(Math.max(...prices)).toBeLessThanOrEqual(RELICS[id].value * RELIC_TASTE.max + 50)
      expect(bestRelicPort(id, OPEN_PORT_IDS)?.price).toBe(Math.max(...prices))
    }
    expect(bestRelicPort('ring', [])).toBeUndefined()
  })

  it('say what they do in figures', () => {
    for (const id of RELIC_IDS) expect(relicEffect(id)).toMatch(/\d+%/)
    expect(RELIC_IDS.map(relicEffect).join()).not.toMatch(/[{}]|undefined/)
  })
})
