import { describe, expect, it } from 'vitest'
import { escortsOf, NPC_IDS, NPCS } from '../src/data/fleet.ts'
import { SHIP_TYPES } from '../src/data/ships.ts'
import { startBattle } from '../src/engine/battle.ts'
import { autoBattle } from '../src/engine/deckBattle.ts'
import {
  canBoard,
  foesAfloat,
  onDeck,
  separation,
  startLive,
  stepLive,
  targetOf,
  type LiveBattle,
  type LiveSetup,
  type Vessel,
} from '../src/engine/liveBattle.ts'
import { createRng } from '../src/engine/rng.ts'
import {
  createGame,
  finishLiveBattle,
  sailDay,
  setCourse,
  type GameState,
} from '../src/state/game.ts'

const SETUP: LiveSetup = {
  foe: 'royal-navy',
  ship: { type: 'frigate', hull: 150, cannons: 20 },
  sailors: 100,
  speed: 110,
  charges: 200,
  escorts: escortsOf('royal-navy'),
  seed: 9,
}

const still = (ship: Vessel, x: number, y: number, heading = 0): Vessel => ({
  ...ship,
  x,
  y,
  heading,
  speed: 0,
  sails: 0,
})

/** Lead and both escorts put where the test wants them, every ship still, our bow to the east. */
const placed = (
  battle: LiveBattle,
  lead: [number, number],
  ...escorts: [number, number][]
): LiveBattle => ({
  ...battle,
  wind: Math.PI / 2,
  us: still(battle.us, 0, 0),
  them: still(battle.them, ...lead),
  escorts: battle.escorts.map((escort, i) => ({
    ...escort,
    ship: still(escort.ship, ...(escorts[i] ?? [3000, 3000 + i * 500])),
  })),
})

const run = (battle: LiveBattle, seconds: number, fire?: 'port' | 'starboard'): LiveBattle => {
  let state = battle
  for (let t = 0; t < seconds && !state.end; t += 1 / 30) {
    if (state.grapple) state = onDeck(state, autoBattle)
    else state = stepLive(state, { rudder: 0, sails: 0, ...(fire && { fire }) }, 1 / 30)
  }
  return state
}

describe('a warship sails with escorts', () => {
  it('every navy has two escorts, each a real ship type with guns she can carry', () => {
    for (const id of NPC_IDS) {
      const escorts = escortsOf(id)
      if (NPCS[id].kind !== 'navy') {
        expect(escorts).toEqual([])
        continue
      }
      expect(escorts).toHaveLength(2)
      for (const escort of escorts) {
        expect(escort.cannons).toBeLessThanOrEqual(SHIP_TYPES[escort.type].gunPorts)
        expect(escort.crew).toBeGreaterThan(0)
      }
    }
  })

  it('puts the escorts on the battle sea beside their leader', () => {
    const battle = startLive(SETUP)
    expect(battle.escorts).toHaveLength(2)
    expect(foesAfloat(battle)).toEqual([0, 1, 2])
    for (const { ship } of battle.escorts) {
      const apart = Math.hypot(ship.x - battle.them.x, ship.y - battle.them.y)
      expect(apart).toBeGreaterThan(100)
      expect(apart).toBeLessThan(400)
    }
  })

  it('a fight of one against one has no escorts', () => {
    const { escorts: _none, ...alone } = SETUP
    const battle = startLive(alone)
    expect(battle.escorts).toEqual([])
    expect(foesAfloat(battle)).toEqual([0])
  })
})

describe('fighting several ships', () => {
  it('our broadside trains on whichever foe lies in its arc', () => {
    // Our starboard looks south: the escort lies there, the lead far off to the north-east.
    const battle = placed(startLive(SETUP), [600, -400], [0, 150])
    expect(targetOf(battle, 'starboard')).toBe(battle.escorts[0]?.ship)
    const fired = run(battle, 2, 'starboard')
    expect(fired.escorts[0]?.ship.hull).toBeLessThan(battle.escorts[0]?.ship.hull ?? 0)
    expect(fired.them.hull).toBe(battle.them.hull)
  })

  it('every foe ship in range fires at us', () => {
    const battle = placed(startLive(SETUP), [0, -200], [0, 200])
    const after = run(battle, 1)
    const shots = after.flashes.filter(({ kind }) => kind === 'smoke')
    // Smoke rises on both sides of us: the lead to the north and the escort to the south.
    expect(shots.some(({ y }) => y < -100)).toBe(true)
    expect(shots.some(({ y }) => y > 100)).toBe(true)
  })

  it('sinking the lead does not end the fight while an escort fights on', () => {
    const start = placed(startLive(SETUP), [0, 150], [0, -250])
    const battle = { ...start, them: { ...start.them, hull: 0.5 } }
    let after = run(battle, 2, 'starboard')
    expect(after.leadOut).toBe('sunk')
    expect(after.end).toBeUndefined()
    expect(foesAfloat(after)).toEqual([1, 2])
    // The nearest ship still fighting is what the camera and the HUD follow.
    expect(separation(after)).toBeLessThan(300)
    // Strike the escorts too: then it is over, and the battle counts the lead as sunk.
    after = {
      ...after,
      escorts: after.escorts.map((escort) => ({ ...escort, ship: { ...escort.ship, hull: 0 } })),
    }
    after = run(after, 1 / 15)
    expect(after.end).toBe('sunk')
  })

  it('an escort carried by our boarders is taken, and the rest fight on', () => {
    const start = placed(startLive(SETUP), [0, -400], [0, 60])
    const battle = {
      ...start,
      escorts: start.escorts.map((escort, i) =>
        i === 0 ? { ...escort, ship: { ...escort.ship, sailors: 1 } } : escort,
      ),
    }
    expect(canBoard(battle)).toBe(true)
    let after = stepLive(battle, { rudder: 0, board: true }, 1 / 30)
    expect(after.grapple?.with).toBe(1)
    after = run(after, 4)
    expect(after.escorts[0]?.out).toBe('captured')
    expect(after.end).toBeUndefined()
  })

  it('sailing clear of the whole squadron is an escape', () => {
    const battle = placed(startLive(SETUP), [4000, 0], [4000, 400], [4000, -400])
    const after = run(battle, 1 / 15)
    expect(after.end).toBe('escaped')
  })
})

describe('settling a battle against a squadron', () => {
  const fighting = (): GameState => {
    const game = createGame(6)
    const battle = startBattle('royal-navy', createRng(1))
    return {
      ...game,
      encounter: { foe: 'royal-navy', escorts: escortsOf('royal-navy'), battle },
    }
  }

  it('remembers how each escort came out of it', () => {
    const state = fighting()
    const done = finishLiveBattle(state, {
      end: 'escaped',
      hull: state.ship.hull,
      sailors: state.crew.sailors,
      chargesUsed: 0,
      enemy: { hull: 200, cannons: 26, sailors: 150, rigging: 1 },
      seconds: 60,
      escorts: ['sunk', 'afloat'],
    })
    if (!done.ok) throw new Error(done.error)
    expect(done.state.encounter?.escortFates).toEqual(['sunk', 'afloat'])
  })
})

describe('the navy hunting an outlaw', () => {
  it('comes with her escorts', () => {
    // Seed 32: the Spanish armada off Cape St Vincent catches a wanted captain sailing Lisbon to Seville.
    const set = setCourse(createGame(32), { kind: 'port', portId: 'seville' })
    if (!set.ok) throw new Error(set.error)
    let game: GameState = { ...set.state, wantedUntil: 1e6, quietUntil: 0 }
    for (let day = 0; day < 40 && game.voyage && !game.encounter; day++) game = sailDay(game).state
    expect(game.encounter?.foe).toBe('armada')
    expect(game.encounter?.escorts?.length).toBeGreaterThanOrEqual(1)
    expect(escortsOf('armada')).toEqual(expect.arrayContaining([...(game.encounter?.escorts ?? [])]))
  })
})
