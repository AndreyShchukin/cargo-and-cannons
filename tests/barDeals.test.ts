import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { DAMP_KEEPS, OFFER_KINDS, REACH_DAYS, TIP_AHEAD, type OfferKind } from '../src/data/bar.ts'
import { PORT_IDS, type PortId } from '../src/data/ports.ts'
import { SHIP_TYPES } from '../src/data/ships.ts'
import { comingShortage, seatOn } from '../src/engine/bar.ts'
import { nearestPorts } from '../src/engine/passengers.ts'
import { NEAR_PORTS, SAILOR_TABLES, sailorsIn } from '../src/engine/rumours.ts'
import { advanceTowns, isGlut, townsOf } from '../src/engine/towns.ts'
import {
  barOffer,
  collectWager,
  loadToHeard,
  newsHere,
  openTips,
  openWager,
  takeBarOffer,
  usualRun,
  wagerWonHere,
} from '../src/state/bar.ts'
import { buyGoods, createGame, hearRumour, type GameState } from '../src/state/game.ts'
import { loadGame, saveGame } from '../src/state/save.ts'
import { barGuestsAt } from '../src/ui/bar/barGuests.ts'
import { BarTalk } from '../src/ui/bar/BarTalk.tsx'
import { CaptainDesk } from '../src/ui/desk/CaptainDesk.tsx'

const START = createGame(7, {})

const inPort = (portId: PortId, day: number, from: GameState = START): GameState => ({
  ...from,
  day,
  location: { kind: 'port', portId },
})

/** A rich captain in a port where today's guest has this kind of business. */
const withOffer = (kind: OfferKind, test: (game: GameState) => boolean = () => true): GameState => {
  const rich = {
    ...START,
    player: { ...START.player, gold: 20_000, holdCapacity: SHIP_TYPES.fluyt.hold },
  }
  for (let day = 2; day < 400; day++)
    for (const portId of ['lisbon', 'genoa', 'amsterdam', 'london'] as const) {
      const game = inPort(portId, day, rich)
      if (barOffer(game)?.kind === kind && test(game)) return game
    }
  throw new Error(`No ${kind}`)
}

const taken = (game: GameState) => {
  const outcome = takeBarOffer(game)
  if (!outcome.ok) throw new Error(outcome.error)
  return outcome
}

const talkText = (game: GameState, portId: PortId, id: string): string => {
  const guest = barGuestsAt(game, portId).find((each) => each.id === id)
  if (!guest) throw new Error(`No ${id}`)
  const nothing = () => {}
  return renderToStaticMarkup(
    createElement(BarTalk, {
      game,
      portId,
      guest,
      onHear: nothing,
      onPayPilot: nothing,
      onPayDiver: nothing,
      onTellTale: nothing,
      onDeal: nothing,
      onCollectWager: nothing,
      onLeave: nothing,
    }),
  )
}

describe('sailors from nearby', () => {
  it.each(PORT_IDS)('%s always has one, and never the same port twice', (portId) => {
    const near = nearestPorts(portId, NEAR_PORTS).map((each) => each.portId)
    for (let day = 2; day < 60; day++) {
      const from = sailorsIn(portId, day)
      expect(near).toContain(from[0])
      expect(new Set(from).size).toBe(SAILOR_TABLES)
      expect(from).not.toContain(portId)
    }
  })

  it('names the best load only once treated', () => {
    const game = inPort('lisbon', 2)
    const [near] = sailorsIn('lisbon', 2)
    if (!near) throw new Error('No sailor')
    expect(loadToHeard(game, near)).toBeUndefined()
    const heard = hearRumour(game, near)
    if (!heard.ok) throw new Error(heard.error)
    const load = loadToHeard(heard.state, near)
    if (load) expect(load.net).toBeLessThan(load.revenue - load.cost)
    expect(talkText(heard.state, 'lisbon', near)).toContain('Найкращий вантаж туди')
  })
})

describe('the keeper’s advice', () => {
  const withNews = (good: 'salt', cause: 'war', portId: PortId): GameState => ({
    ...inPort('lisbon', 10),
    towns: { ...townsOf(undefined), [portId]: { size: 1, shortage: { good, cause, until: 28 } } },
    market: { ...START.market, [portId]: { ...START.market[portId], [good]: 5 } },
  })

  it('counts a load the captain can really buy', () => {
    const game = withNews('salt', 'war', 'seville')
    const [best] = newsHere(game)
    expect(best?.portId).toBe('seville')
    const load = best?.load
    if (!load) throw new Error('No load')
    const bought = buyGoods(game, load.goodId, load.units)
    expect(bought.ok).toBe(true)
    if (bought.ok) expect(game.player.gold - bought.state.player.gold).toBeCloseTo(load.cost, 0)
    expect(load.net).toBeGreaterThan(0)
    expect(talkText(game, 'lisbon', 'keeper')).toContain('Везти туди: Севілья')
  })

  it('advises nothing for news too far to reach', () => {
    const [far] = newsHere(withNews('salt', 'war', 'nagasaki'))
    expect(far?.isInTime).toBe(false)
    expect(far?.load).toBeUndefined()
  })

  it('falls back on a usual run within reach', () => {
    const game = { ...inPort('lisbon', 10), towns: townsOf(undefined) }
    const run = usualRun(game)
    expect(run?.days).toBeLessThanOrEqual(REACH_DAYS)
    expect(talkText(game, 'lisbon', 'keeper')).toContain('У звичайні дні')
  })
})

describe('the guest with business', () => {
  it('stays the same for three days and leaves some seats empty', () => {
    const seats = Array.from({ length: 300 }, (_, day) => seatOn('genoa', day + 1))
    const filled = seats.filter((seat) => seat).length
    expect(filled).toBeGreaterThan(180)
    expect(filled).toBeLessThan(270)
    for (const [i, seat] of seats.entries())
      if (seat) expect(seatOn('genoa', seat.until)?.id, `day ${i + 1}`).toBe(seat.id)
  })

  it.each(OFFER_KINDS)('%s: pays the named price, once', (kind) => {
    const game = withOffer(kind)
    const { offer, state } = taken(game)
    expect(game.player.gold - state.player.gold).toBe(offer.price)
    expect(barOffer(state)).toBeUndefined()
    expect(takeBarOffer({ ...game, player: { ...game.player, gold: offer.price - 1 } })).toEqual({
      ok: false,
      error: 'not-enough-gold',
    })
    const kept = new Map<string, string>()
    const storage = {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => void kept.set(key, value),
      removeItem: (key: string) => void kept.delete(key),
    }
    saveGame(storage, state)
    expect(loadGame(storage)?.bar).toEqual(state.bar)
  })

  it('foretells shortages that do come', () => {
    let checked = 0
    for (const portId of PORT_IDS)
      for (let today = 1; today < 200; today += 40) {
        const tip = comingShortage(START.towns, portId, today)
        if (!tip) continue
        checked++
        expect(tip.from - today).toBeGreaterThanOrEqual(TIP_AHEAD.min)
        let towns = townsOf(START.towns)
        for (let day = today + 1; day <= tip.from; day++)
          towns = advanceTowns(towns, START.market, day).towns
        const event = towns[portId].shortage
        expect(event).toMatchObject({ good: tip.goodId, until: tip.until })
        if (event) expect(isGlut(event)).toBe(false)
      }
    expect(checked).toBeGreaterThan(10)
  })

  it('writes a tip down until the shortage is over', () => {
    const { state } = taken(withOffer('tip'))
    const [tip] = openTips(state)
    if (!tip) throw new Error('No tip')
    const card = renderToStaticMarkup(createElement(CaptainDesk, { game: state, initialSpot: { kind: 'bar' }, onGoTo: () => {} }))
    expect(card).toContain('Із шинквасу')
    expect(openTips({ ...state, day: tip.until })).toEqual([])
  })

  it('pays a bet only in the right port and in time', () => {
    const { state } = taken(withOffer('wager'))
    const wager = openWager(state)
    if (!wager) throw new Error('No wager')
    expect(wagerWonHere(state)).toBeUndefined()
    expect(collectWager(state)).toBe(state)
    const there = inPort(wager.portId, wager.by, state)
    expect(talkText(there, wager.portId, 'keeper')).toContain('Заклад виграно')
    const paid = collectWager(there)
    expect(paid.player.gold - there.player.gold).toBe(wager.win)
    expect(collectWager(paid)).toBe(paid)
    expect(wagerWonHere({ ...there, day: wager.by + 1 })).toBeUndefined()
  })

  it('sells a lot under the market, and a damp one comes up short', () => {
    const isDamp = (damp: boolean) => (game: GameState) => {
      const offer = barOffer(game)
      return offer?.kind === 'lot' && offer.isDamp === damp
    }
    for (const damp of [false, true]) {
      const game = withOffer('lot', isDamp(damp))
      const { offer, received, state } = taken(game)
      if (offer.kind !== 'lot') throw new Error('Not a lot')
      expect(offer.price).toBeLessThan(offer.marketPrice)
      expect(received).toBe(damp ? Math.ceil(offer.units * DAMP_KEEPS) : offer.units)
      expect(state.player.cargo[offer.goodId].quantity).toBe(received)
      const full = { ...game, player: { ...game.player, holdCapacity: offer.units - 1 } }
      expect(takeBarOffer(full)).toEqual({ ok: false, error: 'not-enough-hold-space' })
    }
  })
})
