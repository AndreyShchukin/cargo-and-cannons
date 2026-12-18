import type { PortId } from '../data/ports.ts'
import type { PlaceId } from './PortScene.tsx'
import { portArt } from './portArt.ts'
import { artPortOf } from './sceneStandIns.ts'

const illustrations = import.meta.glob<string>('./quayArt/**/*.webp', {
  eager: true,
  import: 'default',
})

export const architectureOf = (port: PortId) => {
  switch (port) {
    case 'amsterdam':
    case 'antwerp':
    case 'bergen':
    case 'gdansk':
    case 'london':
    case 'lubeck':
      return 'northern'
    case 'alexandria':
    case 'istanbul':
      return 'eastern'
    default:
      return 'southern'
  }
}

export const isTropical = (city: PortId) =>
  ['havana', 'cartagena', 'salvador', 'recife', 'veracruz', 'elmina', 'ribeiraGrande'].includes(city)

const picture = (key: string) => illustrations[`./quayArt/${key}.webp`]

export const quayArt = (port: PortId) => {
  const city = artPortOf(port)
  const style = architectureOf(city)
  const buildings = {
    tavern: picture(`${style}-tavern`),
    market: picture(`${style}-market`),
    bank: picture(`${style}-bank`),
    workshops: picture(`${style}-workshops`),
    shipyard: picture(`${style}-shipyard`),
    harbour: picture('harbour'),
  } satisfies Record<PlaceId, string | undefined>
  return {
    skyline: portArt(city) ?? picture(`ports/${city}`),
    buildings,
    palms: isTropical(city) || style === 'eastern' ? picture('palms') : undefined,
    water: picture('quay'),
    boat: picture('boat'),
  }
}

/** Only warm the destination's paint layers. The other cities stay in the asset manifest. */
export const preloadQuay = (port: PortId) => {
  const { skyline, water, boat, palms, buildings } = quayArt(port)
  for (const src of [skyline, water, boat, palms, ...Object.values(buildings)]) {
    if (src) new Image().src = src
  }
}
