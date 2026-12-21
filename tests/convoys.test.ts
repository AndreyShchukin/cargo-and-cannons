import { describe, expect, it } from 'vitest'
import { CONVOY_UNPAID_DAYS } from '../src/data/convoys.ts'
import { SHIP_TYPES } from '../src/data/ships.ts'
import { xpForLevel } from '../src/engine/career.ts'
import { captainAt } from '../src/engine/fleetCaptains.ts'
import {
  buyConvoyShip,
  convoyCaptainInTavern,
  convoyLoad,
  escapeChance,
  fightChance,
  hireConvoyCaptain,
  idleConvoyIn,
  runConvoys,
  setConvoyOrder,
  setConvoyRoute,
  settleConvoyHere,
  type Convoy,
  type ConvoyRoute,
  type Convoys,
  freshShipName,
  withPlainShipNames,
  withStrandedShipsInPort,
  convoysAllowed,
} from '../src/engine/convoys.ts'
import { PORT_POSITIONS } from '../src/data/map.ts'
import { createMarket } from '../src/engine/market.ts'
import { emptyCargo } from '../src/engine/trade.ts'
import { loadGame, SAVE_KEY } from '../src/state/save.ts'
import {
  armConvoyHere,
  buyConvoyShipHere,
  collectOrderForConvoyHere,
  createGame,
  hireConvoyCaptainHere,
  passDay,
  setConvoyRouteFor,
  type GameState,
  fleetLimitOf,
} from '../src/state/game.ts'

const rich = (game: GameState, gold = 100_000): GameState => ({
  ...game,
  player: { ...game.player, gold },
  quietUntil: 1e9,
  yards: { ...game.yards, gdansk: { ...game.yards.gdansk, stock: ['flyboat', 'hulk', 'flyboat'] } },
})

const route: ConvoyRoute = {
  stops: [
    { port: 'gdansk', buys: [{ good: 'grain', maxPrice: 8 }] },
    { port: 'amsterdam', buys: [{ good: 'cloth', maxPrice: 26 }] },
  ],
  sellMargin: 0.1,
}

const withConvoy = (): GameState => {
  const game = rich(createGame(3, { startPort: 'gdansk' }))
  const bought = buyConvoyShipHere(game, 'flyboat', 'Чайка')
  if (!bought.ok) throw new Error(bought.error)
  const hired = hireConvoyCaptainHere(bought.state)
  if (!hired.ok) throw new Error(hired.error)
  const convoy = hired.state.convoys?.[0]
  if (!convoy) throw new Error('no convoy')
  // a seasoned skipper, whoever the tavern seated that day
  const skipper = { ...convoy, captain: captainAt(convoy.captain?.name ?? 'X', 9, 'sailor') }
  return setConvoyRouteFor({ ...hired.state, convoys: [skipper] }, convoy.id, route)
}

describe('buying a convoy ship', () => {
  it('takes a ship off the yard at full price and leaves her waiting in port', () => {
    const game = rich(createGame(3, { startPort: 'gdansk' }))
    const result = buyConvoyShip({
      convoys: undefined,
      player: game.player,
      yard: game.yards.gdansk,
      portId: 'gdansk',
      type: 'flyboat',
      name: 'Чайка',
      day: 1,
      limit: 2,
    })
    if (!result.ok) throw new Error(result.error)
    expect(result.player.gold).toBe(game.player.gold - SHIP_TYPES.flyboat.price)
    expect(result.yard.stock).toHaveLength(2)
    expect(idleConvoyIn(result.convoys, 'gdansk')?.name).toBe('Чайка')
  })

  it('allows only so many convoys', () => {
    // At level 10, the first title, the fleet holds three ships.
    const fresh = rich(createGame(3, { startPort: 'gdansk' }))
    let game = { ...fresh, career: { ...fresh.career, xp: xpForLevel(10) } }
    expect(fleetLimitOf(game)).toBe(3)
    for (let i = 0; i < fleetLimitOf(game); i++) {
      // the yard builds a fresh flyboat for each, so stock never runs short
      const stocked = {
        ...game,
        yards: { ...game.yards, gdansk: { ...game.yards.gdansk, stock: ['flyboat' as const] } },
      }
      const bought = buyConvoyShipHere(stocked, 'flyboat', '')
      if (!bought.ok) throw new Error(bought.error)
      game = bought.state
    }
    const restocked = {
      ...game,
      yards: { ...game.yards, gdansk: { ...game.yards.gdansk, stock: ['flyboat' as const] } },
    }
    expect(buyConvoyShipHere(restocked, 'flyboat', '')).toEqual({ ok: false, error: 'too-many' })
  })
})

describe('fleet size', () => {
  it('grows by one ship with every title', () => {
    expect(convoysAllowed(1)).toBe(2)
    expect(convoysAllowed(9)).toBe(2)
    expect(convoysAllowed(10)).toBe(3)
    expect(convoysAllowed(60)).toBe(8)
  })
})

describe('sending an ordered ship to the fleet', () => {
  const ordered = (readyDay: number): GameState => {
    const game = rich(createGame(3, { startPort: 'gdansk' }), 50_000)
    return {
      ...game,
      order: { portId: 'gdansk', type: 'hulk', readyDay, paid: 1000 },
    }
  }

  it('pays the rest, keeps the own ship and leaves the new one waiting for a captain', () => {
    const game = ordered(0)
    const result = collectOrderForConvoyHere(game)
    if (!result.ok) throw new Error(result.error)
    const { state } = result
    expect(state.order).toBeUndefined()
    expect(state.ship).toEqual(game.ship)
    expect(state.player.gold).toBe(game.player.gold - (SHIP_TYPES.hulk.price - 1000))
    const waiting = idleConvoyIn(state.convoys, 'gdansk')
    expect(waiting?.ship.type).toBe('hulk')
    expect(waiting?.ship.cannons).toBe(0)
    expect(waiting?.name).not.toBe(game.captain.shipName)
  })

  it('waits until she is built, in the yard that builds her', () => {
    const game = ordered(game0Day() + 5)
    expect(collectOrderForConvoyHere(game)).toEqual({
      ok: false,
      error: 'not-ready',
    })
    const elsewhere = {
      ...ordered(0),
      order: {
        portId: 'lubeck' as const,
        type: 'hulk' as const,
        readyDay: 0,
        paid: 1000,
      },
    }
    expect(collectOrderForConvoyHere(elsewhere)).toEqual({
      ok: false,
      error: 'no-order-here',
    })
  })

  it('refuses when the fleet is full or the purse is short', () => {
    let full = ordered(0)
    for (let i = 0; i < fleetLimitOf(full); i++) {
      const bought = buyConvoyShipHere(full, 'flyboat', '')
      if (!bought.ok) throw new Error(bought.error)
      full = bought.state
    }
    expect(collectOrderForConvoyHere(full)).toEqual({
      ok: false,
      error: 'too-many',
    })
    const poor = { ...ordered(0), player: { ...ordered(0).player, gold: 10 } }
    expect(collectOrderForConvoyHere(poor)).toEqual({
      ok: false,
      error: 'not-enough-gold',
    })
  })
})

const game0Day = (): number => createGame(3, { startPort: 'gdansk' }).day

describe('captains', () => {
  it('the same tavern seats the same captain on the same day', () => {
    expect(convoyCaptainInTavern('gdansk', 5)).toEqual(convoyCaptainInTavern('gdansk', 5))
  })

  it('a captain takes the idle ship and signs on her least crew', () => {
    const game = rich(createGame(3, { startPort: 'gdansk' }))
    const bought = buyConvoyShipHere(game, 'flyboat', 'Чайка')
    if (!bought.ok) throw new Error(bought.error)
    const hired = hireConvoyCaptain(bought.state.convoys, bought.state.player, 'gdansk', 1)
    if (!hired.ok) throw new Error(hired.error)
    expect(hired.convoy.captain).toBeDefined()
    expect(hired.convoy.sailors).toBe(SHIP_TYPES.flyboat.crew.min)
    expect(hired.player.gold).toBeLessThan(bought.state.player.gold)
  })

  it('nobody to hire for without an idle ship here', () => {
    const game = rich(createGame(3, { startPort: 'gdansk' }))
    expect(hireConvoyCaptain(undefined, game.player, 'gdansk', 1).ok).toBe(false)
  })

  it('walks off after days unpaid', () => {
    const game = withConvoy()
    let convoys: Convoys | undefined = game.convoys
    let player = { ...game.player, gold: 0 }
    let quit: string[] = []
    for (let day = 0; day < CONVOY_UNPAID_DAYS; day++) {
      const result = runConvoys(convoys, game.market, player, game.estate, 10 + day)
      convoys = result.convoys
      player = result.player
      quit = result.quit
    }
    expect(quit).toHaveLength(1)
    expect(convoys?.[0]?.captain).toBeUndefined()
  })

  it('unpaid at sea, sails on and walks off only in port, where a new one can be hired', () => {
    let game = withConvoy()
    for (let day = 0; day < 20 && !game.convoys?.[0]?.course; day++) game = passDay(game).state
    expect(game.convoys?.[0]?.course).toBeDefined()
    let convoys: Convoys | undefined = game.convoys
    let player = { ...game.player, gold: 0 }
    let left = false
    for (let day = 0; day < 40 && !left; day++) {
      const result = runConvoys(convoys, game.market, player, game.estate, game.day + day)
      convoys = result.convoys
      player = result.player
      const ship = convoys?.[0]
      if (!ship?.captain) {
        left = true
        expect(ship?.port).toBeDefined()
        expect(ship?.course).toBeUndefined()
      }
    }
    expect(left).toBe(true)
    const port = convoys?.[0]?.port
    if (!port) throw new Error('no port')
    expect(idleConvoyIn(convoys, port)).toBeDefined()
  })

  it('a ship an old save left adrift without a captain is brought into port', () => {
    const game = withConvoy()
    const ship = game.convoys?.[0]
    if (!ship) throw new Error('no convoy')
    const { captain: _c, port: _p, ...rest } = ship
    const adrift: Convoy = { ...rest, at: { lat: 50, lon: 0 }, sailors: 0 }
    const [fixed] = withStrandedShipsInPort([adrift]) ?? []
    expect(fixed?.port).toBeDefined()
    expect(fixed?.course).toBeUndefined()
    if (!fixed?.port) throw new Error('no port')
    expect(fixed.at).toEqual(PORT_POSITIONS[fixed.port])
    expect(idleConvoyIn([fixed], fixed.port)).toBeDefined()
  })

  it('leaves ships under a captain and idle ships in port alone', () => {
    const game = withConvoy()
    expect(withStrandedShipsInPort(game.convoys)).toBe(game.convoys)
  })
})

describe('sailing a route', () => {
  it('buys at the first stop, sails, sells at the second and brings money in', () => {
    let game = withConvoy()
    const start = game.player.gold
    let sawCargo = false
    let sold = false
    for (let day = 0; day < 60; day++) {
      game = passDay(game).state
      const convoy = game.convoys?.[0]
      if (convoy && convoyLoad(convoy.cargo) > 0) sawCargo = true
      if (convoy?.log.some((entry) => entry.sold.length > 0)) sold = true
    }
    expect(sawCargo).toBe(true)
    expect(sold).toBe(true)
    expect(game.convoys?.[0]?.earned).toBeGreaterThan(0)
    // the player's own ship costs too, so compare against a game without a convoy
    let plain = rich(createGame(3, { startPort: 'gdansk' }))
    plain = { ...plain, player: { ...plain.player, gold: start } }
    for (let day = 0; day < 60; day++) plain = passDay(plain).state
    expect(game.player.gold).toBeGreaterThan(plain.player.gold)
  })

  it('shares the hold among the goods it buys in one port', () => {
    const game = withConvoy()
    const convoy = game.convoys?.[0]
    if (!convoy) throw new Error('no convoy')
    const twoGoods = {
      ...convoy,
      route: {
        ...convoy.route!,
        stops: [
          {
            port: 'gdansk' as const,
            buys: [
              { good: 'grain' as const, maxPrice: 50 },
              { good: 'wood' as const, maxPrice: 50 },
            ],
          },
          { port: 'amsterdam' as const },
        ],
      },
    }
    const result = runConvoys([twoGoods], createMarket(), game.player, game.estate, 5)
    const cargo = result.convoys[0]!.cargo
    const hold = SHIP_TYPES[convoy.ship.type].hold
    expect(cargo.grain?.quantity).toBe(Math.floor(hold / 2))
    expect(cargo.wood?.quantity).toBe(hold - Math.floor(hold / 2))
  })

  it('opens old routes with their one good as a list of one', () => {
    const game = withConvoy()
    const old = {
      ...game,
      convoys: game.convoys!.map((convoy) => ({
        ...convoy,
        route: {
          sellMargin: 0.1,
          stops: [{ port: 'gdansk', buy: { good: 'grain', maxPrice: 8 } }, { port: 'amsterdam' }],
        },
      })),
    }
    const data = new Map([[SAVE_KEY, JSON.stringify({ ...old, version: 35 })]])
    const storage = {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: () => undefined,
      removeItem: () => undefined,
    }
    expect(loadGame(storage)?.convoys?.[0]?.route?.stops).toEqual([
      { port: 'gdansk', buys: [{ good: 'grain', maxPrice: 8 }] },
      { port: 'amsterdam' },
    ])
  })

  it('sells only above the margin over what it paid', () => {
    const game = withConvoy()
    const convoy = game.convoys?.[0]
    if (!convoy) throw new Error('no convoy')
    // grain bought dear: the cheap market in Gdansk will not pay the margin
    const loaded = [{ ...convoy, cargo: { wine: { quantity: 50, averageCost: 1000 } } }]
    const result = runConvoys(loaded, createMarket(), game.player, game.estate, 5)
    expect(result.convoys[0]?.cargo.wine?.quantity).toBe(50)
  })

  it('a new route starts from the port she lies in', () => {
    const game = withConvoy()
    const convoy = game.convoys?.[0]
    if (!convoy) throw new Error('no convoy')
    const turned = setConvoyRoute(game.convoys, convoy.id, {
      ...route,
      stops: [...route.stops].reverse(),
    })
    expect(turned[0]?.next).toBe(1)
  })

  it('a ship can be sold back to the yard where she lies, cargo and all', () => {
    const game = withConvoy()
    const convoy = game.convoys?.[0]
    if (!convoy) throw new Error('no convoy')
    const loaded = [{ ...convoy, cargo: { grain: { quantity: 20, averageCost: 5 } } }]
    const sold = settleConvoyHere({ ...game, convoys: loaded }, convoy.id, 'gdansk', 'sell', 5)
    if (!sold.ok) throw new Error(sold.error)
    expect(sold.convoys).toHaveLength(0)
    expect(sold.cargo).toBeGreaterThan(0)
    expect(sold.ship).toBeGreaterThan(0)
    expect(sold.player.gold).toBe(game.player.gold + sold.cargo + sold.ship)
    expect(sold.market.gdansk.grain).toBeGreaterThan(game.market.gdansk.grain)
  })

  it('paying off the crew on the spot leaves the ship idle in port', () => {
    const game = withConvoy()
    const convoy = game.convoys?.[0]
    if (!convoy) throw new Error('no convoy')
    const done = settleConvoyHere(game, convoy.id, 'gdansk', 'dismiss', 5)
    if (!done.ok) throw new Error(done.error)
    expect(done.convoys[0]?.captain).toBeUndefined()
    expect(done.convoys[0]?.sailors).toBe(0)
    expect(done.convoys[0]?.route).toBeUndefined()
    expect(idleConvoyIn(done.convoys, 'gdansk')?.id).toBe(convoy.id)
  })

  it('a ship elsewhere cannot be settled on the spot', () => {
    const game = withConvoy()
    const convoy = game.convoys?.[0]
    if (!convoy) throw new Error('no convoy')
    const done = settleConvoyHere(game, convoy.id, 'amsterdam', 'sell', 5)
    expect(done.ok).toBe(false)
  })
})

describe('orders by letter', () => {
  const sailUntil = (start: GameState, done: (game: GameState) => boolean): GameState => {
    let game = start
    for (let day = 0; day < 80 && !done(game); day++) game = passDay(game).state
    return game
  }

  it('a recalled ship sails to the port and waits there', () => {
    const start = withConvoy()
    const convoy = start.convoys?.[0]
    if (!convoy) throw new Error('no convoy')
    const ordered = {
      ...start,
      convoys: setConvoyOrder(start.convoys, convoy.id, { kind: 'recall', port: 'amsterdam' }),
    }
    expect(ordered.convoys[0]?.route).toBeUndefined()
    const game = sailUntil(ordered, (g) => g.convoys?.[0]?.order === undefined)
    const after = game.convoys?.[0]
    expect(after?.port).toBe('amsterdam')
    expect(after?.captain).toBeDefined()
    expect(after?.course).toBeUndefined()
    // and stays put
    const later = passDay(passDay(game).state).state.convoys?.[0]
    expect(later?.port).toBe('amsterdam')
  })

  it('a captain sent to sell sails there, sells up and the money reaches the player', () => {
    const start = withConvoy()
    const convoy = start.convoys?.[0]
    if (!convoy) throw new Error('no convoy')
    const ordered = {
      ...start,
      convoys: setConvoyOrder(start.convoys, convoy.id, { kind: 'sell', port: 'amsterdam' }),
    }
    let sold = false
    let game: GameState = ordered
    for (let day = 0; day < 80 && !sold; day++) {
      const passed = passDay(game)
      if (passed.convoysSold) {
        expect(passed.convoysSold[0]?.port).toBe('amsterdam')
        expect(passed.convoysSold[0]?.ducats).toBeGreaterThan(0)
        sold = true
      }
      game = passed.state
    }
    expect(sold).toBe(true)
    expect(game.convoys).toHaveLength(0)
  })

  it('a captain sent to disband pays off his men in that port', () => {
    const start = withConvoy()
    const convoy = start.convoys?.[0]
    if (!convoy) throw new Error('no convoy')
    const ordered = {
      ...start,
      convoys: setConvoyOrder(start.convoys, convoy.id, { kind: 'dismiss', port: 'amsterdam' }),
    }
    const game = sailUntil(ordered, (g) => !g.convoys?.[0]?.captain)
    expect(game.convoys?.[0]?.port).toBe('amsterdam')
    expect(game.convoys?.[0]?.sailors).toBe(0)
  })

  it('dropping the route at sea sends her on to port instead of drifting', () => {
    let game = withConvoy()
    for (let day = 0; day < 10 && !game.convoys?.[0]?.course; day++) game = passDay(game).state
    const convoy = game.convoys?.[0]
    if (!convoy?.course) throw new Error('never left port')
    const dropped = setConvoyRoute(game.convoys, convoy.id, undefined)
    expect(dropped[0]?.order?.kind).toBe('recall')
    expect(dropped[0]?.course).toBeUndefined()
  })
})

describe('warehouses on the route', () => {
  const stocked = (): GameState => {
    const game = withConvoy()
    const warehouse = emptyCargo()
    return {
      ...game,
      estate: {
        ...game.estate,
        warehouses: {
          gdansk: { ...warehouse, wood: { quantity: 80, averageCost: 5 } },
          amsterdam: emptyCargo(),
        },
      },
    }
  }

  it('carries marked units between warehouses without changing their count', () => {
    let game = stocked()
    const convoy = game.convoys?.[0]
    const goods = game.estate.warehouses.gdansk
    if (!convoy || !goods) throw new Error('missing convoy or warehouse')
    game.estate.warehouses.gdansk = { ...goods, wood: { ...goods.wood, smuggled: 12 } }
    game = setConvoyRouteFor(game, convoy.id, {
      stops: [
        { port: 'gdansk', load: 'wood' },
        { port: 'amsterdam', unload: 'wood' },
      ],
      sellMargin: 0.1,
    })
    for (let i = 0; i < 40 && !game.estate.warehouses.amsterdam?.wood.quantity; i++)
      game = passDay(game).state
    expect(game.estate.warehouses.amsterdam?.wood.smuggled).toBe(12)
    expect(game.estate.warehouses.gdansk?.wood.smuggled).toBeUndefined()
  })

  it('takes a good from the warehouse and leaves another in one', () => {
    let game = stocked()
    const convoy = game.convoys?.[0]
    if (!convoy) throw new Error('no convoy')
    game = setConvoyRouteFor(game, convoy.id, {
      stops: [
        { port: 'gdansk', load: 'wood', buys: [{ good: 'grain', maxPrice: 8 }] },
        { port: 'amsterdam', unload: 'grain' },
      ],
      sellMargin: 0.1,
    })
    let loaded = false
    for (let day = 0; day < 40; day++) {
      game = passDay(game).state
      if (game.convoys?.[0]?.log.some((entry) => entry.loaded)) loaded = true
    }
    expect(loaded).toBe(true)
    expect(game.estate.warehouses.gdansk?.wood.quantity).toBeLessThan(80)
    // the grain went into the Amsterdam warehouse instead of being sold
    expect(game.estate.warehouses.amsterdam?.grain.quantity).toBeGreaterThan(0)
  })

  it('keeps at most four stops', () => {
    const game = withConvoy()
    const convoy = game.convoys?.[0]
    if (!convoy) throw new Error('no convoy')
    const ports = ['gdansk', 'amsterdam', 'london', 'bergen', 'lubeck'] as const
    const set = setConvoyRouteFor(game, convoy.id, {
      stops: ports.map((port) => ({ port })),
      sellMargin: 0.1,
    })
    expect(set.convoys?.[0]?.route?.stops).toHaveLength(4)
  })

  it('sails a round of three ports in order', () => {
    let game = withConvoy()
    const convoy = game.convoys?.[0]
    if (!convoy) throw new Error('no convoy')
    game = setConvoyRouteFor(game, convoy.id, {
      stops: [{ port: 'gdansk' }, { port: 'lubeck' }, { port: 'bergen' }],
      sellMargin: 0.1,
    })
    const calls: string[] = []
    for (let day = 0; day < 60; day++) {
      game = passDay(game).state
      const last = game.convoys?.[0]?.log.at(-1)
      if (last?.port && last.day === game.day && calls.at(-1) !== last.port) calls.push(last.port)
    }
    expect(calls.slice(0, 4)).toEqual(['gdansk', 'lubeck', 'bergen', 'gdansk'])
  })
})

describe('pirates and convoys', () => {
  const docked = () => {
    const game = withConvoy()
    const convoy = game.convoys?.[0]
    if (!convoy) throw new Error('no convoy')
    return { game, convoy }
  }

  it('a faster ship runs more often, and guns win more fights', () => {
    const { convoy } = docked()
    const armed = { ...convoy, ship: { ...convoy.ship, cannons: 4 } }
    expect(fightChance(armed, 'sale-rover')).toBeGreaterThan(fightChance(convoy, 'sale-rover'))
    expect(escapeChance(convoy, 'sale-rover')).toBeGreaterThanOrEqual(0.15)
    expect(escapeChance(convoy, 'sale-rover')).toBeLessThanOrEqual(0.8)
  })

  it('a pirate alongside sooner or later goes after a ship at sea', () => {
    const { game, convoy } = docked()
    const pirate = game.fleet.find((ship) => ship.id === 'sale-rover')
    if (!pirate) throw new Error('no pirate')
    const atSea = {
      ...convoy,
      course: { path: { points: [pirate.at, pirate.at], distance: 1000 }, sailed: 0 },
      at: pirate.at,
    }
    const fleet = [{ ...pirate, restDays: 0 }]
    const raided = Array.from({ length: 30 }, (_, day) =>
      runConvoys([atSea], game.market, game.player, game.estate, 100 + day, fleet),
    ).filter((day) => day.raids.length > 0)
    expect(raided.length).toBeGreaterThan(0)
    const robbed = raided.find((day) => day.raids[0]?.outcome === 'robbed')
    if (robbed) expect(convoyLoad(robbed.convoys[0]?.cargo ?? {})).toBe(0)
  })

  it('cannons can be mounted while she lies in the player’s port', () => {
    const { game, convoy } = docked()
    const armed = armConvoyHere(game, convoy.id, 2)
    if (!armed.ok) throw new Error(armed.error)
    expect(armed.state.convoys?.[0]?.ship.cannons).toBe(2)
    expect(armConvoyHere(armed.state, convoy.id, 99).ok).toBe(false)
  })
})

describe('ship names', () => {
  it('gives a convoy ship a plain name, never the flagship one with a number', () => {
    const name = freshShipName(['Надія'], 0)
    expect(name).not.toMatch(/\d/)
    expect(name).not.toBe('Надія')
  })

  it('never repeats a name already on a stern', () => {
    const first = freshShipName(['Надія'], 3)
    expect(freshShipName(['Надія', first], 3)).not.toBe(first)
  })

  it('renames «Надія 2» from an older game', () => {
    const renamed = withPlainShipNames(
      [{ name: 'Надія 2', since: 5 } as Convoy, { name: 'Пелікан', since: 9 } as Convoy],
      'Надія',
    )
    expect(renamed?.[0]?.name).not.toMatch(/Надія|\d/)
    expect(renamed?.[1]?.name).toBe('Пелікан')
  })
})
