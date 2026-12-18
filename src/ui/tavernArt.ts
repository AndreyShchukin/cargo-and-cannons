import type { PortId } from '../data/ports.ts'
import { chartArt } from './map/chartArt.ts'
import { architectureOf, isTropical } from './quayArt.ts'
import { artPortOf } from './sceneStandIns.ts'
import type { CornerId } from './tavernLooks.ts'

const paintings = import.meta.glob<string>('./tavernArt/*.webp', {
  eager: true,
  import: 'default',
})
const art = (file: string) => paintings[`./tavernArt/${file}.webp`]

export const TALL_HALL = '(max-aspect-ratio: 1/1)'

export const tavernArt = (port: PortId) => {
  const city = artPortOf(port)
  const region = isTropical(city) ? 'tropical' : architectureOf(city)
  const icons = {
    board: art('quill'),
    tables: chartArt.crew,
    bar: art(region === 'eastern' ? 'coffee' : 'tankard'),
    hire: art('hat'),
  } satisfies Record<CornerId, string | undefined>
  return { region, icons, wide: art(`${region}-wide`), tall: art(`${region}-tall`) }
}

/** Match the picture element so a phone only fetches the painting it needs. */
export const preloadTavern = (port: PortId) => {
  const { tall, wide } = tavernArt(port)
  const src = window.matchMedia(TALL_HALL).matches ? tall : wide
  if (src) new Image().src = src
}
