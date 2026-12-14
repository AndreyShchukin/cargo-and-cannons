import { describe, expect, it } from 'vitest'
import { PORTS, type PortId } from '../src/data/ports.ts'
import { SCENE_HEIGHT, SCENE_SPOTS, SCENE_WIDTH, shipOf } from '../src/ui/portSceneSpots.ts'
import { crowdOf } from '../src/ui/quayCrowd.ts'
import { artPortOf } from '../src/ui/sceneStandIns.ts'

const PORT_IDS = Object.keys(PORTS) as PortId[]
const ART = import.meta.glob<string>('../src/ui/portScenes/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
})
const artOf = (portId: PortId) => ART[`../src/ui/portScenes/${artPortOf(portId)}.svg`] ?? ''

describe('port entry scenes', () => {
  it.each(PORT_IDS)('%s has a picture with every place drawn and nothing that runs', (portId) => {
    const art = artOf(portId)
    expect(art.startsWith('<svg')).toBe(true)
    for (const name of ['tavern', 'market', 'bank', 'work', 'yard', 'harbour']) {
      expect(art).toContain(`pa-b-${name}`)
    }
    expect(art).not.toMatch(/<script|javascript:|<foreignObject|\son[a-z]+=|href="http/i)
  })

  it.each(PORT_IDS)('%s keeps every clickable place inside the picture', (portId) => {
    for (const spot of Object.values(SCENE_SPOTS[artPortOf(portId)])) {
      expect(spot.x).toBeGreaterThanOrEqual(0)
      expect(spot.y).toBeGreaterThanOrEqual(0)
      expect(spot.x + spot.w).toBeLessThanOrEqual(SCENE_WIDTH)
      expect(spot.y + spot.h).toBeLessThanOrEqual(SCENE_HEIGHT)
    }
  })

  it.each(PORT_IDS)('%s has its ship to lay over the walkers', (portId) => {
    const ship = shipOf(artOf(portId))
    expect(ship.startsWith('<g class="pa-b pa-b-harbour">')).toBe(true)
    expect(ship.endsWith('</g>')).toBe(true)
    expect(ship).not.toContain(' id="')
  })

  it.each(PORT_IDS)('%s has a varied crowd that keeps to the quay', (portId) => {
    const crowd = crowdOf(portId)
    expect(new Set(crowd.map(({ kind }) => kind)).size).toBeGreaterThanOrEqual(7)
    for (const walker of crowd) {
      for (const x of [walker.from, walker.to]) {
        expect(x).toBeGreaterThanOrEqual(0)
        expect(x).toBeLessThanOrEqual(864)
      }
      expect(walker.seconds).toBeGreaterThan(5)
    }
    expect(crowdOf(portId)).toEqual(crowd)
  })
})
