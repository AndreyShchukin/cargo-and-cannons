import { createBank } from '../src/engine/bank.ts'
import { describe, expect, it } from 'vitest'
import { SAILOR_WAGE } from '../src/data/crew.ts'
import { dailyBudget, portsWithHoldings } from '../src/engine/budget.ts'
import { dailyUpkeep } from '../src/engine/shipyard.ts'
import { createGame } from '../src/state/game.ts'

describe('daily budget', () => {
  it('a new game only pays its crew and ship', () => {
    const game = createGame(1)
    const { costs, income, net } = dailyBudget(game)
    expect(costs.map((line) => line.label)).toEqual(['Команда', 'Утримання корабля'])
    expect(costs[0]?.amount).toBe(game.crew.sailors * SAILOR_WAGE)
    expect(costs[1]?.amount).toBe(dailyUpkeep(game.ship.type))
    expect(income).toEqual([])
    expect(net).toBe(-(costs[0]!.amount + costs[1]!.amount))
    expect(portsWithHoldings(game.estate)).toEqual([])
  })

  it('counts warehouses, houses, deposit and loan', () => {
    const start = createGame(1)
    const game = {
      ...start,
      estate: {
        ...start.estate,
        warehouses: { lisbon: start.player.cargo },
        warehouseLevels: { lisbon: 2 },
        holdings: { genoa: { houses: 2, hasManor: false, till: 30 } },
      },
      bank: {
        ...createBank(),
        contracts: [
          {
            id: 1,
            kind: 'loan' as const,
            port: 'genoa' as const,
            principal: 3000,
            rate: 0.12,
            signed: 0,
            ends: 999,
            owed: 3650,
          },
          {
            id: 2,
            kind: 'deposit' as const,
            port: 'genoa' as const,
            principal: 36500,
            rate: 0.06,
            signed: 0,
            ends: 999,
          },
        ],
      },
    }
    const { costs, income } = dailyBudget(game)
    expect(costs.find((line) => line.label === 'Склади')?.amount).toBe(2)
    expect(costs.find((line) => line.label === 'Відсотки боргу')?.amount).toBe(1)
    expect(income.find((line) => line.label === 'Відсотки вкладу')?.amount).toBe(6)
    expect(income.find((line) => line.label === 'Рента з будинків')?.amount).toBeGreaterThan(0)
    expect(portsWithHoldings(game.estate)).toEqual(['lisbon', 'genoa'])
  })
})
