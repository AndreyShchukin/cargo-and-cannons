import { describe, expect, it } from 'vitest'
import { escortsOf, NPCS, type NpcId } from '../src/data/fleet.ts'
import { ESCORT_GOLD_PER_GUN, SQUADRON_CHEST, TOW_LIMIT, TOW_SPEED } from '../src/data/prizes.ts'
import { SHIP_TYPES } from '../src/data/ships.ts'
import { startBattle } from '../src/engine/battle.ts'
import { prizeValue, towFactor, type Prize } from '../src/engine/prizes.ts'
import { createRng } from '../src/engine/rng.ts'
import {
  closeEncounter,
  createGame,
  cutTow,
  finishLiveBattle,
  milesToday,
  repairWithTrophies,
  sailDay,
  setCourse,
  type GameState,
  type LiveOutcome,
} from '../src/state/game.ts'

const FRIGATE: Prize = { name: 'фрегат «Лев»', type: 'frigate', hull: SHIP_TYPES.frigate.hull }

/** At sea, fighting the Royal Navy and her two escorts; quiet seas otherwise. */
const fighting = (): GameState => {
  const set = setCourse(createGame(6), { kind: 'port', portId: 'seville' })
  if (!set.ok) throw new Error(set.error)
  return {
    ...set.state,
    quietUntil: 1e9,
    encounter: {
      foe: 'royal-navy',
      escorts: escortsOf('royal-navy'),
      battle: startBattle('royal-navy', createRng(1)),
    },
  }
}

const won = (state: GameState, outcome: Partial<LiveOutcome> = {}): GameState => {
  const done = finishLiveBattle(state, {
    end: 'captured',
    hull: Math.round(SHIP_TYPES[state.ship.type].hull * 0.4),
    sailors: state.crew.sailors,
    chargesUsed: 0,
    enemy: { hull: 300, cannons: 30, sailors: 0, rigging: 0.5 },
    seconds: 120,
    escorts: ['captured', 'sunk'],
    escortHulls: [120, 0],
    ...outcome,
  })
  if (!done.ok) throw new Error(done.error)
  return done.state
}

describe('towing prizes', () => {
  it('slows the ship more with every prize in tow', () => {
    expect(towFactor(undefined)).toBe(1)
    expect(towFactor([FRIGATE])).toBe(TOW_SPEED[1])
    expect(towFactor([FRIGATE, FRIGATE])).toBe(TOW_SPEED[2])
    expect(TOW_SPEED[2]).toBeLessThan(TOW_SPEED[1])
  })

  it('a battered prize fetches less than a sound one', () => {
    expect(prizeValue({ ...FRIGATE, hull: FRIGATE.hull / 2 })).toBeLessThan(prizeValue(FRIGATE))
    expect(prizeValue(FRIGATE)).toBeGreaterThan(0)
  })
})

describe('beating a squadron', () => {
  it('pays prize money for each escort and the war chest when none is left afloat', () => {
    const state = won(fighting())
    const spoils = state.encounter?.spoils
    const [first, second] = escortsOf('royal-navy')
    if (!first || !second) throw new Error('two escorts')
    expect(spoils?.escortGold).toBeGreaterThanOrEqual(
      first.cannons * ESCORT_GOLD_PER_GUN.captured + second.cannons * ESCORT_GOLD_PER_GUN.sunk,
    )
    expect(spoils?.chest).toBeGreaterThanOrEqual(SQUADRON_CHEST.min)
    expect(state.player.gold).toBeGreaterThan(fighting().player.gold + (spoils?.chest ?? 0))
  })

  it('gives no war chest while an escort got away', () => {
    const state = won(fighting(), { escorts: ['captured', 'fled'] })
    expect(state.encounter?.spoils?.chest).toBeUndefined()
    expect(state.encounter?.spoils?.escortGold).toBeGreaterThan(0)
  })

  it('the lead and every escort carried by boarders become trophies', () => {
    const trophies = won(fighting()).encounter?.trophies ?? []
    expect(trophies.map(({ type }) => type)).toEqual([
      'galleon',
      escortsOf('royal-navy')[0]?.type,
    ])
    expect(trophies[1]?.hull).toBe(120)
  })

  it('losing the battle leaves no trophies, even with an escort taken earlier', () => {
    expect(won(fighting(), { end: 'beaten' }).encounter?.trophies).toBeUndefined()
  })
})

describe('beating a ship that sails alone', () => {
  const alone = (foe: NpcId, outcome: Partial<LiveOutcome> = {}): GameState => {
    const encounter = { foe, battle: startBattle(foe, createRng(1)) }
    return won({ ...fighting(), encounter }, { escorts: [], escortHulls: [], ...outcome })
  }

  it.each(['anna', 'sale-rover', 'royal-navy'] as const)('taken, the %s can be towed', (foe) => {
    const state = alone(foe, { enemy: { hull: 50, cannons: 4, sailors: 0, rigging: 0.5 } })
    expect(state.encounter?.trophies).toEqual([
      { name: NPCS[foe].name, type: NPCS[foe].type, hull: 50 },
    ])
    const towing = closeEncounter(state, [0])
    expect(towing.prizes).toHaveLength(1)
    expect(milesToday(towing)).toBeCloseTo(milesToday(closeEncounter(state)) * TOW_SPEED[1])
  })

  it.each(['sunk', 'withdrew', 'escaped', 'beaten'] as const)('%s, she leaves nothing to tow', (end) => {
    expect(alone('anna', { end }).encounter?.trophies).toBeUndefined()
  })
})

describe('patching the hull from the trophies', () => {
  it('mends our hull for free, once, and the stripped trophies are worth less', () => {
    const state = won(fighting())
    const before = state.encounter?.trophies ?? []
    const done = repairWithTrophies(state)
    if (!done.ok) throw new Error(done.error)
    expect(done.repaired).toBeGreaterThan(0)
    expect(done.state.ship.hull).toBe(state.ship.hull + done.repaired)
    expect(done.state.ship.hull).toBeLessThanOrEqual(SHIP_TYPES[state.ship.type].hull)
    expect(done.state.player.gold).toBe(state.player.gold)
    const after = done.state.encounter?.trophies ?? []
    after.forEach((prize, i) => expect(prize.hull).toBeLessThanOrEqual(before[i]?.hull ?? 0))
    expect(repairWithTrophies(done.state)).toEqual({ ok: false, error: 'done' })
  })

  it('a sound hull needs no patching', () => {
    const state = won(fighting(), { hull: 1e6 })
    expect(repairWithTrophies(state)).toEqual({ ok: false, error: 'sound' })
  })
})

describe('sailing home with prizes', () => {
  it('takes the chosen trophies in tow and crawls', () => {
    const state = won(fighting())
    const free = closeEncounter(state)
    const towing = closeEncounter(state, [0, 1])
    expect(free.prizes).toBeUndefined()
    expect(towing.prizes).toHaveLength(2)
    expect(milesToday(towing)).toBeCloseTo(milesToday(free) * TOW_SPEED[2])
  })

  it('never tows more than the limit', () => {
    const state = won({ ...fighting(), prizes: [FRIGATE] })
    expect(closeEncounter(state, [0, 1]).prizes).toHaveLength(TOW_LIMIT)
  })

  it('casting off the tow gives her back her own speed', () => {
    const towing = closeEncounter(won(fighting()), [0])
    expect(cutTow(towing).prizes).toBeUndefined()
    expect(milesToday(cutTow(towing))).toBeGreaterThan(milesToday(towing))
  })

  it('the prize court in the next port buys the prizes', () => {
    let game = closeEncounter(won(fighting()), [0, 1])
    const prizes = game.prizes ?? []
    const worth = prizes.reduce((sum, prize) => sum + prizeValue(prize), 0)
    let sold
    for (let day = 0; day < 80 && game.voyage; day++) {
      const sailed = sailDay(game)
      sold = sailed.prizesSold ?? sold
      game = sailed.state
    }
    expect(game.location).toEqual({ kind: 'port', portId: 'seville' })
    expect(game.prizes).toBeUndefined()
    expect(sold?.reduce((sum, { gold }) => sum + gold, 0)).toBe(worth)
  })
})
