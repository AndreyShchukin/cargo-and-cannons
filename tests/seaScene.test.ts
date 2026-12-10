import { describe, expect, it } from 'vitest'
import { GOOD_IDS } from '../src/data/goods.ts'
import { SHIP_TYPES } from '../src/data/ships.ts'
import type { ShipTypeId } from '../src/data/ships.ts'
import { shipSize } from '../src/ui/ships/shipBuilds.ts'
import { PARCEL_OF, SCENE_MS, sceneScale } from '../src/ui/map/seaScene.ts'

describe('sea event scene', () => {
  it('fits every ship type on the scene, masts and all', () => {
    for (const type of Object.keys(SHIP_TYPES) as ShipTypeId[]) {
      const size = shipSize(type)
      expect(size.height * sceneScale(type)).toBeLessThanOrEqual(92)
      expect((size.half * 2 + 12) * sceneScale(type)).toBeLessThan(200)
    }
  })

  it('has a parcel shape for every good', () => {
    for (const id of GOOD_IDS) expect(PARCEL_OF[id]).toBeDefined()
  })

  it('plays each event out in a few seconds at most', () => {
    for (const ms of Object.values(SCENE_MS)) expect(ms).toBeLessThanOrEqual(3000)
  })
})
