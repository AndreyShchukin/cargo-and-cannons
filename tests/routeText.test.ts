import { describe, expect, it } from 'vitest'
import { repeatsNeighbour, stopDuties } from '../src/ui/routeText.ts'

describe('route wording', () => {
  it('says a port with no orders is only for selling', () => {
    expect(stopDuties({ port: 'lisbon' })).toBe('лише продасть, що вигідно')
  })

  it('reads back what to buy and at most for how much', () => {
    expect(stopDuties({ port: 'lisbon', buys: [{ good: 'wine', maxPrice: 45 }] })).toContain(
      'купить вино не дорожче 45',
    )
  })

  it('lists every good it buys there', () => {
    const stop = {
      port: 'gdansk' as const,
      buys: [
        { good: 'grain' as const, maxPrice: 8 },
        { good: 'wood' as const, maxPrice: 12 },
      ],
    }
    expect(stopDuties(stop)).toContain('купить зерно не дорожче 8, дерево не дорожче 12')
  })

  it('catches the same port twice in a row, round the end too', () => {
    expect(repeatsNeighbour([{ port: 'lisbon' }, { port: 'lisbon' }])).toBe(true)
    expect(repeatsNeighbour([{ port: 'lisbon' }, { port: 'genoa' }, { port: 'lisbon' }])).toBe(true)
    expect(repeatsNeighbour([{ port: 'lisbon' }, { port: 'genoa' }])).toBe(false)
  })
})
