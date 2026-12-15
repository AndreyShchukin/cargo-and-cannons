import { describe, expect, it } from 'vitest'
import { spreadRibbons } from '../src/ui/ribbonLayout.ts'

const box = (left: number, top: number, width = 100, height = 30) => ({
  left,
  right: left + width,
  top,
  bottom: top + height,
})

describe('port scene ribbons', () => {
  it('leaves ribbons that are apart where they hang', () => {
    expect(spreadRibbons([box(0, 0), box(200, 10), box(400, 0)])).toEqual([0, 0, 0])
  })

  it('drops a lower ribbon below a higher one it runs into', () => {
    // The long «Банк · тут немає» over «Ринок» and «Господарство» on either side.
    const [market, bank, works] = spreadRibbons([box(0, 40), box(80, 20, 220), box(280, 50)])
    expect(bank).toBe(0)
    expect(market).toBe(20 + 30 + 6 - 40)
    expect(works).toBe(20 + 30 + 6 - 50)
  })

  it('keeps dropping until the ribbon is clear of every other', () => {
    const drops = spreadRibbons([box(0, 0), box(0, 10), box(0, 20)])
    expect(drops).toEqual([0, 26, 52])
  })
})
