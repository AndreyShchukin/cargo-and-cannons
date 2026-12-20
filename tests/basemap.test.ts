import { describe, expect, it } from 'vitest'
import { tilesFor } from '../src/ui/map/basemap.ts'
import { openingView } from '../src/ui/map/mapView.ts'
import { MAP_HEIGHT, MAP_WIDTH } from '../src/ui/map/projection.ts'

describe('world map tiles', () => {
  const lisbon = { x: 2400, y: 700 }

  it('loads no tiles from far out: the small picture of the whole sheet is enough', () => {
    expect(tilesFor({ x: 0, y: 0, width: MAP_WIDTH, height: MAP_HEIGHT }, 0.5)).toEqual([])
  })

  it('loads only the tiles on screen, at the finest level up close', () => {
    const view = openingView(390 / 844, lisbon)
    const all = tilesFor(view, 3)
    const tiles = all.filter(({ href }) => href.includes('chart/2/'))
    const under = all.filter(({ href }) => href.includes('chart/1/'))
    // the coarser tiles lie underneath, so a change of level never flashes the blurry sheet
    expect(all).toEqual([...under, ...tiles])
    expect(under.length).toBeGreaterThan(0)
    // a phone screen of the sailing waters needs a handful of tiles, never the whole world's 200
    expect(tiles.length).toBeLessThanOrEqual(16)
    expect(under.length).toBeLessThanOrEqual(6)
    for (const tile of tiles) {
      expect(tile.x + tile.width).toBeGreaterThan(view.x - 64)
      expect(tile.x).toBeLessThan(view.x + view.width + 64)
    }
  })

  it('uses the coarser tiles halfway out', () => {
    const tiles = tilesFor({ x: 1000, y: 200, width: 2600, height: 1500 }, 1)
    expect(tiles.length).toBeGreaterThan(0)
    expect(tiles.every(({ href }) => href.includes('chart/1/'))).toBe(true)
  })

  it('never reaches past the edge of the sheet', () => {
    const tiles = tilesFor({ x: MAP_WIDTH - 300, y: MAP_HEIGHT - 200, width: 300, height: 200 }, 4)
    for (const tile of tiles) {
      expect(tile.x + tile.width).toBeLessThanOrEqual(MAP_WIDTH + 1e-9)
      expect(tile.y + tile.height).toBeLessThanOrEqual(MAP_HEIGHT + 1e-9)
    }
  })
})

const names = (files: Record<string, unknown>, folder: string) =>
  Object.keys(files).map((path) => path.slice(path.indexOf(folder) + folder.length)).sort()

describe('baked chart pictures', () => {
  it('exist for every source tile, so no part of the sea is left blank', () => {
    const source = import.meta.glob('../public/map/**/*.webp')
    const baked = import.meta.glob('../public/chart/**/*.webp')
    expect(names(baked, '/chart/')).toEqual(names(source, '/map/'))
    expect(names(baked, '/chart/')).toContain('overview.webp')
  })
})
