import { describe, expect, it } from 'vitest'
import { START_REGIONS } from '../src/data/startRegions.ts'
import { tradedGoods } from '../src/data/ports.ts'
import { daysFromIsland } from '../src/engine/firstCourse.ts'
import { suppliesHere } from '../src/ui/story/firstSupplies.ts'
import { SLIDES } from '../src/ui/story/slides.ts'

const START_PORTS = Object.values(START_REGIONS).flatMap(({ ports }) => [...ports])

describe('the story before the game', () => {
  it('has a title, words and a picture on every slide', () => {
    expect(new Set(SLIDES.map(({ id }) => id)).size).toBe(SLIDES.length)
    for (const { title, text, layers } of SLIDES) {
      expect(title).not.toBe('')
      expect(text).toHaveLength(2)
      expect(layers.length).toBeGreaterThan(0)
    }
  })

  it('ends with the captain leaving the island', () => {
    expect(SLIDES.at(-1)?.layers.some(({ motion }) => motion === 'sail')).toBe(true)
  })
})

describe('the first course', () => {
  it('leads from the island to every port a game can begin in', () => {
    for (const portId of START_PORTS) expect(daysFromIsland(portId), portId).toBeGreaterThan(0)
  })

  it('is shortest to Madeira', () => {
    const nearest = Math.min(...START_PORTS.map(daysFromIsland))
    expect(daysFromIsland('madeira')).toBe(nearest)
  })

  it('tells truly whether the port sells grain and wood', () => {
    for (const portId of START_PORTS) {
      const goods = tradedGoods(portId)
      const both = goods.includes('grain') && goods.includes('wood')
      expect(suppliesHere(portId).startsWith('І те'), portId).toBe(both)
    }
  })
})
