import { describe, expect, it } from 'vitest'
import { DUTCHMAN_CHANCE, POST_VOYAGE, SEAL, SOAKED, WHISPER_DAYS } from '../src/data/dutchman.ts'
import { PORT_POSITIONS } from '../src/data/map.ts'
import { DUTCHMAN_RELIC, type RelicId } from '../src/data/relics.ts'
import { SHIP_TYPES } from '../src/data/ships.ts'
import { QUIET_SEA_DAYS } from '../src/data/treasure.ts'
import { nightSpeedFactorOf } from '../src/engine/career.ts'
import {
  boardingOf,
  dutchmanChance,
  postPort,
  underSeal,
  watchForDutchman,
  type Boarding,
  type Dutchman,
} from '../src/engine/dutchman.ts'
import { startDeck } from '../src/engine/ghostDeck.ts'
import { rollRelic } from '../src/engine/relics.ts'
import { createRng } from '../src/engine/rng.ts'
import { distanceBetween } from '../src/engine/travel.ts'
import {
  boardDutchman,
  breakSeal,
  deliverLetters,
  dropLetters,
  finishBoarding,
  keepSeals,
  lettersDueHere,
  passDutchman,
  stowLetters,
} from '../src/state/dutchman.ts'
import {
  createGame,
  milesToday,
  sailDay,
  sailTo,
  setCourse,
  type GameState,
} from '../src/state/game.ts'
import { loadGame, saveGame } from '../src/state/save.ts'

const BISCAY = { lat: 45.5, lon: -8 }
const WEST = { kind: 'sea' as const, at: { lat: 40, lon: -30 } }

const atSea = (dutchman?: Dutchman): GameState => {
  const type = 'fluyt'
  const course = setCourse(
    {
      ...createGame(1),
      ship: { type, hull: SHIP_TYPES[type].hull, cannons: 0 },
      shipSpeed: 60,
      crew: { sailors: 36 },
      stores: { provisions: 5000 },
      location: { kind: 'sea', at: BISCAY },
      quietUntil: 1e9,
      wonders: { seaDays: 0, ...(dutchman && { dutchman }) },
    },
    WEST,
  )
  if (!course.ok) throw new Error(course.error)
  return course.state
}

const sighted = (seed = 5): GameState => atSea({ stage: 'sighted', seed, port: 'lisbon' })
const FULL: Boarding = { share: 1, end: 'left', hasLantern: true }
const carrying = (over: Partial<Extract<Dutchman, { stage: 'carrying' }>> = {}): GameState =>
  atSea({ stage: 'carrying', seed: 5, port: 'lisbon', share: 0.8, days: 0, ...over })
const inPort = (game: GameState): GameState => {
  const { voyage: _done, ...rest } = game
  return { ...rest, location: { kind: 'port', portId: 'lisbon' } }
}

describe('meeting the Dutchman', () => {
  it('comes away from the shores after quiet seas', () => {
    expect(dutchmanChance({ seaDays: QUIET_SEA_DAYS }, BISCAY)).toBe(DUTCHMAN_CHANCE)
    expect(dutchmanChance({ seaDays: QUIET_SEA_DAYS - 1 }, BISCAY)).toBe(0)
    expect(dutchmanChance({ seaDays: 900 }, PORT_POSITIONS.lisbon)).toBe(0)
    expect(watchForDutchman({ seaDays: 1e5 }, { at: BISCAY, seed: 3 }).dutchman?.stage).toBe(
      'sighted',
    )
  })

  it('names a port neither round the corner nor round the world', () => {
    for (let seed = 0; seed < 12; seed++) {
      const port = postPort(BISCAY, seed)
      if (!port) throw new Error('no port')
      const miles = distanceBetween(PORT_POSITIONS[port], BISCAY)
      expect(miles).toBeGreaterThanOrEqual(POST_VOYAGE.min)
      expect(miles).toBeLessThanOrEqual(POST_VOYAGE.max)
    }
  })

  it('costs nothing to pass by', () => {
    const game = sighted()
    const past = passDutchman(game)
    expect(past.wonders?.dutchman).toBeUndefined()
    expect({ ...past, wonders: undefined }).toEqual({ ...game, wonders: undefined })
  })
})

describe('the hour aboard', () => {
  it('gives the lantern once for good, and the letters go into the cabin', () => {
    const over = finishBoarding(boardDutchman(sighted()), FULL)
    expect(over.career.relics).toEqual([DUTCHMAN_RELIC])
    const stowed = stowLetters(over)
    expect(stowed.wonders?.dutchman).toMatchObject({ stage: 'carrying', share: 1, days: 0 })
    expect(stowLetters(stowed)).toBe(stowed)
  })

  it('leaves half of the letters and no lantern to one who was caught', () => {
    const run = { ...startDeck(1), letters: 12, hasCaptainsLetter: true }
    expect(boardingOf({ ...run, end: 'left' })).toEqual(FULL)
    expect(boardingOf({ ...run, end: 'chilled' })).toEqual({
      share: 1 - SOAKED,
      end: 'chilled',
      hasLantern: false,
    })
  })

  it('ends at once for empty hands', () => {
    const over = finishBoarding(boardDutchman(sighted()), { ...FULL, share: 0, hasLantern: false })
    expect(stowLetters(over).wonders).toEqual({ seaDays: 0 })
  })
})

describe('the letters on the way', () => {
  it('whisper once, and stop a skipped passage', () => {
    const { voyage: _none, ...lying } = carrying()
    const outcome = sailTo(lying as GameState, WEST)
    if (!outcome.ok) throw new Error(outcome.error)
    expect(outcome.state.wonders?.dutchman).toMatchObject({ days: WHISPER_DAYS, whisper: 'now' })
    const calm = sailDay(keepSeals(outcome.state)).state
    expect(calm.wonders?.dutchman).toMatchObject({ whisper: 'sealed', share: 0.8 })
  })

  it('hold a bill or dust under the seal', () => {
    const seeds = Array.from({ length: 200 }, (_, i) => i)
    const lucky = seeds.filter((seed) => underSeal(seed) === 'bill')
    expect(lucky.length / seeds.length).toBeCloseTo(SEAL.luck, 0)
    const dusty = seeds.find((seed) => underSeal(seed) === 'dust')!
    const before = carrying({ seed: lucky[0]!, whisper: 'now' })
    expect(breakSeal(before).player.gold).toBeGreaterThan(before.player.gold)
    const dust = breakSeal(carrying({ seed: dusty, whisper: 'now' }))
    expect(dust.player.gold).toBe(before.player.gold)
    expect(dust.wonders?.dutchman).toMatchObject({ share: 0.8 * (1 - SEAL.loss) })
  })

  it('bring gold in their own port only, and once', () => {
    expect(lettersDueHere(carrying())).toBeUndefined()
    expect(lettersDueHere(inPort(carrying({ port: 'genoa' })))).toBeUndefined()
    const game = inPort(carrying())
    const gold = lettersDueHere(game)
    if (!gold) throw new Error('nothing due')
    const done = deliverLetters(game)
    expect(done.player.gold).toBe(game.player.gold + gold)
    expect(done.career.xp).toBeGreaterThan(game.career.xp)
    expect(done.wonders).toEqual({ seaDays: 0 })
    expect(deliverLetters(done)).toBe(done)
  })

  it('can be given to the sea', () => {
    expect(dropLetters(carrying()).wonders).toEqual({ seaDays: 0 })
  })

  it('come back from the save at every stage', () => {
    const kept = new Map<string, string>()
    const storage = {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => void kept.set(key, value),
      removeItem: (key: string) => void kept.delete(key),
    } as unknown as Storage
    const aboard = boardDutchman(sighted())
    for (const game of [
      sighted(),
      aboard,
      finishBoarding(aboard, FULL),
      carrying({ whisper: 'now' }),
    ]) {
      saveGame(storage, game)
      expect(loadGame(storage)?.wonders).toEqual(game.wonders)
    }
  })
})

describe("the Dutchman's lantern", () => {
  it('quickens the nights alone', () => {
    const game = atSea()
    const relics: readonly RelicId[] = [DUTCHMAN_RELIC]
    const lit = { ...game, career: { ...game.career, relics } }
    expect(milesToday(lit) / milesToday(game)).toBeCloseTo(nightSpeedFactorOf(lit.career))
    expect(nightSpeedFactorOf(lit.career)).toBeCloseTo(1 + (0.15 * 10) / 24)
  })

  it('never lies in a buried chest', () => {
    const rng = createRng(4)
    for (let i = 0; i < 400; i++) expect(rollRelic([], rng)).not.toBe(DUTCHMAN_RELIC)
  })
})
