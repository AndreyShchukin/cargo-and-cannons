import { describe, expect, it } from 'vitest'
import type { SeaPath } from '../src/engine/navigation.ts'
import {
  bearing,
  courseFix,
  fixAlong,
  isCourseDone,
  milesLeft,
  sailCourse,
  startCourse,
} from '../src/engine/voyage.ts'

/** One degree north (60 miles), then one degree east along the equator (60 miles). */
const path: SeaPath = {
  points: [
    { lat: 0, lon: 0 },
    { lat: 1, lon: 0 },
    { lat: 1, lon: 1 },
  ],
  distance: 120,
}

describe('bearing', () => {
  it('is measured clockwise from north', () => {
    expect(bearing({ lat: 0, lon: 0 }, { lat: 1, lon: 0 })).toBeCloseTo(0)
    expect(bearing({ lat: 0, lon: 0 }, { lat: 0, lon: 1 })).toBeCloseTo(90)
    expect(bearing({ lat: 0, lon: 0 }, { lat: -1, lon: 0 })).toBeCloseTo(180)
    expect(bearing({ lat: 0, lon: 0 }, { lat: 0, lon: -1 })).toBeCloseTo(270)
  })
})

describe('fixAlong', () => {
  it('finds the point and heading after a number of miles', () => {
    const north = fixAlong(path, 30)
    expect(north.at.lat).toBeCloseTo(0.5)
    expect(north.heading).toBeCloseTo(0)
    const east = fixAlong(path, 90)
    expect(east.at.lat).toBeCloseTo(1)
    expect(east.at.lon).toBeCloseTo(0.5, 2)
    expect(east.heading).toBeCloseTo(90, 0)
  })

  it('stays on the path ends outside its length', () => {
    expect(fixAlong(path, -5).at).toEqual({ lat: 0, lon: 0 })
    expect(fixAlong(path, 500).at).toEqual({ lat: 1, lon: 1 })
  })
})

describe('sailCourse', () => {
  it('sails along and stops at the end', () => {
    const course = sailCourse(startCourse(path), 100)
    expect(milesLeft(course)).toBeCloseTo(20)
    expect(isCourseDone(course)).toBe(false)
    const done = sailCourse(course, 100)
    expect(isCourseDone(done)).toBe(true)
    expect(courseFix(done).at).toEqual({ lat: 1, lon: 1 })
  })
})
