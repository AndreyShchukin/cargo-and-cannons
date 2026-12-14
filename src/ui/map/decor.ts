import { project, type MapPoint } from './projection.ts'

/** Where the map's ornaments sit, in map units; the label test keeps text clear of them. */

/**
 * Compass roses: a small one off Portugal for the waters ships sail, and a
 * great one in the empty southern Indian Ocean for the whole world.
 */
export const COMPASSES = [
  { centre: project({ lat: 37.6, lon: -15.4 }), radius: 26 },
  { centre: project({ lat: -40, lon: 92 }), radius: 90 },
] as const satisfies readonly { centre: MapPoint; radius: number }[]

/** The rose the rhumb lines fan out from. */
export const COMPASS = COMPASSES[0]

/**
 * Nautical miles shown by the scale bar, and its length in map units: on
 * Mercator's sheet a mile is longest in the north, so the bar sits at 45°
 * north, where a degree (60 miles) is 20 units.
 */
const SCALE_LENGTH = (300 / 60) * 20

/** In the open Atlantic at 45° north, where its length holds. */
export const SCALE_BAR = {
  miles: 300,
  steps: 3,
  origin: project({ lat: 44.4, lon: -44 }),
  length: SCALE_LENGTH,
}

/** The title panel, set large in the empty South Atlantic so it reads from far out. */
export const CARTOUCHE = {
  centre: project({ lat: -47, lon: -28 }),
  width: 440,
  height: 128,
}

/** Lines of latitude and longitude drawn every this many degrees. */
export const GRATICULE_STEP = 5

/** The lines of the sphere drawn stronger: the equator, the tropics and the Arctic circle. */
export const SPHERE_LINES = [0, 23.44, -23.44, 66.56] as const
