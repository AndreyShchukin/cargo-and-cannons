import { describe, expect, it } from 'vitest'
import {
  CATCH_RANGE,
  CHASE_DAYS,
  NEWCOMER_QUIET_DAYS,
  SHIP_ARMS,
  QUIET_DAYS,
  TRIBUTE_CAP,
} from '../src/data/battle.ts'
import { NPCS } from '../src/data/fleet.ts'
import { SHIP_TYPES } from '../src/data/ships.ts'
import {
  battleSpoils,
  cargoValue,
  fightRound,
  fleeChance,
  payTribute,
  pursuePlayer,
  settleBattle,
  startBattle,
  tribute,
  ordersAt,
  type Battle,
  type Order,
} from '../src/engine/battle.ts'
import { advanceFleet, headFor, type Fleet } from '../src/engine/fleet.ts'
import { createRng } from '../src/engine/rng.ts'
import { distanceBetween } from '../src/engine/travel.ts'
import { fixAlong } from '../src/engine/voyage.ts'
import { createShip } from '../src/engine/shipyard.ts'
import { addToLot, createPlayer, type Player } from '../src/engine/trade.ts'
import {
  closeEncounter,
  createGame,
  fightEncounter,
  fightRoundHere,
  fleeEncounter,
  milesToday,
  payOffEncounter,
  sailDay,
  setCourse,
  toPort,
  type GameState,
} from '../src/state/game.ts'

const withWine = (gold: number, quantity: number): Player => {
  const player = createPlayer()
  return {
    ...player,
    gold,
    cargo: { ...player.cargo, wine: addToLot(player.cargo.wine, quantity, quantity * 10) },
  }
}

/** Fights the same order every round (round shot where it is not allowed) until the battle ends. */
const fightOut = (seed: number, order: Order, cannons: number, sailors: number) => {
  const rng = createRng(seed)
  let state = {
    battle: startBattle('sale-rover', rng),
    ship: { ...createShip('caravel'), cannons },
    crew: { sailors },
  }
  while (!state.battle.end) state = fightRound({ ...state, order, speed: 120 }, rng)
  return state
}

describe('meeting a pirate', () => {
  /** The Salé rover alone on the sea, lying still at a point. */
  const roverAt = (at: { lat: number; lon: number }): Fleet => {
    const rover = createGame(3).fleet.find((ship) => ship.id === 'sale-rover')
    if (!rover) throw new Error('no rover')
    const { course: _none, ...still } = rover
    return [{ ...still, at, restDays: 0 }]
  }

  /** Open Atlantic west of Morocco: the player sails due north at `speed` miles a day. */
  const north = (start: number, days: number, speed: number) => ({
    lat: start + (days * speed) / 60,
    lon: -14,
  })

  /** Days of a straight run north with the rover hunting from 50 miles astern; undefined if she gives up. */
  const chaseWith = (speed: number, seed: number): number | undefined => {
    const rng = createRng(seed)
    // She has just seen the sail and set off after it.
    let fleet: Fleet = roverAt({ lat: 34.2, lon: -14 }).map((ship) =>
      headFor({ ...ship, chase: { target: 'player' as const, days: 0 } }, north(35, 1, speed)),
    )
    for (let day = 0; day < 12; day++) {
      fleet = advanceFleet(fleet, rng)
      const quarry = {
        at: north(35, day + 1, speed),
        next: north(35, day + 2, speed),
        canBeSpotted: true,
        isWanted: false,
      }
      const pursuit = pursuePlayer(fleet, quarry, rng)
      if (pursuit.caught) return day
      fleet = pursuit.fleet
      if (fleet[0]?.chase === undefined) return undefined
    }
    return undefined
  }

  it('start a chase only when they see the player and the seas are not quiet', () => {
    const fleet = roverAt({ lat: 35, lon: -14 })
    const near = {
      at: { lat: 35.5, lon: -14 },
      next: { lat: 36, lon: -14 },
      canBeSpotted: true,
      isWanted: false,
    }
    const rng = createRng(1)
    const tries = Array.from({ length: 20 }, () => pursuePlayer(fleet, near, rng).fleet[0])
    const hunter = tries.find((ship) => ship?.chase)
    expect(hunter?.chase).toEqual({ target: 'player', days: 0 })
    expect(hunter?.course).toBeDefined()
    const far = { ...near, at: { lat: 40, lon: -14 }, next: { lat: 41, lon: -14 } }
    expect(pursuePlayer(fleet, far, rng).fleet[0]?.chase).toBeUndefined()
    const quiet = { ...near, canBeSpotted: false }
    expect(pursuePlayer(fleet, quiet, rng).fleet[0]?.chase).toBeUndefined()
  })

  it('come alongside only once they have closed in', () => {
    const fleet = roverAt({ lat: 35, lon: -14 }).map((ship) => ({
      ...ship,
      chase: { target: 'player' as const, days: 1 },
    }))
    const close = {
      at: { lat: 35 + (CATCH_RANGE - 2) / 60, lon: -14 },
      canBeSpotted: true,
      isWanted: false,
    }
    const caught = pursuePlayer(fleet, { ...close, next: close.at }, createRng(1))
    expect(caught.caught).toBe('sale-rover')
    expect(caught.fleet[0]?.chase).toBeUndefined()
    const off = {
      at: { lat: 35.5, lon: -14 },
      next: { lat: 36, lon: -14 },
      canBeSpotted: true,
      isWanted: false,
    }
    expect(pursuePlayer(fleet, off, createRng(1)).caught).toBeUndefined()
  })

  it('give up after a few days, or when the player reaches port', () => {
    const tired = roverAt({ lat: 35, lon: -14 }).map((ship) => ({
      ...ship,
      chase: { target: 'player' as const, days: CHASE_DAYS - 1 },
    }))
    const ahead = {
      at: { lat: 35.5, lon: -14 },
      next: { lat: 36, lon: -14 },
      canBeSpotted: true,
      isWanted: false,
    }
    expect(pursuePlayer(tired, ahead, createRng(1)).fleet[0]?.chase).toBeUndefined()
    const fresh = tired.map((ship) => ({ ...ship, chase: { target: 'player' as const, days: 0 } }))
    const docked = { at: ahead.at, canBeSpotted: true, isWanted: false }
    expect(pursuePlayer(fresh, docked, createRng(1)).fleet[0]?.chase).toBeUndefined()
  })

  it('run down a slower ship but lose a faster one', () => {
    const slow = SHIP_TYPES.hoy.speed
    const fast = 135
    expect(NPCS['sale-rover'].speed).toBeGreaterThan(slow)
    expect(NPCS['sale-rover'].speed).toBeLessThan(fast)
    const seeds = [1, 2, 3, 4, 5, 6]
    expect(seeds.every((seed) => chaseWith(slow, seed) !== undefined)).toBe(true)
    expect(seeds.every((seed) => chaseWith(fast, seed) === undefined)).toBe(true)
  })

  it('sail towards where the player will be', () => {
    const fleet = roverAt({ lat: 35, lon: -14 }).map((ship) => ({
      ...ship,
      chase: { target: 'player' as const, days: 0 },
    }))
    const next = { lat: 36, lon: -14 }
    const turned = pursuePlayer(
      fleet,
      { at: { lat: 35.5, lon: -14 }, next, canBeSpotted: true, isWanted: false },
      createRng(1),
    )
    const end = turned.fleet[0]?.course?.path.points.at(-1)
    expect(end && distanceBetween(end, next)).toBeLessThan(5)
  })

  it('lets a faster ship with a navigator flee more often', () => {
    const slow = fleeChance('dunkirker', 60, { sailors: 6 })
    const fast = fleeChance('dunkirker', 160, { sailors: 6 })
    const guided = fleeChance('dunkirker', 160, {
      sailors: 6,
      navigator: { role: 'navigator', name: 'Ян' },
    })
    expect(slow).toBeLessThan(fast)
    expect(fast).toBeLessThan(guided)
    expect(slow).toBeGreaterThanOrEqual(0.1)
    expect(guided).toBeLessThanOrEqual(0.9)
  })

  it('asks a quarter of gold and cargo, paid in gold first and then in goods', () => {
    const player = withWine(400, 40)
    expect(tribute(player)).toBe(200)
    expect(payTribute(player).gold).toBe(200)
    const poor = withWine(50, 40)
    const paid = payTribute(poor)
    expect(paid.gold).toBe(0)
    expect(paid.cargo.wine.quantity).toBeLessThan(40)
    expect(cargoValue(paid.cargo)).toBeGreaterThan(0)
  })
})

describe('the battle', () => {
  it('starts with the pirate’s ship and arms', () => {
    const battle = startBattle('dunkirker', createRng(2))
    expect(battle.enemy.hull).toBe(SHIP_TYPES[NPCS.dunkirker.type].hull)
    expect(battle.enemy.cannons).toBe(SHIP_ARMS.dunkirker.cannons)
    expect(battle.maxRounds).toBeGreaterThanOrEqual(8)
    expect(battle.maxRounds).toBeLessThanOrEqual(11)
    expect(battle.range).toBe('near')
    expect(battle.enemy.rigging).toBe(1)
  })

  it('always ends within its rounds, and never sinks the player', () => {
    for (let seed = 1; seed < 40; seed++) {
      const { battle, ship } = fightOut(seed, 'round', 6, 25)
      expect(battle.log.length).toBeLessThanOrEqual(battle.maxRounds)
      expect(ship.hull).toBeGreaterThanOrEqual(1)
      expect(battle.end).toBeDefined()
    }
  })

  it('rewards guns and men: a well-armed crew wins more often than a bare one', () => {
    const wins = (cannons: number, sailors: number, order: Order) =>
      Array.from({ length: 60 }, (_, seed) => fightOut(seed, order, cannons, sailors)).filter(
        ({ battle }) => battle.end === 'sunk' || battle.end === 'captured',
      ).length
    expect(wins(0, 6, 'round')).toBe(0)
    expect(wins(6, 120, 'board')).toBeGreaterThan(wins(6, 10, 'board'))
  })

  it('allows grape only within reach, boarding only alongside, running only from afar', () => {
    expect(ordersAt('far')).toEqual(['round', 'chain', 'close', 'flee', 'repair'])
    expect(ordersAt('near')).toEqual(['round', 'chain', 'grape', 'close', 'open', 'repair'])
    expect(ordersAt('alongside')).toEqual(['round', 'chain', 'grape', 'open', 'board'])
  })

  const oneRound = (battle: Battle, order: Order, seed: number) =>
    fightRound(
      {
        battle,
        ship: { ...createShip('caravel'), cannons: 6 },
        crew: { sailors: 25 },
        order,
        speed: 120,
      },
      createRng(seed),
    ).battle

  it('hits harder close in than from afar', () => {
    const near = startBattle('sale-rover', createRng(5))
    const far: Battle = { ...near, range: 'far' }
    const dealt = (battle: Battle) =>
      Array.from(
        { length: 30 },
        (_, seed) => oneRound(battle, 'round', seed).log[0]?.hullDealt ?? 0,
      )
    expect(Math.max(...dealt(far))).toBeLessThan(Math.max(...dealt(near)))
  })

  it('tears the rigging with chain shot and sweeps the deck with grape', () => {
    const battle = startBattle('sale-rover', createRng(5))
    const chained = oneRound(battle, 'chain', 1)
    expect(chained.enemy.rigging).toBeLessThan(1)
    expect(chained.log[0]?.riggingDealt).toBeGreaterThan(0)
    const graped = Array.from({ length: 20 }, (_, seed) => oneRound(battle, 'grape', seed))
    expect(graped.some((after) => after.enemy.sailors < battle.enemy.sailors)).toBe(true)
    expect(graped.every((after) => after.enemy.hull === battle.enemy.hull)).toBe(true)
  })

  it('closes the range when the captain closes and the pirate closes too', () => {
    const battle = startBattle('sale-rover', createRng(5))
    const after = Array.from({ length: 30 }, (_, seed) => oneRound(battle, 'close', seed))
    expect(after.some((b) => b.range === 'alongside')).toBe(true)
    expect(after.every((b) => b.range !== 'far' || b.log[0]?.theirs === 'open')).toBe(true)
  })

  it('may run clear from afar, and ends the battle as escaped', () => {
    const far: Battle = { ...startBattle('fortuna', createRng(5)), range: 'far' }
    const ends = Array.from({ length: 40 }, (_, seed) => oneRound(far, 'flee', seed).end)
    expect(ends).toContain('escaped')
  })

  it('hits harder for a volley fired on the level deck than at the worst of the roll', () => {
    const battle = startBattle('sale-rover', createRng(5))
    const dealt = (aim: number) =>
      fightRound(
        {
          battle,
          ship: { ...createShip('caravel'), cannons: 6 },
          crew: { sailors: 25 },
          order: 'round',
          speed: 120,
          aim,
        },
        createRng(3),
      ).battle.log[0]?.hullDealt ?? 0
    expect(dealt(1)).toBeGreaterThan(dealt(0.5))
    expect(dealt(0.5)).toBeGreaterThan(dealt(0))
  })

  it('decides the enemy’s next order ahead, and the lookout mostly reads it right', () => {
    let right = 0
    for (let seed = 0; seed < 300; seed++) {
      const battle = startBattle('dunkirker', createRng(seed))
      expect(battle.intent).toBeDefined()
      if (battle.hint === battle.intent) right++
      expect(oneRound(battle, 'round', seed).log[0]?.theirs).toBe(battle.intent)
    }
    expect(right / 300).toBeGreaterThan(0.6)
    expect(right / 300).toBeLessThan(0.85)
  })

  it('patches the hull and rigging, but only twice a battle', () => {
    const battle: Battle = { ...startBattle('fortuna', createRng(5)), rigging: 0.5 }
    const ship = { ...createShip('caravel'), cannons: 6, hull: 40 }
    const once = fightRound(
      { battle, ship, crew: { sailors: 25 }, order: 'repair', speed: 120 },
      createRng(1),
    )
    expect(once.battle.log[0]?.repaired).toBeGreaterThan(0)
    expect(once.battle.rigging).toBeGreaterThan(0.5 - (once.battle.log[0]?.riggingTaken ?? 0))
    expect(once.battle.repairs).toBe(1)
    const spent: Battle = { ...battle, repairs: 2 }
    const refused = fightRound(
      { battle: spent, ship, crew: { sailors: 25 }, order: 'repair', speed: 120 },
      createRng(1),
    )
    expect(refused.battle.log[0]?.ours).toBe('round')
  })

  it('turns an order the range forbids into round shot', () => {
    const battle = startBattle('sale-rover', createRng(5))
    expect(oneRound(battle, 'board', 1).log[0]?.ours).toBe('round')
  })

  it('pays plunder for a victory and takes cargo and gold for a defeat', () => {
    const won: Battle = { ...startBattle('sale-rover', createRng(1)), end: 'captured' }
    const spoils = battleSpoils(won, createRng(1))
    expect(spoils.gold).toBeGreaterThanOrEqual(SHIP_ARMS['sale-rover'].purse.min)
    const lost = settleBattle(withWine(300, 40), { gold: 0, cargoTaken: true })
    expect(lost.gold).toBe(200)
    expect(lost.cargo.wine.quantity).toBe(20)
  })
})

describe('pirates in the game', () => {
  /** A game with the Dunkirk privateer lying right where the ship is. */
  const ambushed = (): GameState => {
    const game = createGame(4)
    const set = setCourse(game, toPort('antwerp'))
    if (!set.ok) throw new Error(set.error)
    const at = set.state.location.kind === 'sea' ? set.state.location.at : { lat: 0, lon: 0 }
    const fleet = set.state.fleet.map((ship) =>
      ship.id === 'dunkirker' ? { ...ship, at, restDays: 0 } : { ...ship, restDays: 5 },
    )
    // Past the newcomer's quiet days, so the privateer may attack at once.
    let state: GameState = { ...set.state, fleet, quietUntil: 0 }
    for (let day = 0; day < 20 && !state.encounter; day++) {
      // The privateer lies in wait, already hunting, right where the ship will be at dusk.
      const { voyage } = state
      if (!voyage) throw new Error('not sailing')
      const dusk = fixAlong(voyage.course.path, voyage.course.sailed + milesToday(state)).at
      const waiting = state.fleet.map((ship) => {
        if (ship.id !== 'dunkirker') return ship
        const { course: _none, ...still } = ship
        return { ...still, at: dusk, chase: { target: 'player' as const, days: 0 } }
      })
      state = sailDay({ ...state, fleet: waiting }).state
    }
    if (!state.encounter) throw new Error('no pirate came')
    return state
  }

  it('come alongside and keep the seas quiet for a while after', () => {
    const state = ambushed()
    expect(state.encounter?.foe).toBe('dunkirker')
    expect(state.quietUntil).toBe(state.day + QUIET_DAYS)
  })

  it('can be paid off', () => {
    const state = ambushed()
    const paid = payOffEncounter(state)
    if (!paid.ok) throw new Error(paid.error)
    expect(paid.state.encounter).toBeUndefined()
    expect(paid.state.player.gold).toBeLessThan(state.player.gold)
  })

  it('can be fled from, or bring the ship to battle', () => {
    const outcomes = Array.from({ length: 12 }, (_, seed) => {
      const state = { ...ambushed(), rngState: seed }
      const fled = fleeEncounter(state)
      if (!fled.ok) throw new Error(fled.error)
      return fled.escaped
    })
    expect(outcomes).toContain(true)
    expect(outcomes).toContain(false)
  })

  it('fight round by round until the end, then let the ship sail on', () => {
    const fought = fightEncounter(ambushed())
    if (!fought.ok) throw new Error(fought.error)
    let state = fought.state
    for (let round = 0; round < 12 && !state.encounter?.battle?.end; round++) {
      const next = fightRoundHere(state, 'round')
      if (!next.ok) throw new Error(next.error)
      state = next.state
    }
    expect(state.encounter?.battle?.end).toBeDefined()
    expect(state.encounter?.spoils).toBeDefined()
    expect(closeEncounter(state).encounter).toBeUndefined()
  })
})

describe('balance fixes', () => {
  it('a boarding met by a boarding is a melee the bigger crew usually wins', () => {
    const rng = createRng(9)
    let won = 0
    let melees = 0
    for (let i = 0; i < 2000; i++) {
      const battle: Battle = { ...startBattle('sale-rover', rng), range: 'alongside' }
      const ship = { type: 'hoy' as const, hull: 60, cannons: 0 }
      const result = fightRound(
        { battle, ship, crew: { sailors: 6 }, order: 'board', speed: 85 },
        rng,
      )
      const boarding = result.battle.log[0]?.boarding
      if (boarding?.melee) melees++
      if (boarding?.melee && boarding.by === 'us') won++
      if (boarding?.melee)
        expect(result.battle.end).toBe(boarding.by === 'us' ? 'captured' : 'beaten')
    }
    // 6 sailors against 40 (fewer after grape): a small share of the melees.
    expect(melees).toBeGreaterThan(0)
    expect(won / melees).toBeLessThan(0.25)
  })

  it('caps the tribute, however rich the ship', () => {
    const rich = { ...createPlayer(), gold: 50_000 }
    expect(tribute(rich)).toBe(TRIBUTE_CAP)
  })

  it('leaves a new captain alone for the first days', () => {
    expect(createGame(1).quietUntil).toBe(NEWCOMER_QUIET_DAYS)
  })
})

describe('boarding a sinking or outnumbered ship', () => {
  it('a pirate shot to pieces as she boards sinks: she cannot carry the boarding', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const rng = createRng(seed)
      const start = startBattle('sale-rover', rng)
      // She is all but wrecked and coming over the side; we have more men and fire a full broadside.
      const battle: Battle = {
        ...start,
        range: 'alongside',
        intent: 'board',
        enemy: { ...start.enemy, hull: 5 },
      }
      const ship = { ...createShip('caravel'), cannons: 10 }
      const result = fightRound(
        { battle, ship, crew: { sailors: 60 }, order: 'round', speed: 85 },
        rng,
      )
      expect(result.battle.enemy.hull).toBe(0)
      expect(result.battle.end).toBe('sunk')
      expect(result.battle.log[0]?.boarding).toMatchObject({ by: 'them', carried: false })
    }
  })

  it('a crew twice the size wins most boardings, even when caught at the guns', () => {
    const rng = createRng(11)
    let carried = 0
    let tries = 0
    for (let i = 0; i < 2000; i++) {
      const start = startBattle('sale-rover', rng)
      const battle: Battle = { ...start, range: 'alongside', intent: 'board' }
      const ship = { ...createShip('caravel'), cannons: 0 }
      const result = fightRound(
        { battle, ship, crew: { sailors: 80 }, order: 'round', speed: 85 },
        rng,
      )
      const boarding = result.battle.log[0]?.boarding
      if (boarding?.by !== 'them' || boarding.slipped) continue
      tries++
      if (boarding.carried) carried++
    }
    expect(tries).toBeGreaterThan(0)
    expect(carried / tries).toBeLessThan(0.25)
  })
})
