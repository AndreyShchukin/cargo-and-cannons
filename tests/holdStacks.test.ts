import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { createGame } from '../src/state/game.ts'
import { heapOf } from '../src/ui/hold/stackRules.ts'
import { ShipHold } from '../src/ui/hold/ShipHold.tsx'
import { StoreRoom } from '../src/ui/hold/StoreRoom.tsx'

const noop = () => {}
const game = createGame(3, { startPort: 'lisbon' })
const withLot = (goodId: 'grain' | 'wine', quantity: number) => ({
  ...game.player.cargo,
  [goodId]: { quantity, averageCost: 12 },
})

describe('piles of goods', () => {
  it('never shrink as the quantity grows', () => {
    const sizes = [1, 2, 5, 15, 40, 100, 250, 5000].map((quantity) => heapOf(quantity).pieces.length)
    expect(sizes).toEqual([...sizes].sort((a, b) => a - b))
    expect(sizes[0]).toBe(1)
  })

  it('stay inside their picture', () => {
    for (const quantity of [1, 7, 60, 900]) {
      const { width, height, pieces } = heapOf(quantity)
      for (const { x, y } of pieces) {
        expect(x).toBeGreaterThanOrEqual(0)
        expect(y).toBeGreaterThanOrEqual(0)
        expect(x + 48).toBeLessThanOrEqual(width)
        expect(y + 48).toBeLessThanOrEqual(height)
      }
    }
  })
})

describe('the ship cut open', () => {
  it('shows goods, travellers and crown cargo', () => {
    const player = {
      ...game.player,
      cargo: withLot('grain', 22),
      passengers: [{ id: 'p', to: 'london' as const, count: 4, fare: 90, dueDay: 30 }],
      settlers: [{ id: 's', kind: 0, count: 6 }],
      errands: [
        { kind: 'cargo' as const, id: 'e', from: 'lisbon' as const, to: 'london' as const, goodId: 'wine' as const, quantity: 12, reward: 100, value: 300, dueDay: 30 },
      ],
    }
    const html = renderToStaticMarkup(createElement(ShipHold, { player, onClose: noop }))
    expect(html).toContain('Зерно, 22 од.')
    expect(html).toContain('4 ос.')
    expect(html).toContain('Переселенці на острів, 6 ос.')
    expect(html).toContain('Казенний вантаж, 12 од.')
    expect(html).toContain('44 / ')
  })
})

describe('the storehouse', () => {
  const room = (goodIds?: readonly ('grain' | 'wine')[]) =>
    renderToStaticMarkup(
      createElement(StoreRoom, {
        portId: 'lisbon',
        capacity: 200,
        warehouse: withLot('wine', 50),
        player: { ...game.player, cargo: withLot('grain', 22) },
        ...(goodIds && { goodIds }),
        onStore: noop,
        onTake: noop,
      }),
    )

  it('shows both sides with their free room', () => {
    const html = room()
    expect(html).toContain('Вино, 50 од.')
    expect(html).toContain('Зерно, 22 од.')
    expect(html).toContain('вільно 150')
  })

  it('keeps an empty place for goods a workshop lacks', () => {
    expect(room(['grain', 'wine'])).toContain('Зерно, 0 од.')
    expect(room(['wine'])).not.toContain('Зерно')
  })

  it('has a board to enlarge it only where there is a next level', () => {
    expect(room()).not.toContain('Розширити')
  })
})
