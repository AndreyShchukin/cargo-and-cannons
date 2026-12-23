import { Vector3 } from 'three'
import { MILL_MEN } from '../../data/boardGames.ts'
import { MILL_POINTS, millPlace } from '../../engine/games/mill.ts'
import { createManOf, createMenTable, type MenTable } from './men3d.ts'
import { layBoard } from './props3d.ts'
import type { RoomOptions } from './room3d.ts'
import { MILL_SPAN, MILL_STEP, millTexture } from './textures.ts'

const TOP = 0.3
const SCALE = 0.86

/** The mill's three squares; men wait in a row at each player's edge. */
export const createMillTable = (canvas: HTMLCanvasElement, options: RoomOptions): MenTable =>
  createMenTable(canvas, options, {
    half: { x: MILL_SPAN / 2, z: 3.45 },
    top: TOP,
    spots: Array.from({ length: MILL_POINTS }, (_, point) => {
      const { col, row } = millPlace(point)
      return { x: (col - 3) * MILL_STEP, z: (row - 3) * MILL_STEP }
    }),
    scale: SCALE,
    men: { u: MILL_MEN, t: MILL_MEN },
    pileSpot: (loser, index) => {
      const col = index % 2
      const row = Math.floor(index / 2)
      return loser === 'them'
        ? new Vector3(3.4 + col * 0.66, 0, 2.3 - row * 0.66)
        : new Vector3(-3.4 - col * 0.66, 0, -2.2 + row * 0.66)
    },
    // The far row is packed closer: his hand lies beside it.
    waitingSpot: (owner, index) =>
      owner === 'us'
        ? new Vector3(-2.5 + index * 0.625, 0, 3.3)
        : new Vector3(-1.4 + (index % 5) * 0.62, 0, index < 5 ? -3.3 : -3.9),
    createBoard: (room) => layBoard(room, millTexture(), MILL_SPAN, MILL_SPAN, TOP),
    createMan: createManOf(({ solid }) => ({
      u: solid('#ead8ae', 0.42),
      t: solid('#3a1d10', 0.36),
    })),
  })
