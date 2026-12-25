import { describe, expect, it } from 'vitest'
import {
  chandlerLine,
  CRATE_PLACES,
  CRATE_SIZE,
  layOut,
  standingAt,
  takeFrom,
} from '../src/ui/chandlery/counterRules.ts'

describe('the chandler’s counter', () => {
  it('lays out exactly what the store room still takes', () => {
    for (let room = 0; room <= 95; room++) {
      const { crates, pieces } = layOut(room)
      expect(crates * CRATE_SIZE + pieces).toBe(room)
      expect(pieces).toBeLessThanOrEqual(CRATE_SIZE)
    }
  })

  it('always leaves something to buy by the piece while anything fits', () => {
    expect(layOut(41)).toEqual({ crates: 4, pieces: 1 })
    expect(layOut(40)).toEqual({ crates: 3, pieces: 10 })
    expect(layOut(3)).toEqual({ crates: 0, pieces: 3 })
  })

  it('takes away the crate that was bought and leaves the others where they stood', () => {
    const bought = takeFrom(1, 4, CRATE_PLACES, [])
    expect(standingAt(3, CRATE_PLACES, bought)).toEqual([0, 2, 3])
  })

  it('leaves the bought place empty even when more crates wait behind', () => {
    const bought = takeFrom(2, 40, CRATE_PLACES, [])
    expect(standingAt(39, CRATE_PLACES, bought)).toEqual([0, 1, 3])
  })

  it('sells any number down to nothing, always showing something until the end', () => {
    for (const isCrateFirst of [true, false]) {
      let room = 137
      let crateGaps: number[] = []
      let pieceGaps: number[] = []
      while (room > 0) {
        const { crates, pieces } = layOut(room)
        const crate = standingAt(crates, CRATE_PLACES, crateGaps)[0]
        const piece = standingAt(pieces, CRATE_SIZE, pieceGaps)[0]
        expect(crate === undefined).toBe(crates === 0)
        expect(standingAt(pieces, CRATE_SIZE, pieceGaps)).toHaveLength(pieces)
        if (isCrateFirst && crate !== undefined) {
          crateGaps = takeFrom(crate, crates, CRATE_PLACES, crateGaps)
          room -= CRATE_SIZE
        } else {
          pieceGaps = takeFrom(piece ?? -1, pieces, CRATE_SIZE, pieceGaps)
          room -= 1
        }
      }
      expect(room).toBe(0)
    }
  })

  it('has the chandler speak of a full store before anything else', () => {
    const moment = { sale: undefined, isStoreFull: true, isBroke: true, isHungry: true }
    expect(chandlerLine(moment)).toContain('Комора повна')
    expect(chandlerLine({ ...moment, isStoreFull: false })).toContain('монети')
  })
})
