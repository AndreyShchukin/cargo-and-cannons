import { Vector3 } from 'three'
import { TABLUT_SIZE, TABLUT_SQUARES } from '../../engine/games/tablut.ts'
import { createManOf, createMenTable, type MenTable } from './men3d.ts'
import { layBoard } from './props3d.ts'
import type { RoomOptions } from './room3d.ts'
import { TABLUT_SPAN, TABLUT_STEP, tablutTexture } from './textures.ts'

const TOP = 0.3
const SCALE = 0.68

/** The tablut board: a carved throne in the middle, four camps at its edges. */
export const createTablutTable = (canvas: HTMLCanvasElement, options: RoomOptions): MenTable =>
  createMenTable(canvas, options, {
    half: { x: TABLUT_SPAN / 2, z: TABLUT_SPAN / 2 },
    top: TOP,
    spots: Array.from({ length: TABLUT_SQUARES }, (_, square) => ({
      x: ((square % TABLUT_SIZE) - 4) * TABLUT_STEP,
      z: (Math.floor(square / TABLUT_SIZE) - 4) * TABLUT_STEP,
    })),
    scale: SCALE,
    men: { k: 1, d: 8, a: 16 },
    pileSpot: (loser, index) => {
      const col = index % 2
      const row = Math.floor(index / 2)
      return loser === 'them'
        ? new Vector3(3.5 + col * 0.54, 0, 2.6 - row * 0.54)
        : new Vector3(-3.5 - col * 0.54, 0, -2.4 + row * 0.54)
    },
    createBoard: (room) => layBoard(room, tablutTexture(), TABLUT_SPAN, TABLUT_SPAN, TOP),
    // Colours go with the part played, not with the player: the king's men are always pale.
    createMan: createManOf(
      ({ solid }) => ({
        k: solid('#d9a441', 0.32, 0.55),
        d: solid('#ead8ae', 0.42),
        a: solid('#3a1d10', 0.36),
      }),
      true,
    ),
  })
