import { describe, expect, it } from 'vitest'
import {
  boardPassengers,
  fareOn,
  LATE_FLOOR,
  creditFares,
  landPassengers,
  passengersIn,
  PASSENGER_OFFERS,
  type Passage,
} from '../src/engine/passengers.ts'
import { addToLot, cargoLoad, createPlayer, freeHoldSpace } from '../src/engine/trade.ts'
import { PORT_STATE } from '../src/data/states.ts'
import { boardPassengersHere, createGame, sailTo, toPort } from '../src/state/game.ts'

const group: Passage = { id: 'x', to: 'antwerp', count: 5, fare: 200, dueDay: 20 }

describe('passengers', () => {
  it('offers the same groups all day, with fares and deadlines', () => {
    const offers = passengersIn('lisbon', 3)
    expect(offers).toEqual(passengersIn('lisbon', 3))
    expect(offers.length).toBeGreaterThan(0)
    expect(offers.length).toBeLessThanOrEqual(PASSENGER_OFFERS)
    for (const offer of offers) {
      expect(offer.to).not.toBe('lisbon')
      expect(offer.fare).toBeGreaterThan(0)
      expect(offer.dueDay).toBeGreaterThan(3)
    }
  })

  it('pays more for a longer passage', () => {
    const perHead = (to: Passage['to']) => {
      for (let day = 1; day < 200; day++) {
        const offer = passengersIn('lisbon', day).find((each) => each.to === to)
        if (offer) return offer.fare / offer.count
      }
      throw new Error('never offered')
    }
    expect(perHead('istanbul')).toBeGreaterThan(perHead('seville'))
  })

  it('takes one place in the hold each', () => {
    const boarded = boardPassengers(createPlayer(), [group], 'x')
    expect(boarded.ok).toBe(true)
    if (!boarded.ok) return
    expect(cargoLoad(boarded.player)).toBe(5)
    expect(boardPassengers(boarded.player, [group], 'x')).toEqual({
      ok: false,
      error: 'already-aboard',
    })
  })

  it('refuses a group that does not fit', () => {
    const player = createPlayer()
    const full = {
      ...player,
      cargo: { ...player.cargo, wine: addToLot(player.cargo.wine, freeHoldSpace(player) - 2, 0) },
    }
    expect(boardPassengers(full, [group], 'x')).toEqual({
      ok: false,
      error: 'not-enough-hold-space',
    })
  })

  it('pays in full on time and less when late, never below the floor', () => {
    expect(fareOn(group, 20)).toBe(200)
    expect(fareOn(group, 22)).toBe(160)
    expect(fareOn(group, 90)).toBe(200 * LATE_FLOOR)
  })

  it('lands only those bound for the port', () => {
    const player = {
      ...createPlayer(),
      passengers: [group, { ...group, id: 'y', to: 'genoa' as const }],
    }
    const { player: after, paid } = landPassengers(player, 'antwerp', 10)
    expect(paid.map((each) => each.passage.id)).toEqual(['x'])
    expect(after.gold).toBe(player.gold + 200)
    expect(after.passengers?.map((each) => each.id)).toEqual(['y'])
  })

  it('collects the fare when the ship arrives', () => {
    const game = { ...createGame(7), quietUntil: 1e9 }
    const offer = passengersIn('lisbon', game.day)[0]
    if (!offer) throw new Error('no offer')
    const boarded = boardPassengersHere(game, offer.id)
    if (!boarded.ok) throw new Error(boarded.error)
    const sailed = sailTo(boarded.state, toPort(offer.to))
    if (!sailed.ok) throw new Error(sailed.error)
    if (sailed.state.encounter) return
    expect(sailed.fares?.[0]?.passage.id).toBe(offer.id)
    expect(sailed.state.player.passengers).toEqual([])
    const country = PORT_STATE[offer.to]
    expect(sailed.state.reputation[country] ?? 0).toBeGreaterThan(game.reputation[country] ?? 0)
  })

  it('earns a little standing with the port country, none when late', () => {
    const player = { ...createPlayer(), passengers: [group, { ...group, id: 'big', count: 8 }] }
    const onTime = landPassengers(player, 'antwerp', 20)
    expect(onTime.paid.map((each) => each.standing)).toEqual([1, 2])
    expect(creditFares({}, onTime.paid)).toEqual({ [PORT_STATE.antwerp]: 3 })
    const late = landPassengers(player, 'antwerp', 25)
    expect(creditFares({}, late.paid)).toEqual({})
  })
})
