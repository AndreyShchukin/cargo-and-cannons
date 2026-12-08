import { project, type MapPoint } from './projection.ts'

/** Where the map's ornaments sit, in map units; the label test keeps text clear of them. */

export const COMPASS = { centre: project({ lat: 37.6, lon: -15.4 }), radius: 26 }

/** Nautical miles shown by the scale bar, and its length in map units (20 per degree = 60 miles). */
export const SCALE_BAR = {
  miles: 300,
  steps: 3,
  origin: { x: 24, y: 30 } satisfies MapPoint,
  length: (300 / 60) * 20,
}

export const CARTOUCHE = { centre: { x: 70, y: 556 } satisfies MapPoint, width: 96, height: 30 }

/** Lines of latitude and longitude drawn every this many degrees. */
export const GRATICULE_STEP = 5
