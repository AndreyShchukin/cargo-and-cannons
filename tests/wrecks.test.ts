import { describe, expect, it } from 'vitest'
import { GOODS } from '../src/data/goods.ts'
import { PORT_POSITIONS } from '../src/data/map.ts'
import { PICKUP_RANGE, WRECK_DAYS, WRECK_DISTANCE, WRECK_VALUE } from '../src/data/wrecks.ts'
import { rollSeaEvent } from '../src/engine/events.ts'
import { createRng } from '../src/engine/rng.ts'
import { isAtSea, seaGrid } from '../src/engine/seaGrid.ts'
import { distanceBetween } from '../src/engine/travel.ts'
import { fixAlong } from '../src/engine/voyage.ts'
import {
  afloatWrecks,
  isPassedBy,
  maybeSpawnWreck,
  rollWreckSpoils,
  spawnWreckNear,
  type Wreck,
} from '../src/engine/wrecks.ts'
import { createGame, sailDay, setCourse, toPort, type GameState } from '../src/state/game.ts'
import { loadGame, SAVE_KEY } from '../src/state/save.ts'

const worth = (wreck: { spoils: Wreck['spoils'] }): number =>
  wreck.spoils.gold +
  (wreck.spoils.goods ?? []).reduce(
    (sum, { goodId, quantity }) => sum + GOODS[goodId].basePrice * quantity,
    0,
  )

describe('what a wreck holds', () => {
  it('is a chest of ducats or goods, worth more in a merchantman than a boat', () => {
    const rng = createRng(7)
    for (const size of ['boat', 'merchant'] as const) {
      for (let i = 0; i < 200; i++) {
        const spoils = rollWreckSpoils(size, rng)
        const value = worth({ spoils })
        // goods are rounded to whole units, and a lot is never under 3
        expect(value).toBeGreaterThanOrEqual(WRECK_VALUE[size].min * 0.8)
        expect(value).toBeLessThanOrEqual(WRECK_VALUE[size].max * 1.2)
        expect(spoils.gold > 0 || (spoils.goods?.length ?? 0) > 0).toBe(true)
        expect(spoils.cargoTaken).toBe(false)
      }
    }
  })
})

describe('wreckage turning up', () => {
  const lisbonOffing = { lat: 38.6, lon: -10.2 }

  it('lies on open water in sight of the ship, and sinks within weeks', () => {
    const rng = createRng(3)
    const grid = seaGrid()
    let found = 0
    for (let i = 0; i < 40; i++) {
      const wreck = spawnWreckNear(lisbonOffing, 10, rng)
      if (!wreck) continue
      found++
      expect(isAtSea(grid, wreck.at)).toBe(true)
      const miles = distanceBetween(lisbonOffing, wreck.at)
      expect(miles).toBeGreaterThanOrEqual(WRECK_DISTANCE.min - 1)
      expect(miles).toBeLessThanOrEqual(WRECK_DISTANCE.max + 1)
      expect(wreck.sinksOn - 10).toBeGreaterThanOrEqual(WRECK_DAYS.min)
      expect(wreck.sinksOn - 10).toBeLessThanOrEqual(WRECK_DAYS.max)
    }
    expect(found).toBeGreaterThan(30)
  })

  it('is rare: about once in forty-odd days under way', () => {
    const rng = createRng(11)
    let spawned = 0
    for (let day = 0; day < 4000; day++)
      if (maybeSpawnWreck([], lisbonOffing, day, rng).length > 0) spawned++
    expect(spawned / 4000).toBeGreaterThan(0.012)
    expect(spawned / 4000).toBeLessThan(0.03)
  })

  it('is no longer a sea event rolled at random', () => {
    const rng = createRng(5)
    const game = createGame(1)
    for (let i = 0; i < 3000; i++) {
      const event = rollSeaEvent({ ...game, at: lisbonOffing, daysAtSea: 3 }, rng)
      expect(event?.kind).not.toBe('wreck')
    }
  })

  it('goes to the bottom on its day', () => {
    const wreck: Wreck = {
      id: 'w1',
      at: lisbonOffing,
      size: 'boat',
      sinksOn: 20,
      spoils: { gold: 1, cargoTaken: false },
    }
    expect(afloatWrecks([wreck], 19)).toHaveLength(1)
    expect(afloatWrecks([wreck], 20)).toHaveLength(0)
  })
})

describe('sailing through wreckage', () => {
  it('counts as passing only within pickup range of the track', () => {
    const wreck: Wreck = {
      id: 'w1',
      at: { lat: 40, lon: -10 },
      size: 'boat',
      sinksOn: 99,
      spoils: { gold: 1, cargoTaken: false },
    }
    const near = (PICKUP_RANGE - 2) / 60
    const far = (PICKUP_RANGE + 3) / 60
    const east = (degrees: number) => -10 + degrees / Math.cos((40 * Math.PI) / 180)
    expect(
      isPassedBy(wreck, [
        { lat: 39, lon: east(near) },
        { lat: 41, lon: east(near) },
      ]),
    ).toBe(true)
    expect(
      isPassedBy(wreck, [
        { lat: 39, lon: east(far) },
        { lat: 41, lon: east(far) },
      ]),
    ).toBe(false)
    expect(
      isPassedBy(wreck, [
        { lat: 39, lon: -10 },
        { lat: 41, lon: -10 },
      ]),
    ).toBe(true)
    expect(
      isPassedBy(wreck, [
        { lat: 40 + far, lon: -11 },
        { lat: 40 + far, lon: -9 },
      ]),
    ).toBe(false)
    expect(isPassedBy(wreck, [])).toBe(false)
  })

  it('takes it aboard on the day the ship sails through it', () => {
    const start: GameState = { ...createGame(1), quietUntil: 1e9 }
    const under = setCourse(start, toPort('amsterdam'))
    if (!under.ok) throw new Error(under.error)
    const { course } = under.state.voyage!
    const at = fixAlong(course.path, course.sailed + under.state.shipSpeed / 2).at
    const wreck: Wreck = {
      id: 'w0',
      at,
      size: 'merchant',
      sinksOn: 50,
      spoils: {
        gold: 300,
        cargoTaken: false,
        goods: [{ goodId: 'spices', quantity: 10 }],
        charges: 5,
      },
    }
    const outcome = sailDay({ ...under.state, wrecks: [wreck] })
    expect(outcome.salvaged).toHaveLength(1)
    expect(outcome.state.wrecks.find(({ id }) => id === 'w0')).toBeUndefined()
    expect(outcome.state.player.cargo.spices.quantity).toBe(10)
    expect(outcome.state.player.gold).toBeGreaterThanOrEqual(start.player.gold + 300 - 100)
  })

  it('leaves wreckage the ship did not pass where it lies', () => {
    const under = setCourse({ ...createGame(1), quietUntil: 1e9 }, toPort('amsterdam'))
    if (!under.ok) throw new Error(under.error)
    const wreck: Wreck = {
      id: 'w0',
      at: PORT_POSITIONS.genoa,
      size: 'boat',
      sinksOn: 50,
      spoils: { gold: 300, cargoTaken: false },
    }
    const outcome = sailDay({ ...under.state, wrecks: [wreck] })
    expect(outcome.salvaged).toBeUndefined()
    expect(outcome.state.wrecks.some(({ id }) => id === 'w0')).toBe(true)
  })
})

describe('saves from before wreckage', () => {
  it('load with none drifting', () => {
    const items = new Map<string, string>()
    const storage = {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
      removeItem: (key: string) => void items.delete(key),
    }
    const { wrecks: _none, ...old } = createGame(1)
    storage.setItem(SAVE_KEY, JSON.stringify({ ...old, version: 19 }))
    expect(loadGame(storage)?.wrecks).toEqual([])
  })
})
