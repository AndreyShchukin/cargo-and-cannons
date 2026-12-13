import { describe, expect, it } from 'vitest'
import { BIG_MARKETS, PORT_IDS, PORTS } from '../src/data/ports.ts'
import {
  CONTRACT_MIN_HOLD,
  CONTRACT_UNITS,
  CONTRACT_WEEK,
  contractIn,
  deliverErrands,
  ERRAND_CREDIT,
  supplyErrand,
  takeErrand,
  type Contract,
} from '../src/engine/errands.ts'
import { standingWith } from '../src/engine/reputation.ts'
import { addToLot, createPlayer } from '../src/engine/trade.ts'

const bigShip = { ...createPlayer(), holdCapacity: 900 }

const offerIn = (portId: (typeof BIG_MARKETS)[number], day = 0): Contract => {
  const offer = contractIn(portId, day)
  if (!offer) throw new Error(`no contract in ${portId}`)
  return offer
}

describe('great contracts', () => {
  it('are posted only in the big markets, one a week', () => {
    for (const portId of PORT_IDS) {
      expect(contractIn(portId, 3) !== undefined).toBe(BIG_MARKETS.includes(portId))
    }
    expect(contractIn('genoa', 0)).toEqual(contractIn('genoa', CONTRACT_WEEK - 1))
    expect(contractIn('genoa', 0)?.id).not.toBe(contractIn('genoa', CONTRACT_WEEK)?.id)
  })

  it('ask for a shipload of a good the town buys in, at a price above the market', () => {
    for (let day = 0; day < 20 * CONTRACT_WEEK; day += CONTRACT_WEEK) {
      for (const portId of BIG_MARKETS) {
        const offer = offerIn(portId, day)
        expect(PORTS[portId].consumes).toContain(offer.goodId)
        expect(offer.quantity).toBeGreaterThanOrEqual(CONTRACT_UNITS.min)
        expect(offer.quantity).toBeLessThanOrEqual(CONTRACT_UNITS.max)
        expect(offer.dueDay).toBeGreaterThan(day)
      }
    }
  })

  it('are refused to a small ship', () => {
    const offer = offerIn('lisbon')
    const small = { ...createPlayer(), holdCapacity: CONTRACT_MIN_HOLD - 1 }
    expect(takeErrand(small, offer, offer.id, false)).toEqual({
      ok: false,
      error: 'hold-too-small',
    })
    expect(takeErrand(bigShip, offer, offer.id, false).ok).toBe(true)
  })

  it('are paid in full once the whole lot is brought in from a voyage', () => {
    const offer = offerIn('lisbon')
    const taken = takeErrand(bigShip, offer, offer.id, false)
    if (!taken.ok) throw new Error(taken.error)
    const loaded = {
      ...taken.player,
      cargo: {
        ...taken.player.cargo,
        [offer.goodId]: addToLot(taken.player.cargo[offer.goodId], offer.quantity, 1),
      },
    }
    expect(supplyErrand(loaded, {}, 'lisbon', offer.id)).toEqual({
      ok: false,
      error: 'needs-voyage',
    })
    const back = deliverErrands(loaded, {}, 'lisbon').player
    const done = supplyErrand(back, {}, 'lisbon', offer.id)
    if (!done.ok) throw new Error(done.error)
    expect(done.settled.player.gold).toBe(back.gold + offer.reward)
    expect(done.settled.player.cargo[offer.goodId].quantity).toBe(0)
    expect(done.settled.player.errands).toEqual([])
    expect(standingWith(done.settled.reputation, 'spain')).toBe(ERRAND_CREDIT.contract)
  })
})
