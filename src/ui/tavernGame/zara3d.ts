import { Vector3 } from 'three'
import type { Zara } from '../../engine/games/zara.ts'
import { createDice, DIE_SIZE } from './dice3d.ts'
import { createFling, createRing, layMat } from './props3d.ts'
import { createRoom, type RoomOptions, type Stage } from './room3d.ts'

export type ZaraView = {
  game: Zara
  /** Dice the player means to leave lying. */
  keep: readonly boolean[]
}

export type ZaraTable = Stage & {
  show: (view: ZaraView) => void
  /** The die under this place of the canvas. */
  dieAt: (x: number, y: number) => number | undefined
}

const REACH = 0.55

const spotOf = (index: number): Vector3 =>
  new Vector3((index - 1) * 1.15, 0.05 + DIE_SIZE / 2, index === 1 ? 0.35 : -0.1)

/** Three dice on a round of leather. */
export const createZaraTable = (canvas: HTMLCanvasElement, options: RoomOptions): ZaraTable => {
  const room = createRoom(canvas, {
    ...options,
    half: { x: 2.4, z: 2.2 },
    isBusy: () => dice.isRolling() || fling.isOn(),
    onFrame: (now) => {
      dice.onFrame(now)
      fling.onFrame(now)
      return dice.isRolling() ? dice.dice[0]?.position : undefined
    },
  })
  layMat(room)
  const dice = createDice(room, 3)
  const fling = createFling(room)
  const rings = [0, 1, 2].map((index) => {
    const ring = createRing(room, 0.42)
    ring.position.copy(spotOf(index)).setY(0.065)
    return ring
  })
  let shown: Zara | undefined

  return {
    show: ({ game, keep }) => {
      const { last } = game
      const isNew = shown !== undefined && shown.last !== last
      const isFirst = shown === undefined
      shown = game
      for (const [index, ring] of rings.entries()) ring.visible = keep[index] === true
      if (game.dice && (isFirst || options.isCalm))
        game.dice.forEach((value, index) => dice.lay(index, value, spotOf(index)))
      else if (game.dice && isNew && last && last.move.kind !== 'bank') {
        const now = performance.now()
        const isTheirs = last.side === 'them'
        if (isTheirs) fling.begin(now)
        const from = isTheirs ? new Vector3(-0.3, 1.3, -2) : new Vector3(0.4, 1.6, 3)
        const kept = last.move.kind === 'rethrow' ? last.move.keep : []
        game.dice.forEach((value, index) => {
          if (!kept[index]) dice.roll(index, value, from, spotOf(index), now + (isTheirs ? 90 : 0))
        })
      }
      room.wake()
    },
    dieAt: (x, y) => {
      const place = room.placeAt(x, y, DIE_SIZE)
      if (!place) return undefined
      const near = [0, 1, 2]
        .map((index) => {
          const spot = spotOf(index)
          return { index, far: Math.hypot(spot.x - place.x, spot.z - place.z) }
        })
        .sort((a, b) => a.far - b.far)[0]
      return near && near.far < REACH ? near.index : undefined
    },
    setInsets: room.setInsets,
    dispose: room.dispose,
  }
}
