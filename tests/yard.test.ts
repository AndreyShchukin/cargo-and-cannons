import { describe, expect, it } from 'vitest'
import { GOOD_IDS, GOODS, type GoodId } from '../src/data/goods.ts'
import { PORTS, type PortId } from '../src/data/ports.ts'
import { MANORS } from '../src/data/realEstate.ts'
import { WORKSHOP_IDS, WORKSHOPS, workshopsIn } from '../src/data/workshops.ts'
import type { Cargo } from '../src/engine/trade.ts'
import { createGame, type GameState } from '../src/state/game.ts'
import { crowdOf } from '../src/ui/people/origins.ts'
import { artPortOf } from '../src/ui/sceneStandIns.ts'
import { craftArt } from '../src/ui/yard/art/crafts.ts'
import { landPicture } from '../src/ui/yard/art/lands.ts'
import { townPaintOf, yardBackdrop, yardFront } from '../src/ui/yard/art/town.ts'
import { YARD_HEIGHT, YARD_WIDTH, yardSpots } from '../src/ui/yard/yardLayout.ts'
import { yardLabel, yardNote, yardStateOf } from '../src/ui/yard/yardNotes.ts'

const PORT_IDS = Object.keys(PORTS) as PortId[]
const ART = import.meta.glob<string>('../src/ui/portScenes/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
})
const paintOf = (portId: PortId) =>
  townPaintOf(ART[`../src/ui/portScenes/${artPortOf(portId)}.svg`] ?? '')

/** Every group opened is closed, no number went wrong, and nothing in it can run. */
const expectSound = (markup: string) => {
  expect(markup).not.toMatch(/NaN|undefined|Infinity/)
  expect(markup).not.toMatch(/<script|javascript:|<foreignObject|\son[a-z]+=|href=/i)
  for (const tag of ['g', 'svg']) {
    const opened = markup.match(new RegExp(`<${tag}[ >]`, 'g'))?.length ?? 0
    expect(markup.match(new RegExp(`</${tag}>`, 'g'))?.length ?? 0).toBe(opened)
  }
}

const stocked = (goods: Partial<Record<GoodId, number>>): Cargo => {
  const { cargo } = createGame(1).player
  return Object.fromEntries(
    GOOD_IDS.map((id) => [id, { ...cargo[id], quantity: goods[id] ?? 0 }]),
  ) as Cargo
}

/** A player who owns everything in Gdansk, with this in the warehouse. */
const ownerInGdansk = (goods: Partial<Record<GoodId, number>>): GameState => {
  const game = createGame(1, { startPort: 'gdansk' })
  return {
    ...game,
    estate: {
      ...game.estate,
      workshops: ['distillery', 'potashWorks'],
      warehouses: { gdansk: stocked(goods) },
      workshopLevels: { distillery: 2 },
      holdings: { gdansk: { houses: 2, hasManor: true, till: 40 } },
    },
  }
}

describe('the yard of holdings', () => {
  it.each(PORT_IDS)('%s has its own town and warehouse in the picture', (portId) => {
    const paint = paintOf(portId)
    expect(paint.prefix).not.toBe('')
    expect(paint.warehouse).toContain('pa-b-work')
    expectSound(yardBackdrop(paint))
    const state = yardStateOf(createGame(1), portId)
    expectSound(yardFront(paint, state))
    expectSound(
      yardFront(paint, {
        ...state,
        workshops: state.workshops.map((shop) => ({ ...shop, isOwned: true, level: 3 })),
        houses: 3,
        hasManor: true,
        warehouseLevel: 3,
        fill: 1,
        steward: 'Жуан Мендеш',
      }),
    )
  })

  it.each(PORT_IDS)('%s keeps every place inside the picture and gives it a name', (portId) => {
    const ids = workshopsIn(portId).map(({ id }) => id)
    const spots = yardSpots(ids)
    expect(spots.map(({ id }) => id)).toEqual(expect.arrayContaining([...ids, 'warehouse', 'houses', 'land', 'steward']))
    const game = createGame(1)
    for (const spot of spots) {
      expect(spot.x).toBeGreaterThanOrEqual(0)
      expect(spot.y).toBeGreaterThanOrEqual(0)
      expect(spot.x + spot.w).toBeLessThanOrEqual(YARD_WIDTH)
      expect(spot.y + spot.h).toBeLessThanOrEqual(YARD_HEIGHT)
      expect(yardLabel(portId, spot.id)).not.toBe('')
      expect(yardNote(game, portId, spot.id)).not.toBe('')
    }
  })

  it.each(WORKSHOP_IDS)('%s is drawn from the inside', (id) => {
    const art = craftArt(id, crowdOf(WORKSHOPS[id].portId))
    expectSound(art)
    expect(art).toContain('yard-arm')
  })

  it('draws the land of every kind', () => {
    for (const { good } of Object.values(MANORS)) {
      expect(GOODS[good]).toBeDefined()
      expectSound(landPicture(good, true))
    }
  })

  it('puts sale boards only by what is still for sale', () => {
    const paint = paintOf('gdansk')
    const boards = (game: GameState) =>
      yardFront(paint, yardStateOf(game, 'gdansk')).match(/на продаж/g)?.length ?? 0
    // two workshops, the warehouse, the houses and the land
    expect(boards(createGame(1, { startPort: 'gdansk' }))).toBe(5)
    // all that is left is the third house
    expect(boards(ownerInGdansk({}))).toBe(1)
  })

  it('tells a working workshop from one that waits for input', () => {
    const game = ownerInGdansk({ grain: 100 })
    expect(yardNote(game, 'gdansk', 'distillery')).toBe('працює, рівень 2')
    expect(yardNote(game, 'gdansk', 'potashWorks')).toBe('стоїть, бракує сировини')
    const [distillery, potashWorks] = yardStateOf(game, 'gdansk').workshops
    expect(distillery).toMatchObject({ isOwned: true, isWorking: true, level: 2 })
    expect(potashWorks).toMatchObject({ isOwned: true, isWorking: false })
  })
})
