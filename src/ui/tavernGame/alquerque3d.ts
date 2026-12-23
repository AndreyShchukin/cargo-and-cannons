import { Vector3 } from 'three'
import { colOf, POINTS, rowOf } from '../../engine/games/alquerque.ts'
import { createManOf, createMenTable, type MenTable } from './men3d.ts'
import { layBoard } from './props3d.ts'
import type { RoomOptions } from './room3d.ts'
import { alquerqueTexture, BOARD_SPAN } from './textures.ts'

/** Height of the board's face over the table. */
const TOP = 0.34

/** The alquerque board with its men. */
export const createAlquerqueTable = (canvas: HTMLCanvasElement, options: RoomOptions): MenTable =>
  createMenTable(canvas, options, {
    half: { x: BOARD_SPAN / 2, z: BOARD_SPAN / 2 },
    top: TOP,
    spots: Array.from({ length: POINTS }, (_, point) => ({
      x: colOf(point) - 2,
      z: rowOf(point) - 2,
    })),
    scale: 1,
    men: { u: 12, t: 12 },
    isJumping: true,
    // His lost men beside our right hand, ours beside his.
    pileSpot: (loser, index) => {
      const col = index % 2
      const row = Math.floor(index / 2)
      return loser === 'them'
        ? new Vector3(3.35 + col * 0.76, 0, 2.3 - row * 0.76)
        : new Vector3(-3.35 - col * 0.76, 0, -2.3 + row * 0.76)
    },
    createBoard: (room) => layBoard(room, alquerqueTexture(), BOARD_SPAN, BOARD_SPAN, TOP),
    createMan: createManOf(({ solid }) => ({
      u: solid('#ead8ae', 0.42),
      t: solid('#3a1d10', 0.36),
    })),
  })
