import { MAP_HEIGHT, MAP_WIDTH, project, type MapPoint } from './projection.ts'

/** Where the map's ornaments sit, in map units; the label test keeps text clear of them. */

export const COMPASS = { centre: project({ lat: 37.6, lon: -15.4 }), radius: 26 }

/** Nautical miles shown by the scale bar, and its length in map units (20 per degree = 60 miles). */
const SCALE_LENGTH = (300 / 60) * 20

/** Bottom right, out of the way of the cards laid over the map's left side. */
export const SCALE_BAR = {
  miles: 300,
  steps: 3,
  origin: { x: MAP_WIDTH - 28 - SCALE_LENGTH, y: MAP_HEIGHT - 30 } satisfies MapPoint,
  length: SCALE_LENGTH,
}

/** The title panel, top right over the empty steppe. */
export const CARTOUCHE = {
  centre: { x: MAP_WIDTH - 74, y: 36 } satisfies MapPoint,
  width: 96,
  height: 30,
}

/** Lines of latitude and longitude drawn every this many degrees. */
export const GRATICULE_STEP = 5
