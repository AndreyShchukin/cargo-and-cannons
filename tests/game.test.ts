import { describe, expect, it } from 'vitest'
import { STARTING_GOLD } from '../src/data/player.ts'
import { createMarket } from '../src/engine/market.ts'
import { emptyCargo, quoteBuy } from '../src/engine/trade.ts'
import {
  GAME_STATE_VERSION,
  STARTING_PORT,
  advanceDay,
  buyGoods,
  buyWorkshopHere,
  passDay,
  storeGoodsHere,
  takeGoodsHere,
  type EstateOutcome,
  createGame as newGame,
  planVoyage,
  daysToGo,
  dropAnchor,
  isDrifting,
  sailDay,
  sailTo,
  sellGoods,
  setCourse,
  shipPosition,
  toPort,
  type GameState,
  type SailOutcome,
  type TradeOutcome,
} from '../src/state/game.ts'
import type { PortId } from '../src/data/ports.ts'
import { WORKSHOPS } from '../src/data/workshops.ts'
import { isExplored } from '../src/engine/fog.ts'
import { PORT_POSITIONS } from '../src/data/map.ts'
import { createEstate } from '../src/engine/production.ts'
import { fixAlong } from '../src/engine/voyage.ts'
import { SHIP_TYPES } from '../src/data/ships.ts'
import { DRIFT_SPEED } from '../src/data/crew.ts'

/** A new game whose pirates leave the ship alone, for tests about other things. */
const createGame = (seed: number) => ({ ...newGame(seed), quietUntil: 1e9 })

const expectSailed = (outcome: SailOutcome) => {
  if (!outcome.ok) throw new Error(`sail failed: ${outcome.error}`)
  return outcome
}

/** Full crew and two months' food: storms on a long way must not leave her drifting elsewhere. */
const seaworthy = (state: GameState): GameState => {
  const sailors = SHIP_TYPES[state.ship.type].crew.max
  return {
    ...state,
    crew: { ...state.crew, sailors },
    stores: { ...state.stores, provisions: sailors * 60 },
  }
}

const sailed = (state: GameState, to: PortId): GameState =>
  expectSailed(sailTo(state, toPort(to))).state

const expectCourse = (outcome: ReturnType<typeof setCourse>): GameState => {
  if (!outcome.ok) throw new Error(`course failed: ${outcome.error}`)
  return outcome.state
}

const expectOk = (outcome: TradeOutcome) => {
  if (!outcome.ok) throw new Error(`trade failed: ${outcome.error}`)
  return outcome
}

describe('createGame', () => {
  it('starts on day 1 in the starting port with a fresh market and player', () => {
    const game = createGame(1)
    expect(game.version).toBe(GAME_STATE_VERSION)
    expect(game.day).toBe(1)
    expect(game.location).toEqual(toPort(STARTING_PORT))
    expect(game.market).toEqual(createMarket())
    expect(game.player.gold).toBe(STARTING_GOLD)
  })

  it('survives a JSON round trip unchanged', () => {
    const game = advanceDay(createGame(5))
    expect(JSON.parse(JSON.stringify(game))).toEqual(game)
  })
})

describe('buyGoods and sellGoods', () => {
  it('trade in the current port', () => {
    const game = sailed(seaworthy(createGame(3)), 'gdansk')
    const expected = quoteBuy(game.market, 'gdansk', 'grain', 10)
    const bought = expectOk(buyGoods(game, 'grain', 10))
    expect(bought.total).toBe(expected)
    expect(bought.state.market.gdansk.grain).toBe(game.market.gdansk.grain - 10)
    expect(bought.state.market.lisbon.grain).toBe(game.market.lisbon.grain)
  })

  it('carry goods to another port and sell them there', () => {
    const bought = expectOk(buyGoods(createGame(1), 'wine', 10))
    const arrived = sailed(bought.state, 'gdansk')
    // A storm on the way may wash some of it overboard.
    const left = arrived.player.cargo.wine.quantity
    expect(left).toBeGreaterThan(0)
    const sold = expectOk(sellGoods(arrived, 'wine', left))
    expect(sold.profit).toBeGreaterThan(0)
    expect(sold.state.player.cargo.wine.quantity).toBe(0)
  })

  it('pass trade errors through', () => {
    expect(sellGoods(createGame(1), 'wine', 1)).toEqual({ ok: false, error: 'not-enough-cargo' })
  })
})

describe('advanceDay', () => {
  it('moves the day forward and lets drained stock recover', () => {
    const bought = expectOk(buyGoods(createGame(1), 'wine', 30))
    const next = advanceDay(bought.state)
    expect(next.day).toBe(2)
    expect(next.market.lisbon.wine).toBeGreaterThan(bought.state.market.lisbon.wine)
    expect(next.rngState).not.toBe(bought.state.rngState)
  })

  it('is deterministic for the same seed and actions', () => {
    const run = (seed: number) =>
      advanceDay(advanceDay(expectOk(buyGoods(createGame(seed), 'wine', 30)).state))
    expect(run(9)).toEqual(run(9))
    expect(run(9)).not.toEqual(run(10))
  })
})

describe('sailTo', () => {
  it('takes the planned number of days and arrives in the destination', () => {
    const game = createGame(3)
    const days = planVoyage(game, toPort('madeira'))?.days ?? 0
    const { state, plan } = expectSailed(sailTo(game, toPort('madeira')))
    expect(plan.days).toBe(days)
    // A storm can slow her by a day, a fair wind speed her by one.
    expect(Math.abs(state.day - (game.day + days))).toBeLessThanOrEqual(1)
    expect(state.location).toEqual(toPort('madeira'))
    expect(state.voyage).toBeUndefined()
  })

  it('lets markets recover while the ship is at sea', () => {
    const bought = expectOk(buyGoods(createGame(1), 'wine', 30)).state
    const there = sailed(bought, 'antwerp')
    expect(there.market.lisbon.wine).toBeGreaterThan(bought.market.lisbon.wine)
  })

  it('remembers the market of the port it left, as it was on departure', () => {
    const bought = expectOk(buyGoods(createGame(1), 'wine', 30)).state
    const there = sailed(bought, 'antwerp')
    expect(there.seenMarkets.lisbon).toEqual({ day: 1, stocks: bought.market.lisbon })
    expect(there.seenMarkets.antwerp).toBeUndefined()
  })

  it('refreshes the memory on every departure', () => {
    const back = sailed(sailed(seaworthy(createGame(1)), 'antwerp'), 'lisbon')
    const again = sailed(back, 'antwerp')
    expect(again.seenMarkets.lisbon?.day).toBe(back.day)
    expect(again.seenMarkets.antwerp?.day).toBeLessThan(back.day)
  })

  it('refuses to sail to the port it is in', () => {
    expect(sailTo(createGame(1), toPort('lisbon'))).toEqual({ ok: false, error: 'already-there' })
  })
})

describe('sailing anywhere at sea', () => {
  const openSea = { kind: 'sea', at: { lat: 45, lon: -12 } } as const

  it('sets a course without passing time, remembering the market left behind', () => {
    const game = createGame(1)
    const state = expectCourse(setCourse(game, openSea))
    expect(state.day).toBe(game.day)
    expect(state.location).toEqual({ kind: 'sea', at: shipPosition(game) })
    expect(state.voyage?.destination).toEqual(openSea)
    expect(state.seenMarkets.lisbon).toEqual({ day: 1, stocks: game.market.lisbon })
  })

  it('moves a day of sailing each day and lies at anchor at the destination', () => {
    let state = expectCourse(setCourse(createGame(1), openSea))
    const days = daysToGo(state)
    expect(days).toBeGreaterThan(1)
    const first = sailDay(state)
    expect(first.arrived).toBeUndefined()
    expect(first.state.location.kind).toBe('sea')
    expect(shipPosition(first.state)).not.toEqual(shipPosition(state))
    expect(daysToGo(first.state)).toBe(days - 1)
    state = first.state
    // Calm seas: no storm or fair wind changes the day's run or thins the crew.
    const calm = (sailing: GameState): GameState => ({
      ...sailing,
      run: 1,
      crew: first.state.crew,
      shipSpeed: first.state.shipSpeed,
    })
    for (let day = 1; day < days - 1; day++) state = sailDay(calm(state)).state
    const last = sailDay(calm(state))
    expect(last.arrived).toEqual(openSea)
    expect(last.state.location).toEqual(openSea)
    expect(last.state.voyage).toBeUndefined()
  })

  it('can stop at sea, refuses to trade there, and sails on to a port', () => {
    const under = expectCourse(setCourse(createGame(1), toPort('antwerp')))
    const stopped = dropAnchor(sailDay(under).state)
    expect(stopped.voyage).toBeUndefined()
    expect(stopped.location.kind).toBe('sea')
    expect(buyGoods(stopped, 'wine', 1)).toEqual({ ok: false, error: 'at-sea' })
    expect(passDay(stopped).state.location).toEqual(stopped.location)
    const there = expectSailed(sailTo(stopped, toPort('antwerp'))).state
    expect(there.location).toEqual(toPort('antwerp'))
  })

  it('turns partway through a day from where the ship is, without jumping back', () => {
    // Seed 3: two calm days, no storm card to stop her partway.
    const under = sailDay(expectCourse(setCourse(seaworthy(createGame(3)), toPort('antwerp')))).state
    const course = under.voyage?.course
    if (!course) throw new Error('Expected a voyage')
    const milesToday = under.shipSpeed * 0.4
    const at = fixAlong(course.path, course.sailed + milesToday).at
    const turned = expectCourse(setCourse(under, openSea, { at, milesToday }))
    expect(turned.day).toBe(under.day)
    expect(turned.location).toEqual({ kind: 'sea', at })
    const newCourse = turned.voyage?.course
    if (!newCourse) throw new Error('Expected a new course')
    expect(newCourse.path.points[0]).toEqual(at)
    // What is left of today is sailed on the new course.
    expect(newCourse.sailed + milesToday).toBe(0)
    const next = sailDay(turned).state.voyage?.course
    expect(next?.sailed).toBeCloseTo(under.shipSpeed * 0.6)
  })

  it('drops anchor where the ship is partway through a day', () => {
    const under = expectCourse(setCourse(createGame(1), toPort('antwerp')))
    const course = under.voyage?.course
    if (!course) throw new Error('Expected a voyage')
    const at = fixAlong(course.path, 30).at
    const stopped = dropAnchor(under, { at, milesToday: 30 })
    expect(stopped.location).toEqual({ kind: 'sea', at })
    expect(stopped.voyage).toBeUndefined()
  })

  it('refuses a destination far inland', () => {
    const madrid = { kind: 'sea', at: { lat: 40.4, lon: -3.7 } } as const
    expect(setCourse(createGame(1), madrid)).toEqual({ ok: false, error: 'no-sea-path' })
  })

  it('survives a JSON round trip in the middle of a voyage', () => {
    const state = sailDay(expectCourse(setCourse(createGame(1), toPort('genoa')))).state
    expect(JSON.parse(JSON.stringify(state))).toEqual(state)
  })
})

describe('fog of the map', () => {
  it('starts with only the home waters seen', () => {
    const game = createGame(1)
    expect(isExplored(game.explored, PORT_POSITIONS.lisbon)).toBe(true)
    expect(isExplored(game.explored, PORT_POSITIONS.madeira)).toBe(false)
    expect(isExplored(game.explored, PORT_POSITIONS.gdansk)).toBe(false)
  })

  it('lifts along the way the ship sailed', () => {
    const there = sailed(seaworthy(createGame(3)), 'gdansk')
    expect(isExplored(there.explored, PORT_POSITIONS.gdansk)).toBe(true)
    expect(isExplored(there.explored, { lat: 50.5, lon: 0.5 })).toBe(true) // the Channel
    expect(isExplored(there.explored, PORT_POSITIONS.genoa)).toBe(false)
  })

  it('lifts day by day, not ahead of the ship', () => {
    const under = expectCourse(setCourse(createGame(1), toPort('gdansk')))
    const dayOne = sailDay(under).state
    expect(isExplored(dayOne.explored, shipPosition(dayOne))).toBe(true)
    expect(isExplored(dayOne.explored, PORT_POSITIONS.gdansk)).toBe(false)
  })
})

describe('workshops in the game', () => {
  const expectDone = <E>(outcome: EstateOutcome<E>): GameState => {
    if (!outcome.ok) throw new Error(`failed: ${String(outcome.error)}`)
    return outcome.state
  }

  /** A rich player in Gdansk who owns the distillery and has 100 grain in the hold. */
  const distilleryOwner = (): GameState => {
    const start = createGame(5)
    // A full crew: storms or sickness on the long way must not leave her drifting elsewhere.
    const manned = { ...start, crew: { sailors: SHIP_TYPES[start.ship.type].crew.max } }
    const inGdansk = { ...sailed(manned, 'gdansk') }
    // An empty hold: a wreck on the way may have filled it with free goods.
    const player = { ...inGdansk.player, gold: 10_000, cargo: emptyCargo() }
    const rich = { ...inGdansk, player }
    const owner = expectDone(buyWorkshopHere(rich, 'distillery'))
    return expectOk(buyGoods(owner, 'grain', 100)).state
  }

  it('starts with no workshops', () => {
    expect(createGame(1).estate).toEqual(createEstate())
  })

  it('buys a workshop only in its own port', () => {
    const rich = { ...createGame(1), player: { ...createGame(1).player, gold: 10_000 } }
    expect(buyWorkshopHere(rich, 'distillery')).toEqual({ ok: false, error: 'wrong-port' })
    const owner = distilleryOwner()
    expect(owner.estate.workshops).toEqual(['distillery'])
    expect(owner.player.gold).toBeLessThan(10_000 - WORKSHOPS.distillery.price)
  })

  it('produces every day the player waits in port', () => {
    const stocked = expectDone(storeGoodsHere(distilleryOwner(), 'grain', 100))
    const { state, made } = passDay(stocked)
    expect(made).toEqual({ distillery: 10 })
    expect(state.estate.warehouses.gdansk?.brandy.quantity).toBe(10)
    const loaded = expectDone(takeGoodsHere(state, 'brandy', 10))
    expect(loaded.player.cargo.brandy.quantity).toBe(10)
  })

  it('keeps producing while the ship is away and reports the total on arrival', () => {
    const stocked = expectDone(storeGoodsHere(distilleryOwner(), 'grain', 100))
    const { state, made, plan } = expectSailed(sailTo(stocked, toPort('lisbon')))
    const expected = Math.min(50, plan.days * WORKSHOPS.distillery.outputPerDay)
    expect(made).toEqual({ distillery: expected })
    expect(state.estate.warehouses.gdansk?.brandy.quantity).toBe(expected)
  })

  it('moves goods only where the player has a warehouse', () => {
    const owner = distilleryOwner()
    // Signed on and victualled afresh: hands or food lost on the way to Gdansk must not
    // leave her drifting into another port.
    const sailors = SHIP_TYPES[owner.ship.type].crew.max
    const manned = {
      ...owner,
      crew: { ...owner.crew, sailors },
      stores: { ...owner.stores, provisions: sailors * 60 },
    }
    const inLisbon = sailed(manned, 'lisbon')
    expect(inLisbon.location).toEqual(toPort('lisbon'))
    expect(storeGoodsHere(inLisbon, 'grain', 1)).toEqual({ ok: false, error: 'no-warehouse' })
  })

  it('survives a JSON round trip with workshops', () => {
    const stocked = expectDone(storeGoodsHere(distilleryOwner(), 'grain', 100))
    const state = advanceDay(stocked)
    expect(JSON.parse(JSON.stringify(state))).toEqual(state)
  })
})

describe('a ship short of hands', () => {
  /** Off the Portuguese coast with too few sailors, pirates kept away. */
  const shortAtSea = (): GameState => {
    const game = { ...createGame(1), quietUntil: 1e9 }
    return {
      ...game,
      crew: { sailors: SHIP_TYPES[game.ship.type].crew.min - 1 },
      location: { kind: 'sea', at: { lat: 39.2, lon: -10.2 } },
    }
  }

  it('cannot leave port', () => {
    const game = createGame(1)
    const short = { ...game, crew: { sailors: SHIP_TYPES[game.ship.type].crew.min - 1 } }
    expect(setCourse(short, toPort('antwerp'))).toEqual({ ok: false, error: 'short-handed' })
  })

  it('at sea only drifts, slowly, to the nearest port, and cannot be steered or anchored', () => {
    const drifting = expectCourse(setCourse(shortAtSea(), toPort('antwerp')))
    expect(isDrifting(drifting)).toBe(true)
    expect(drifting.voyage?.destination).toEqual(toPort('lisbon'))
    expect(drifting.shipSpeed).toBe(DRIFT_SPEED)
    expect(setCourse(drifting, toPort('genoa'))).toEqual({ ok: false, error: 'drifting' })
    expect(dropAnchor(drifting)).toBe(drifting)
  })

  it('reaches that port after days of drifting', () => {
    const drifting = expectCourse(setCourse(shortAtSea(), toPort('antwerp')))
    const arrived = expectSailed(sailTo(drifting, toPort('antwerp'))).state
    expect(arrived.location).toEqual(toPort('lisbon'))
    expect(arrived.day - drifting.day).toBeGreaterThan(1)
  })

  it('starts drifting the day she loses hands under way', () => {
    const game = createGame(1)
    const underWay = expectCourse(setCourse(game, toPort('antwerp')))
    const short = { ...underWay, crew: { sailors: SHIP_TYPES[game.ship.type].crew.min - 1 } }
    const next = sailDay(short).state
    expect(isDrifting(next)).toBe(true)
    expect(next.voyage?.destination).toEqual(toPort('lisbon'))
  })
})
