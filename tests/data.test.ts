import { describe, expect, it } from 'vitest'
import { GOOD_IDS, GOODS } from '../src/data/goods.ts'
import { PORT_IDS, PORTS, goodRole, targetStock } from '../src/data/ports.ts'

describe('data', () => {
  it('has 37 ports, 22 raw goods and 14 crafted goods', () => {
    expect(PORT_IDS).toHaveLength(37)
    expect(GOOD_IDS.filter((id) => GOODS[id].kind === 'raw')).toHaveLength(22)
    expect(GOOD_IDS.filter((id) => GOODS[id].kind === 'crafted')).toHaveLength(14)
  })

  it('never lists a good as both produced and consumed in one port', () => {
    for (const portId of PORT_IDS) {
      const { produces, consumes } = PORTS[portId]
      for (const goodId of produces) expect(consumes).not.toContain(goodId)
    }
  })

  it('every raw good has at least one producer and one consumer', () => {
    for (const goodId of GOOD_IDS.filter((id) => GOODS[id].kind === 'raw')) {
      const roles = PORT_IDS.map((portId) => goodRole(portId, goodId))
      expect(roles).toContain('produces')
      expect(roles).toContain('consumes')
    }
  })

  it('producers keep a larger target stock than consumers', () => {
    expect(targetStock('lisbon', 'wine')).toBeGreaterThan(targetStock('antwerp', 'wine'))
    expect(targetStock('gdansk', 'wood')).toBeGreaterThan(targetStock('alexandria', 'wood'))
  })

  it('gives the far Mediterranean ports trade of their own', () => {
    expect(goodRole('genoa', 'grain')).toBe('consumes')
    expect(goodRole('genoa', 'spices')).toBe('consumes')
    expect(goodRole('alexandria', 'sugar')).toBe('produces')
    expect(goodRole('alexandria', 'furs')).toBe('consumes')
  })
})
