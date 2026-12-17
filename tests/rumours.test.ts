import { describe, expect, it } from 'vitest'
import { PORT_IDS, tradedGoods } from '../src/data/ports.ts'
import { RUMOUR_PRICE, SAILOR_TABLES, sailorsIn, tradeTips } from '../src/engine/rumours.ts'
import { createMarket } from '../src/engine/market.ts'
import { START_PORTS, createGame, hearRumour, toPort, type GameState } from '../src/state/game.ts'

const inPort = (game: GameState, portId: (typeof PORT_IDS)[number]): GameState => ({
  ...game,
  location: toPort(portId),
})

describe('sailors in the tavern', () => {
  it('come from other ports, a fixed few per day', () => {
    for (const portId of PORT_IDS) {
      for (let day = 1; day <= 30; day++) {
        const sailors = sailorsIn(portId, day)
        expect(sailors).toHaveLength(SAILOR_TABLES)
        expect(sailors).not.toContain(portId)
        expect(new Set(sailors).size).toBe(SAILOR_TABLES)
        expect(sailorsIn(portId, day)).toEqual(sailors)
      }
    }
  })

  it('change from day to day', () => {
    const days = Array.from({ length: 20 }, (_, i) => sailorsIn('lisbon', i + 1).join())
    expect(new Set(days).size).toBeGreaterThan(3)
  })
})

describe('hearRumour', () => {
  const game = inPort(createGame(1), 'lisbon')
  const [about] = sailorsIn('lisbon', game.day)
  if (!about) throw new Error('no sailors')

  it('costs a round of drinks and records today’s prices there', () => {
    const outcome = hearRumour(game, about)
    if (!outcome.ok) throw new Error(outcome.error)
    expect(outcome.state.player.gold).toBe(game.player.gold - RUMOUR_PRICE)
    expect(outcome.state.seenMarkets[about]).toEqual({
      day: game.day,
      stocks: game.market[about],
    })
  })

  it('will not sell the same news twice in a day', () => {
    const once = hearRumour(game, about)
    if (!once.ok) throw new Error(once.error)
    expect(hearRumour(once.state, about)).toEqual({ ok: false, error: 'already-known' })
  })

  it('needs those sailors to be here, gold, and the ship in port', () => {
    const absent = PORT_IDS.find(
      (each) => each !== 'lisbon' && !sailorsIn('lisbon', 1).includes(each),
    )
    if (!absent) throw new Error('everyone is here')
    expect(hearRumour(game, absent)).toEqual({ ok: false, error: 'no-such-sailors' })
    const broke = { ...game, player: { ...game.player, gold: RUMOUR_PRICE - 1 } }
    expect(hearRumour(broke, about)).toEqual({ ok: false, error: 'not-enough-gold' })
    const atSea: GameState = { ...game, location: { kind: 'sea', at: { lat: 40, lon: -12 } } }
    expect(hearRumour(atSea, about)).toEqual({ ok: false, error: 'at-sea' })
  })
})

describe('tradeTips', () => {
  it('only recommends goods a new captain can actually buy at the source', () => {
    const market = createMarket()
    for (const portId of START_PORTS) {
      for (const about of sailorsIn(portId, 1)) {
        const tips = tradeTips(
          { portId, stocks: market[portId] },
          { portId: about, stocks: market[about] },
        )
        for (const tip of tips) expect(tradedGoods(portId)).toContain(tip.goodId)
      }
    }
    const empty = { ...market.lisbon, wine: 0.9 }
    const tips = tradeTips({ portId: 'lisbon', stocks: empty }, { portId: 'london', stocks: market.london })
    expect(tips.map((tip) => tip.goodId)).not.toContain('wine')
  })

  it('lists only profitable goods, best first', () => {
    const market = createMarket()
    const tips = tradeTips(
      { portId: 'lisbon', stocks: market.lisbon },
      { portId: 'gdansk', stocks: market.gdansk },
    )
    expect(tips.length).toBeGreaterThan(0)
    expect(tips.length).toBeLessThanOrEqual(3)
    for (const tip of tips) expect(tip.sellAt).toBeGreaterThan(tip.buyAt)
    const margins = tips.map((tip) => tip.margin)
    expect([...margins].sort((a, b) => b - a)).toEqual(margins)
  })
})
