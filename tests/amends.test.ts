import { describe, expect, it } from 'vitest'
import { AMENDS_PRICE_PER_POINT, PARDON_PRICE } from '../src/data/pardon.ts'
import { PORT_STATE } from '../src/data/states.ts'
import { amendsPrice, madeAmends } from '../src/engine/reputation.ts'
import {
  buyPardonHere,
  createGame,
  dockedPort,
  isWanted,
  makeAmendsHere,
  type GameState,
} from '../src/state/game.ts'

const docked = (): GameState => {
  const game = createGame(1)
  if (!dockedPort(game)) throw new Error('the game starts in port')
  return game
}

const withStanding = (game: GameState, standing: number, gold: number): GameState => {
  const stateId = PORT_STATE[dockedPort(game)!]
  return {
    ...game,
    reputation: { ...game.reputation, [stateId]: standing },
    player: { ...game.player, gold },
  }
}

describe('amends price', () => {
  it('is a hundred ducats for each point below zero, nothing otherwise', () => {
    expect(amendsPrice({ spain: -25 }, 'spain')).toBe(25 * AMENDS_PRICE_PER_POINT)
    expect(amendsPrice({ spain: -100 }, 'spain')).toBe(10_000)
    expect(amendsPrice({ spain: 0 }, 'spain')).toBe(0)
    expect(amendsPrice({ spain: 30 }, 'spain')).toBe(0)
    expect(amendsPrice({}, 'spain')).toBe(0)
  })

  it('brings standing back to neutral, never to friendship', () => {
    expect(madeAmends({ spain: -40, france: -10 }, 'spain')).toEqual({ spain: 0, france: -10 })
    expect(madeAmends({ spain: 40 }, 'spain')).toEqual({ spain: 40 })
  })
})

describe('making amends in port', () => {
  it('takes the money and clears the bad standing with the port’s country', () => {
    const game = withStanding(docked(), -30, 5000)
    const outcome = makeAmendsHere(game)
    if (!outcome.ok) throw new Error(outcome.error)
    const stateId = PORT_STATE[dockedPort(game)!]
    expect(outcome.state.reputation[stateId]).toBe(0)
    expect(outcome.state.player.gold).toBe(5000 - 30 * AMENDS_PRICE_PER_POINT)
  })

  it('refuses when the purse is short or standing is not bad', () => {
    expect(makeAmendsHere(withStanding(docked(), -30, 2999))).toEqual({
      ok: false,
      error: 'not-enough-gold',
    })
    expect(makeAmendsHere(withStanding(docked(), 5, 99_999))).toEqual({
      ok: false,
      error: 'not-in-bad-standing',
    })
  })

  it('is only done in port', () => {
    const game = withStanding(docked(), -30, 5000)
    const atSea: GameState = { ...game, location: { kind: 'sea', at: { lat: 45, lon: -10 } } }
    expect(makeAmendsHere(atSea)).toEqual({ ok: false, error: 'at-sea' })
    expect(buyPardonHere({ ...atSea, wantedUntil: atSea.day + 10 })).toEqual({
      ok: false,
      error: 'at-sea',
    })
  })
})

describe('the king’s pardon', () => {
  it('calls the navies off for its price', () => {
    const game = { ...docked(), wantedUntil: docked().day + 20 }
    const rich = { ...game, player: { ...game.player, gold: PARDON_PRICE + 10 } }
    expect(isWanted(rich)).toBe(true)
    const outcome = buyPardonHere(rich)
    if (!outcome.ok) throw new Error(outcome.error)
    expect(isWanted(outcome.state)).toBe(false)
    expect(outcome.state.player.gold).toBe(10)
  })

  it('is not sold to an honest captain or on credit', () => {
    expect(buyPardonHere(docked())).toEqual({ ok: false, error: 'not-wanted' })
    const game = { ...docked(), wantedUntil: docked().day + 20 }
    const poor = { ...game, player: { ...game.player, gold: PARDON_PRICE - 1 } }
    expect(buyPardonHere(poor)).toEqual({ ok: false, error: 'not-enough-gold' })
  })
})
