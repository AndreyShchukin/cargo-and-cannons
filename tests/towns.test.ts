import { describe, expect, it } from 'vitest'
import { GOODS } from '../src/data/goods.ts'
import { PORTS, PORT_IDS, targetStock } from '../src/data/ports.ts'
import { houseRent } from '../src/data/realEstate.ts'
import { createMarket, setStock } from '../src/engine/market.ts'
import {
  GLUT_DAYS,
  GLUT_FACTOR,
  MAX_TOWN_SIZE,
  SHORTAGE_DAYS,
  START_TOWN_SIZE,
  advanceTowns,
  createTowns,
  eventEffect,
  isGlut,
  marketTarget,
  shortageOn,
  sizeChange,
  townClass,
  townSupply,
  townTarget,
  type Towns,
} from '../src/engine/towns.ts'
import { createGame, passDay } from '../src/state/game.ts'

describe('town targets', () => {
  it('match the old market targets at size 1', () => {
    for (const portId of PORT_IDS) {
      expect(townTarget(portId, 'grain')).toBe(targetStock(portId, 'grain'))
      expect(townTarget(portId, 'salt')).toBe(targetStock(portId, 'salt'))
    }
  })

  it('a bigger town makes more of its goods and keeps less of what it eats', () => {
    // Venice makes salt and eats grain
    expect(townTarget('venice', 'salt', 1.5)).toBeGreaterThan(townTarget('venice', 'salt'))
    expect(townTarget('venice', 'grain', 1.5)).toBeLessThan(townTarget('venice', 'grain'))
    expect(townTarget('venice', 'wine', 1.5)).toBe(townTarget('venice', 'wine'))
  })

  it('a shortage cuts the target of the missing good while it lasts', () => {
    const towns: Towns = {
      ...createTowns(),
      venice: {
        size: 1,
        shortage: { good: 'grain', until: 30, cause: 'harvest' },
      },
    }
    expect(marketTarget(towns, 'venice', 'grain', 10)).toBeLessThan(targetStock('venice', 'grain'))
    expect(marketTarget(towns, 'venice', 'grain', 30)).toBe(targetStock('venice', 'grain'))
    expect(marketTarget(towns, 'venice', 'fish', 10)).toBe(targetStock('venice', 'fish'))
  })
})

describe('town growth', () => {
  it('an ordinary market neither grows nor shrinks a town', () => {
    const market = createMarket()
    expect(townSupply(market, 'venice', 1)).toBeCloseTo(1)
    expect(sizeChange(1, townSupply(market, 'venice', 1))).toBe(0)
  })

  it('grows by its raw goods as fast as before the workshops brought theirs', () => {
    const market = createMarket()
    // London eats 7 raw goods and 8 crafted ones: twice the wine is one part in 7
    const wine = setStock(market, 'london', 'wine', market.london.wine * 2)
    const raw = PORTS.london.consumes.filter((goodId) => GOODS[goodId].kind === 'raw')
    expect(townSupply(wine, 'london', 1)).toBeCloseTo(1 + 1 / raw.length, 2)
    const glass = setStock(market, 'london', 'glass', market.london.glass * 2)
    expect(townSupply(glass, 'london', 1)).toBeCloseTo(townSupply(wine, 'london', 1), 2)
  })

  it('a town supplied above its needs grows, a starved one shrinks', () => {
    const market = createMarket()
    const fed = setStock(market, 'venice', 'grain', market.venice.grain * 2)
    const starved = setStock(market, 'venice', 'grain', 0)
    expect(advanceTowns(undefined, fed, 2).towns.venice.size).toBeGreaterThan(START_TOWN_SIZE)
    expect(advanceTowns(undefined, starved, 2).towns.venice.size).toBeLessThan(START_TOWN_SIZE)
  })

  it('a grown town left alone settles back towards size 1', () => {
    expect(sizeChange(1.5, 1)).toBeLessThan(0)
    expect(sizeChange(0.8, 1)).toBeGreaterThan(0)
  })

  it('never grows past the largest size', () => {
    const market = createMarket()
    const fed = setStock(market, 'venice', 'grain', 10_000)
    const towns: Towns = { ...createTowns(), venice: { size: MAX_TOWN_SIZE } }
    expect(advanceTowns(towns, fed, 2).towns.venice.size).toBeLessThanOrEqual(MAX_TOWN_SIZE)
  })

  it('names towns by size', () => {
    expect(townClass(0.7)).toBe('village')
    expect(townClass(1)).toBe('town')
    expect(townClass(1.5)).toBe('city')
  })
})

describe('shortages', () => {
  it('come now and then, last 20 days, and hit a good the town eats', () => {
    const found = PORT_IDS.flatMap((portId) =>
      Array.from({ length: 365 }, (_, day) => shortageOn(portId, day + 1)).filter(
        (event) => event && !isGlut(event),
      ),
    )
    // about one per town every four months: 3 a year in each town
    expect(found.length).toBeGreaterThan(PORT_IDS.length * 1.5)
    expect(found.length).toBeLessThan(PORT_IDS.length * 6)
    const first = PORT_IDS.flatMap((portId) => {
      const day = Array.from({ length: 365 }, (_, d) => d + 1).find((d) => shortageOn(portId, d))
      return day ? [{ portId, day, shortage: shortageOn(portId, day) }] : []
    })[0]
    expect(first?.shortage?.until).toBe(
      (first?.day ?? 0) + (first?.shortage && isGlut(first.shortage) ? GLUT_DAYS : SHORTAGE_DAYS),
    )
  })
})

describe('gluts', () => {
  const gluts = PORT_IDS.flatMap((portId) =>
    Array.from({ length: 365 }, (_, day) => ({
      portId,
      event: shortageOn(portId, day + 1),
    })).filter(({ event }) => event && isGlut(event)),
  )

  it('come about as often as shortages and flood a good the town makes', () => {
    expect(gluts.length).toBeGreaterThan(PORT_IDS.length * 1.5)
    expect(gluts.length).toBeLessThan(PORT_IDS.length * 6)
    for (const { portId, event } of gluts) {
      expect(PORTS[portId].produces).toContain(event?.good)
      expect(['bumper', 'convoy', 'fair']).toContain(event?.cause)
    }
  })

  it('raise the stock the market drifts to, where a shortage cuts it', () => {
    const portId = 'lisbon'
    const good = PORTS[portId].produces[0]!
    const plain = marketTarget(createTowns(), portId, good, 10)
    const glut = {
      ...createTowns(),
      [portId]: {
        size: 1,
        shortage: { good, until: 30, cause: 'fair' as const, kind: 'glut' as const },
      },
    }
    const short = {
      ...createTowns(),
      [portId]: { size: 1, shortage: { good, until: 30, cause: 'war' as const } },
    }
    expect(marketTarget(glut, portId, good, 10)).toBe(Math.round(plain * GLUT_FACTOR))
    expect(marketTarget(short, portId, good, 10)).toBeLessThan(plain)
    expect(marketTarget(glut, portId, good, 30)).toBe(plain)
  })

  it('read as plenty, not want, in the tavern and on the market', () => {
    expect(eventEffect({ good: 'wine', until: 9, cause: 'fair', kind: 'glut' }, 'Вино')).toBe(
      'надлишок: вино',
    )
    expect(eventEffect({ good: 'wine', until: 9, cause: 'war' }, 'Вино')).toBe('дефіцит: вино')
  })
})

describe('towns in the game', () => {
  it('a new game starts every town at size 1 and days keep them in the state', () => {
    const game = createGame(7)
    expect(Object.values(game.towns ?? {}).every((town) => town.size === 1)).toBe(true)
    const next = passDay(game).state
    expect(next.towns).toBeDefined()
  })

  it('an old save without towns still passes a day', () => {
    const { towns: _towns, ...old } = createGame(7)
    expect(passDay(old).state.towns?.lisbon.size).toBeDefined()
  })

  it('a bigger town pays more rent', () => {
    expect(houseRent('venice', 1.5)).toBeGreaterThan(houseRent('venice'))
  })
})
