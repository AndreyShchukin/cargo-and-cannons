import { describe, expect, it } from 'vitest'
import { CATCH_RANGE, PIRATE_IDS } from '../src/data/battle.ts'
import type { NpcId } from '../src/data/fleet.ts'
import { PORT_IDS } from '../src/data/ports.ts'
import { errandIn, voidHunts, type Hunt } from '../src/engine/errands.ts'
import { advanceFleet, positionAt, sinkShip, type NpcShip } from '../src/engine/fleet.ts'
import { findSeaPath } from '../src/engine/navigation.ts'
import { createRng } from '../src/engine/rng.ts'
import { distanceBetween } from '../src/engine/travel.ts'
import { startCourse } from '../src/engine/voyage.ts'
import {
  attackShip,
  closeOnQuarry,
  createGame as newGame,
  errandHere,
  noteSightings,
  passDay,
  takeErrandHere,
  type GameState,
} from '../src/state/game.ts'
import { errandReport } from '../src/ui/errandReport.ts'
import { lastSeenMarks } from '../src/ui/map/fleetView.ts'
import { GLIDE_MS, glidingAt, nextGlides } from '../src/ui/map/useGlide.ts'

const createGame = (seed: number): GameState => ({
  ...newGame(seed),
  quietUntil: 1e9,
})

/** Off Lisbon, in open water. */
const OFFSHORE = { lat: 38.7, lon: -10.5 }

/** A pirate sailing south past Lisbon, a long way to go yet. */
const sailingPirate = (miles: number): NpcShip => {
  const at = { lat: OFFSHORE.lat, lon: OFFSHORE.lon - miles / 47 }
  const path = findSeaPath(at, { lat: 36.2, lon: -11.5 })
  if (!path) throw new Error('no sea path')
  return { id: 'sale-rover', at, course: startCourse(path), restDays: 0 }
}

/** The game at anchor off Lisbon with only the given ship near; everyone else rests far off. */
const withOnly = (ship: NpcShip): GameState => {
  const game = createGame(2)
  const others = game.fleet
    .filter(({ id }) => id !== ship.id)
    .map((other) => {
      const { course: _none, chase: _no, ...still } = other
      return { ...still, restDays: 99, at: { lat: 60, lon: 20 } }
    })
  return {
    ...game,
    location: { kind: 'sea', at: OFFSHORE },
    fleet: [ship, ...others],
  }
}

describe('ships on the map move as the world moves them', () => {
  it('draws a resting ship where she lies, though her course runs on ahead', () => {
    const resting = { ...sailingPirate(30), restDays: 1 }
    expect(positionAt(resting, 0.7)).toEqual(resting.at)
    const [after] = advanceFleet([resting], createRng(1))
    expect(after?.at).toEqual(positionAt(resting, 1))
  })

  it('draws a sailing ship at dusk exactly where the next day finds her', () => {
    const ship = sailingPirate(30)
    const [after] = advanceFleet([ship], createRng(1))
    expect(after?.at).toEqual(positionAt(ship, 1))
  })

  it('glides a ship that jumped instead of teleporting her', () => {
    const from = { x: 0, y: 0 }
    const to = { x: 20, y: 0 }
    const glides = nextGlides(new Map(), [{ id: 'a', at: to }], new Map([['a', from]]), 1000)
    const glide = glides.get('a')
    expect(glide).toBeDefined()
    expect(glidingAt(to, glide, 1000)).toEqual(from)
    const halfway = glidingAt(to, glide, 1000 + GLIDE_MS / 2)
    expect(halfway.x).toBeGreaterThan(0)
    expect(halfway.x).toBeLessThan(20)
    expect(glidingAt(to, glide, 1000 + GLIDE_MS)).toEqual(to)
  })

  it('does not glide a ship that moved only a little', () => {
    const glides = nextGlides(
      new Map(),
      [{ id: 'a', at: { x: 0.1, y: 0 } }],
      new Map([['a', { x: 0, y: 0 }]]),
      0,
    )
    expect(glides.size).toBe(0)
  })
})

describe('chasing another ship', () => {
  it('steers after the quarry herself, not to a meeting point far ahead', () => {
    const attack = attackShip(withOnly(sailingPirate(60)), 'sale-rover')
    if (!attack.ok) throw new Error(attack.error)
    const aim = attack.state.voyage?.destination
    if (aim?.kind !== 'sea') throw new Error('no aim')
    const pirate = attack.state.fleet[0]
    if (!pirate) throw new Error('no pirate')
    // The aim is where she will be a few hours on, not a whole day's sail away.
    expect(distanceBetween(aim.at, pirate.at)).toBeLessThan(25)
  })

  it('turns after her again partway through the day', () => {
    const attack = attackShip(withOnly(sailingPirate(60)), 'sale-rover')
    if (!attack.ok) throw new Error(attack.error)
    const later = closeOnQuarry(attack.state, 0.5)
    const aim = later.voyage?.destination
    const pirate = later.fleet[0]
    if (aim?.kind !== 'sea' || !pirate) throw new Error('no aim')
    expect(distanceBetween(aim.at, positionAt(pirate, 0.5))).toBeLessThan(25)
    expect(later.chase).toEqual({ target: 'sale-rover', days: 0 })
    expect(later.encounter).toBeUndefined()
  })

  it('brings her to battle the moment she is run down, mid-day', () => {
    const attack = attackShip(
      withOnly({ ...sailingPirate(CATCH_RANGE / 2), restDays: 3 }),
      'sale-rover',
    )
    if (!attack.ok) throw new Error(attack.error)
    const caught = closeOnQuarry(attack.state, 0.25)
    expect(caught.encounter?.foe).toBe('sale-rover')
    expect(caught.encounter?.ourAttack).toBe(true)
    expect(caught.chase).toBeUndefined()
    expect(caught.voyage).toBeUndefined()
    expect(caught.location.kind).toBe('sea')
  })

  it('changes nothing off a chase', () => {
    const game = withOnly(sailingPirate(60))
    expect(closeOnQuarry(game, 0.5)).toBe(game)
  })
})

describe('pirate hunts', () => {
  const sunk = (game: GameState, id: NpcId): GameState => ({
    ...game,
    fleet: game.fleet.map((ship) => (ship.id === id ? sinkShip(ship, createRng(3)) : ship)),
  })

  it('offers no bounty on a pirate sunk and not yet replaced', () => {
    const game = createGame(2)
    const empty = PIRATE_IDS.reduce((state: GameState, id) => sunk(state, id), game)
    for (let day = 1; day < 60; day++)
      for (const port of PORT_IDS)
        expect(errandHere({ ...empty, day }, port)?.kind).not.toBe('hunt')
    const offered = PORT_IDS.flatMap((port) =>
      Array.from({ length: 60 }, (_, day) => errandIn(port, day, false, 1, ['dunkirker'])),
    ).filter((each): each is Hunt => each?.kind === 'hunt')
    expect(offered.length).toBeGreaterThan(0)
    expect(offered.every(({ target }) => target === 'dunkirker')).toBe(true)
  }, 60_000)

  it('calls the hunt off without penalty when someone else sinks the pirate', () => {
    const hunt: Hunt = {
      kind: 'hunt',
      id: 'lisbon-1',
      from: 'lisbon',
      target: 'sale-rover',
      reward: 1500,
      dueDay: 40,
    }
    const game = createGame(2)
    const hunting = { ...game, player: { ...game.player, errands: [hunt] } }
    const after = passDay(sunk(hunting, 'sale-rover')).state
    expect(after.player.errands ?? []).toEqual([])
    expect(after.reputation).toEqual(hunting.reputation)
    const report = errandReport(hunting, after)
    expect(report?.settled).toEqual([{ errand: hunt, outcome: 'cancelled', gold: 0 }])
    expect(report?.standings).toEqual([])
  })

  it('keeps a hunt while the pirate is still afloat', () => {
    const hunt: Hunt = {
      kind: 'hunt',
      id: 'lisbon-1',
      from: 'lisbon',
      target: 'sale-rover',
      reward: 1500,
      dueDay: 40,
    }
    const player = { ...createGame(2).player, errands: [hunt] }
    expect(voidHunts(player, () => false)).toBe(player)
    expect(voidHunts(player, () => true).errands).toEqual([])
  })
})

describe('where a hunted pirate was last seen', () => {
  const hunt: Hunt = {
    kind: 'hunt',
    id: 'lisbon-1',
    from: 'lisbon',
    target: 'sale-rover',
    reward: 1500,
    dueDay: 40,
  }
  const hunting = (ship: NpcShip): GameState => {
    const game = withOnly(ship)
    return { ...game, player: { ...game.player, errands: [hunt] } }
  }

  it('gets the magistrate’s report when the hunt is taken', () => {
    const game = createGame(2)
    const offer = PORT_IDS.flatMap((port) =>
      Array.from({ length: 40 }, (_, day) => ({
        port,
        day,
        errand: errandHere({ ...game, day }, port),
      })),
    ).find(({ errand }) => errand?.kind === 'hunt')
    if (!offer?.errand || offer.errand.kind !== 'hunt') throw new Error('no hunt offered')
    const inPort: GameState = {
      ...game,
      day: offer.day,
      location: { kind: 'port', portId: offer.port },
    }
    const taken = takeErrandHere(inPort, offer.errand.id)
    if (!taken.ok) throw new Error(taken.error)
    const { target } = offer.errand
    const pirate = game.fleet.find(({ id }) => id === target)
    expect(taken.state.sightings?.[target]).toEqual({ at: pirate?.at, day: offer.day })
  })

  it('marks her where the lookout sees her, and keeps that mark once she is out of sight', () => {
    const near = sailingPirate(30)
    const seen = noteSightings(hunting(near))
    expect(seen.sightings?.['sale-rover']).toEqual({ at: near.at, day: seen.day })
    const { course: _none, ...still } = near
    const far = { ...still, at: { lat: 30, lon: -20 } }
    const later = noteSightings({
      ...seen,
      day: seen.day + 3,
      fleet: [far, ...seen.fleet.slice(1)],
    })
    expect(later.sightings?.['sale-rover']).toEqual({ at: near.at, day: seen.day })
  })

  it('forgets her once the hunt is over', () => {
    const seen = noteSightings(hunting(sailingPirate(30)))
    const done = noteSightings({ ...seen, player: { ...seen.player, errands: [] } })
    expect(done.sightings).toBeUndefined()
  })

  it('shows a mark only while she is out of sight', () => {
    const game = { day: 5, sightings: { 'sale-rover': { at: OFFSHORE, day: 2 } } }
    expect(lastSeenMarks(game, [])).toEqual([
      expect.objectContaining({ id: 'sale-rover', name: '«Морський вовк»', when: '3 дні тому' }),
    ])
    expect(lastSeenMarks(game, [{ id: 'sale-rover' }])).toEqual([])
  })
})
