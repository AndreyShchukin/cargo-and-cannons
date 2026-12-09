import { describe, expect, it } from 'vitest'
import { PORT_IDS } from '../src/data/ports.ts'
import {
  deliverErrands,
  ERRAND_FAILURE_PENALTY,
  errandIn,
  lapseErrands,
  MAX_ERRANDS,
  supplyErrand,
  takeErrand,
  type Consignment,
  type Dispatch,
  type Errand,
  type Supply,
} from '../src/engine/errands.ts'
import { changeStanding, FRIENDLY_FROM, standingWith } from '../src/engine/reputation.ts'
import { addToLot, cargoLoad, createPlayer } from '../src/engine/trade.ts'
import {
  buyGoods,
  createGame,
  errandHere,
  sailTo,
  takeErrandHere,
  termsIn,
  toPort,
} from '../src/state/game.ts'

const dispatch: Dispatch = {
  kind: 'dispatch',
  id: 'd',
  from: 'lisbon',
  to: 'genoa',
  reward: 100,
  dueDay: 20,
}
const consignment: Consignment = {
  kind: 'cargo',
  id: 'c',
  from: 'lisbon',
  to: 'antwerp',
  goodId: 'wine',
  quantity: 20,
  reward: 300,
  value: 480,
  dueDay: 20,
}
const supply: Supply = {
  kind: 'supply',
  id: 's',
  from: 'gdansk',
  goodId: 'wine',
  quantity: 10,
  reward: 400,
  dueDay: 30,
}

describe('reputation', () => {
  it('stays within ±100', () => {
    expect(standingWith(changeStanding({}, 'spain', 500), 'spain')).toBe(100)
    expect(standingWith(changeStanding({}, 'spain', -500), 'spain')).toBe(-100)
  })

  it('makes goods cheaper for a friend of the country', () => {
    const game = createGame(3)
    const friend = { ...game, reputation: { spain: FRIENDLY_FROM } }
    expect(termsIn(friend, 'lisbon').buyDiscount).toBeGreaterThan(
      termsIn(game, 'lisbon').buyDiscount,
    )
    expect(termsIn(friend, 'genoa')).toEqual(termsIn(game, 'genoa'))
    const plain = buyGoods(game, 'wine', 10)
    const cheap = buyGoods(friend, 'wine', 10)
    if (!plain.ok || !cheap.ok) throw new Error('trade failed')
    expect(cheap.total).toBeLessThan(plain.total)
  })
})

describe('errands', () => {
  it('offers one fixed errand a day, richer for a friend', () => {
    const offers = PORT_IDS.flatMap((port) => [1, 2, 3, 4, 5].map((day) => errandIn(port, day)))
    expect(offers.filter(Boolean).length).toBeGreaterThan(60)
    expect(new Set(offers.map((each) => each?.kind))).toEqual(
      new Set(['dispatch', 'cargo', 'supply']),
    )
    const plain = errandIn('lisbon', 4)
    const rich = errandIn('lisbon', 4, true)
    expect(rich?.reward).toBeGreaterThan(plain?.reward ?? Infinity)
  })

  it('takes at most two, with crown goods in the hold', () => {
    const one = takeErrand(createPlayer(), consignment, 'c', false)
    if (!one.ok) throw new Error(one.error)
    expect(cargoLoad(one.player)).toBe(20)
    const two = takeErrand(one.player, dispatch, 'd', false)
    if (!two.ok) throw new Error(two.error)
    const extra: Errand = { ...dispatch, id: 'e' }
    expect(takeErrand(two.player, extra, 'e', false)).toEqual({
      ok: false,
      error: 'too-many-errands',
    })
    expect(two.player.errands).toHaveLength(MAX_ERRANDS)
  })

  it('gives nothing to someone the country distrusts', () => {
    expect(takeErrand(createPlayer(), dispatch, 'd', true)).toEqual({ ok: false, error: 'hostile' })
    const game = { ...createGame(3), reputation: { spain: -50 } }
    const offer = errandHere(game, 'lisbon')
    expect(takeErrandHere(game, offer?.id ?? '')).toEqual({ ok: false, error: 'hostile' })
  })

  it('pays for letters and goods handed over in their port', () => {
    const player = { ...createPlayer(), errands: [dispatch, consignment] }
    const settled = deliverErrands(player, {}, 'genoa')
    expect(settled.player.gold).toBe(player.gold + 100)
    expect(settled.player.errands).toEqual([consignment])
    expect(standingWith(settled.reputation, 'spain')).toBeGreaterThan(0)
  })

  it('takes the asked-for goods out of the hold', () => {
    const base = createPlayer()
    const player = {
      ...base,
      cargo: { ...base.cargo, wine: addToLot(base.cargo.wine, 12, 200) },
      errands: [supply],
    }
    expect(supplyErrand(player, {}, 'lisbon', 's')).toEqual({ ok: false, error: 'no-such-errand' })
    const done = supplyErrand(player, {}, 'gdansk', 's')
    if (!done.ok) throw new Error(done.error)
    expect(done.settled.player.cargo.wine.quantity).toBe(2)
    expect(done.settled.player.gold).toBe(player.gold + 400)
    expect(standingWith(done.settled.reputation, 'poland')).toBeGreaterThan(0)
  })

  it('charges for lost crown goods and lowers standing when late', () => {
    const player = { ...createPlayer(), errands: [consignment, supply] }
    const lapsed = lapseErrands(player, {}, 21)
    expect(lapsed.player.errands).toEqual([supply])
    expect(lapsed.player.gold).toBe(player.gold - 480)
    expect(standingWith(lapsed.reputation, 'spain')).toBe(-ERRAND_FAILURE_PENALTY)
  })

  it('delivers a letter on arrival in the game', () => {
    const game = { ...createGame(7), quietUntil: 1e9 }
    let day = game.day
    let offer = errandHere(game, 'lisbon')
    while (offer?.kind !== 'dispatch') offer = errandHere({ ...game, day: ++day }, 'lisbon')
    const taken = takeErrandHere({ ...game, day }, offer.id)
    if (!taken.ok) throw new Error(taken.error)
    const sailed = sailTo(taken.state, toPort(offer.to))
    if (!sailed.ok) throw new Error(sailed.error)
    if (sailed.state.encounter) return
    expect(sailed.delivered?.[0]?.errand.id).toBe(offer.id)
    expect(standingWith(sailed.state.reputation, 'spain')).toBeGreaterThan(0)
  })
})
