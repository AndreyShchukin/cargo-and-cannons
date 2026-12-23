import { CylinderGeometry, Group, Mesh, Vector3 } from 'three'
import { playKnock } from '../../audio/tableSounds.ts'
import type { Glance } from '../../data/chanceGames.ts'
import type { Morra, MorraRound } from '../../engine/games/morra.ts'
import { layMat } from './props3d.ts'
import { createHand, HAND_REST } from './rivalFigure.ts'
import { createRoom, smooth, type RoomOptions, type Stage } from './room3d.ts'
import { morraShowMs, SHAKE_MS } from './showTimes.ts'

export type MorraTable = Stage & { show: (game: Morra, isOver: boolean) => void }

/** Hands are the whole game, so they are drawn larger than life. */
const HAND_SCALE = 1.55

const ASIDE = {
  left: { turn: -0.75, nod: 0 },
  right: { turn: 0.75, nod: 0 },
  up: { turn: 0, nod: -0.5 },
} as const satisfies Record<Glance, { turn: number; nod: number }>

const OUR_REST = new Vector3(1.5, 0.35, 2.5)
const OUR_THROW = new Vector3(0.75, 0.8, 1.35)
const THEIR_THROW = new Vector3(-0.75, 0.8, -1.35)
const BACK_MS = 350

/** Two hands over the bare table. */
export const createMorraTable = (canvas: HTMLCanvasElement, options: RoomOptions): MorraTable => {
  const { isCalm } = options
  const room = createRoom(canvas, {
    ...options,
    half: { x: 2.1, z: 2.5 },
    isBusy: () => round !== undefined,
    onFrame: (now) => {
      playRound(now)
      return undefined
    },
  })
  layMat(room, 2.3)
  const { rival, hand, solid, scene } = room
  rival.playing.group.scale.setScalar(HAND_SCALE)

  const ours = createHand(solid('#c98f66', 0.75), 1)
  const arm = new Group()
  // Turned to face him, the sleeve running back towards the player.
  ours.group.rotation.y = Math.PI
  ours.group.scale.setScalar(HAND_SCALE)
  const sleeve = new Mesh(new CylinderGeometry(0.36, 0.52, 3, 18), solid('#46525a', 0.92))
  sleeve.rotation.x = -Math.PI / 2 + 0.14
  sleeve.position.set(0, -0.12, 1.95)
  const cuff = new Mesh(new CylinderGeometry(0.42, 0.42, 0.3, 18), solid('#d9cba6', 0.9))
  cuff.rotation.x = Math.PI / 2
  cuff.position.set(0, 0, 0.5)
  arm.add(ours.group, sleeve, cuff)
  arm.traverse((each) => {
    if (each instanceof Mesh) each.castShadow = true
  })
  arm.position.copy(OUR_REST)
  scene.add(arm)

  let round: { shown: MorraRound; start: number; isOut: boolean } | undefined
  let shown: Morra | undefined

  const playRound = (now: number) => {
    if (!round) return
    const { shown: thrown, start } = round
    const passed = now - start
    const total = morraShowMs(isCalm)
    const shakeMs = isCalm ? 0 : SHAKE_MS
    if (passed < shakeMs) {
      // Up, two shakes of the fist, and down.
      const t = passed / shakeMs
      const near = smooth(Math.min(1, t * 2.5))
      const shake = Math.abs(Math.sin(t * Math.PI * 3)) * 0.55 * near
      hand.lerpVectors(HAND_REST, THEIR_THROW, near).setY(THEIR_THROW.y * near + 0.3 + shake)
      arm.position.lerpVectors(OUR_REST, OUR_THROW, near).setY(OUR_THROW.y * near + 0.3 + shake)
      return
    }
    if (!round.isOut) {
      round.isOut = true
      rival.playing.stretchOut(thrown.them.fingers)
      ours.stretchOut(thrown.us.fingers)
      playKnock(0.4)
    }
    const back = Math.max(0, Math.min(1, (passed - total + BACK_MS) / BACK_MS))
    hand.lerpVectors(THEIR_THROW, HAND_REST, smooth(back))
    arm.position.lerpVectors(OUR_THROW, OUR_REST, smooth(back))
    if (passed < total) return
    round = undefined
    look()
  }

  /** Between rounds he looks aside, thinking of his fingers. */
  const look = () => {
    rival.glance(shown && !isDone ? ASIDE[shown.glance] : undefined)
    room.wake()
  }
  let isDone = false

  return {
    show: (game, isOver) => {
      const isNew = shown !== undefined && shown.rounds !== game.rounds
      shown = game
      isDone = isOver
      const thrown = game.rounds.at(-1)
      if (isNew && thrown) {
        round = { shown: thrown, start: performance.now(), isOut: false }
        rival.glance(undefined)
        rival.playing.stretchOut(0)
        ours.stretchOut(0)
        room.wake()
      } else if (!round) look()
    },
    setInsets: room.setInsets,
    dispose: room.dispose,
  }
}
