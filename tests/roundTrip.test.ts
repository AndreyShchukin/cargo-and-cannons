import { describe, expect, it } from 'vitest'
import { GOOD_IDS, GOODS, type GoodId } from '../src/data/goods.ts'
import { MERCHANT_BUY_DISCOUNT, MERCHANT_SPREAD } from '../src/data/crew.ts'
import { MAX_LEVEL, type SkillId } from '../src/data/skills.ts'
import { xpForLevel } from '../src/engine/career.ts'
import { FRIENDLY_FROM } from '../src/engine/reputation.ts'
import { setStock } from '../src/engine/market.ts'
import {
  fairTerms,
  MIN_ROUND_TRIP_LOSS,
  STANDARD_TERMS,
  TRADE_SPREAD,
} from '../src/engine/trade.ts'
import { PORT_STATE } from '../src/data/states.ts'
import {
  buyGoods,
  createGame,
  dockedPort,
  sellGoods,
  termsIn,
  type GameState,
} from '../src/state/game.ts'

/** Every way the player can get better prices, alone and all stacked together. */
const BONUSES = {
  none: (game: GameState) => game,
  merchant: (game: GameState) => ({
    ...game,
    crew: { ...game.crew, merchant: { role: 'merchant', name: 'Лука' } as const },
  }),
  friend: (game: GameState) => {
    const state = PORT_STATE[dockedPort(game)!]
    return { ...game, reputation: { ...game.reputation, [state]: FRIENDLY_FROM + 10 } }
  },
  skills: (game: GameState) => ({
    ...game,
    career: { xp: xpForLevel(MAX_LEVEL), skills: ['haggler', 'dealer'] as SkillId[] },
  }),
}

const everything = (game: GameState): GameState =>
  BONUSES.skills(BONUSES.friend(BONUSES.merchant(game)))

const rich = (game: GameState): GameState => ({
  ...game,
  player: { ...game.player, gold: 10_000_000, holdCapacity: 100_000 },
})

/** Buys `quantity` and sells it all straight back; returns gold after minus gold before. */
const roundTrip = (game: GameState, goodId: GoodId, quantity: number): number => {
  const bought = buyGoods(game, goodId, quantity)
  if (!bought.ok) throw new Error(`buy failed: ${bought.error}`)
  const sold = sellGoods(bought.state, goodId, quantity)
  if (!sold.ok) throw new Error(`sell failed: ${sold.error}`)
  return sold.state.player.gold - game.player.gold
}

describe('buying and selling straight back in the same port', () => {
  const base = rich(createGame(7, {}))
  const portId = dockedPort(base)!
  const setups = { ...BONUSES, everything }

  for (const [name, apply] of Object.entries(setups)) {
    it(`always loses money (${name})`, () => {
      const game = apply(base)
      for (const goodId of GOOD_IDS) {
        const reference = GOODS[goodId].referenceStock
        // Normal stock, a nearly empty market and a glutted one (both at the price clamp).
        for (const stock of [game.market[portId][goodId], 3 * reference, reference * 40]) {
          const stocked = { ...game, market: setStock(game.market, portId, goodId, stock) }
          for (const quantity of [1, 5, 50, Math.floor(stock / 2)]) {
            if (quantity < 1 || quantity >= stock) continue
            expect(roundTrip(stocked, goodId, quantity), `${goodId} ×${quantity}`).toBeLessThan(0)
          }
        }
      }
    })
  }

  it('keeps every bonus better than none', () => {
    const plain = termsIn(base, portId)
    for (const apply of Object.values(BONUSES).slice(1).concat(everything)) {
      const terms = termsIn(apply(base), portId)
      expect(terms.buyDiscount).toBeGreaterThanOrEqual(plain.buyDiscount)
      expect(terms.spread).toBeLessThanOrEqual(plain.spread)
      expect(terms.buyDiscount - terms.spread).toBeGreaterThan(plain.buyDiscount - plain.spread)
    }
  })
})

describe('fairTerms', () => {
  it('leaves terms alone when the round trip already loses enough', () => {
    expect(fairTerms(STANDARD_TERMS)).toEqual(STANDARD_TERMS)
    const skills = { buyDiscount: 0.02, spread: TRADE_SPREAD - 0.02 }
    expect(fairTerms(skills)).toEqual(skills)
  })

  it('scales stacked bonuses down to the least round-trip loss', () => {
    const merchant = { buyDiscount: MERCHANT_BUY_DISCOUNT, spread: MERCHANT_SPREAD }
    const fair = fairTerms(merchant)
    expect((1 - fair.spread) / (1 - fair.buyDiscount)).toBeCloseTo(1 - MIN_ROUND_TRIP_LOSS)
    expect(fair.buyDiscount).toBeGreaterThan(0)
    expect(fair.spread).toBeLessThan(TRADE_SPREAD)
  })
})
