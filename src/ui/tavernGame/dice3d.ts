import { Mesh, MeshStandardMaterial, Quaternion, Vector3 } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { playKnock } from '../../audio/tableSounds.ts'
import type { Room } from './room3d.ts'
import { ROLL_MS } from './showTimes.ts'
import { pipTexture } from './textures.ts'

export const DIE_SIZE = 0.46

const X = new Vector3(1, 0, 0)
const Y = new Vector3(0, 1, 0)
const Z = new Vector3(0, 0, 1)

/** Values on the sides in the order Three.js keeps them: +x, −x, +y, −y, +z, −z. */
const SIDES = [2, 5, 1, 6, 3, 4] as const

/** The turn that brings a value to the top. */
const UPRIGHT: Readonly<Record<number, readonly [Vector3, number]>> = {
  1: [X, 0],
  2: [Z, Math.PI / 2],
  3: [X, -Math.PI / 2],
  4: [X, Math.PI / 2],
  5: [Z, -Math.PI / 2],
  6: [X, Math.PI],
}

const restingTurn = (value: number, yaw: number): Quaternion => {
  const [axis, angle] = UPRIGHT[value] ?? [X, 0]
  return new Quaternion()
    .setFromAxisAngle(Y, yaw)
    .multiply(new Quaternion().setFromAxisAngle(axis, angle))
}

type Roll = {
  from: Vector3
  to: Vector3
  rest: Quaternion
  spin: Vector3
  start: number
  bounces: number
}

export type DiceSet = {
  /** Lays a die down without a throw. */
  lay: (index: number, value: number, at: Vector3) => void
  /** Throws a die from a hand; it comes to rest with `value` up. */
  roll: (index: number, value: number, from: Vector3, to: Vector3, start: number) => void
  isRolling: () => boolean
  onFrame: (now: number) => void
  dice: readonly Mesh[]
}

/** Bone dice that tumble and always end on the value the rules have already drawn. */
export const createDice = (room: Room, count: number): DiceSet => {
  const materials = SIDES.map(
    (value) => new MeshStandardMaterial({ map: pipTexture(value), roughness: 0.45 }),
  )
  const shape = new RoundedBoxGeometry(DIE_SIZE, DIE_SIZE, DIE_SIZE, 4, 0.07)
  const dice = Array.from({ length: count }, () => {
    const die = new Mesh(shape, materials)
    die.castShadow = true
    die.receiveShadow = true
    die.visible = false
    room.scene.add(die)
    return die
  })
  const rolls = new Map<number, Roll>()
  const yawOf = (index: number, value: number) => (index * 1.7 + value * 0.9) % 1.2

  return {
    dice,
    lay: (index, value, at) => {
      const die = dice[index]
      if (!die) return
      rolls.delete(index)
      die.visible = true
      die.position.copy(at)
      die.quaternion.copy(restingTurn(value, yawOf(index, value)))
    },
    roll: (index, value, from, to, start) => {
      rolls.set(index, {
        from: from.clone(),
        to: to.clone(),
        rest: restingTurn(value, yawOf(index, value)),
        spin: new Vector3(1, 0.4 + index * 0.2, 0.7 - index * 0.5).normalize(),
        start: start + index * 45,
        bounces: 0,
      })
    },
    isRolling: () => rolls.size > 0,
    onFrame: (now) => {
      for (const [index, roll] of rolls) {
        const die = dice[index]
        if (!die) continue
        const t = Math.min(1, Math.max(0, (now - roll.start) / (ROLL_MS - 100)))
        die.visible = t > 0
        const slowing = 1 - (1 - t) ** 2
        die.position.lerpVectors(roll.from, roll.to, slowing)
        // One fall and two ever lower hops.
        const hop = t < 0.4 ? 1 - (t / 0.4) ** 2 : 0
        const second = t >= 0.4 && t < 0.75 ? Math.sin(((t - 0.4) / 0.35) * Math.PI) * 0.45 : 0
        const third = t >= 0.75 ? Math.sin(((t - 0.75) / 0.25) * Math.PI) * 0.12 : 0
        die.position.y = roll.to.y + (roll.from.y - roll.to.y) * hop + second + third
        const left = (1 - t) ** 2 * 13
        die.quaternion.setFromAxisAngle(roll.spin, left).multiply(roll.rest)
        const landed = t >= 1 ? 3 : t >= 0.75 ? 2 : t >= 0.4 ? 1 : 0
        if (landed > roll.bounces) {
          roll.bounces = landed
          if (landed < 3) playKnock(landed === 1 ? 0.55 : 0.3)
        }
        if (t >= 1) rolls.delete(index)
      }
    },
  }
}
