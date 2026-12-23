import {
  CapsuleGeometry,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  SphereGeometry,
  Euler,
  Vector3,
  BoxGeometry,
} from 'three'
import type { Arm } from '../../../engine/kraken.ts'
import { onShip, lashOf } from '../../../engine/kraken.ts'
import type { Vessel } from '../../../engine/liveBattle.ts'
import type { DeckPlan } from './shipModel.ts'

/** The crew on our deck while the Kraken is about: at their guns, at the axes, or flat on the planks. */
export type DeckHands = {
  group: Group
  update: (moment: {
    ship: Vessel
    deck: number
    plan: DeckPlan
    grip: Arm | undefined
    chopping: boolean
    time: number
  }) => void
  dispose: () => void
}

const MOST = 14
/** Taller than life, so a man reads from the camera's height. */
const HEIGHT = 4

const COATS = [
  new Color('#46525a'),
  new Color('#6e4a2a'),
  new Color('#5a6148'),
  new Color('#8a6a44'),
]

export const createDeckHands = (): DeckHands => {
  const bodyShape = new CapsuleGeometry(0.62, 1.9, 3, 7)
  const headShape = new SphereGeometry(0.62, 8, 7)
  const axeShape = new BoxGeometry(0.28, 3, 0.28)
  const bladeShape = new BoxGeometry(0.3, 0.8, 1.3)
  const plain = new MeshLambertMaterial({ color: '#ffffff' })
  const skin = new MeshLambertMaterial({ color: '#c99b72' })
  const wood = new MeshLambertMaterial({ color: '#7a5230' })
  const steel = new MeshLambertMaterial({ color: '#dcdad2' })
  const bodies = new InstancedMesh(bodyShape, plain, MOST)
  const heads = new InstancedMesh(headShape, skin, MOST)
  const axes = new InstancedMesh(axeShape, wood, MOST)
  const blades = new InstancedMesh(bladeShape, steel, MOST)
  const parts = [bodies, heads, axes, blades]
  const group = new Group()
  for (const part of parts) {
    part.frustumCulled = false
    group.add(part)
  }
  for (let i = 0; i < MOST; i++)
    bodies.setColorAt(i, COATS[i % COATS.length] ?? COATS[0] ?? new Color())

  const base = new Matrix4()
  const local = new Matrix4()
  const turn = new Quaternion()
  const euler = new Euler()
  const one = new Vector3(1, 1, 1)
  const spot = new Vector3()
  /** Puts one piece of a man where it belongs in his own measure. */
  const place = (part: InstancedMesh, i: number, x: number, y: number, z: number, lean = 0) => {
    local.compose(spot.set(x, y, z), turn.setFromEuler(euler.set(0, 0, lean)), one)
    part.setMatrixAt(i, local.premultiply(base))
  }

  return {
    group,
    update: ({ ship, deck, plan, grip, chopping, time }) => {
      const count = Math.min(MOST, Math.max(0, ship.sailors))
      const flat = grip !== undefined && !chopping && lashOf(grip, time) > 0
      const long = plan.fore - plan.aft
      for (let i = 0; i < count; i++) {
        const side = i % 2 === 0 ? -1 : 1
        const share = (Math.floor(i / 2) + 0.5) / (MOST / 2)
        let along = plan.aft + long * share + Math.sin(i * 5.1) * 1.2
        let across = side * plan.halfAt(along) * (0.45 + 0.3 * Math.sin(i * 3.7) ** 2)
        let face = side * (Math.PI / 2)
        const working = chopping && grip?.hold !== undefined && i < 8
        if (working && grip?.hold) {
          // Four a side of the coil, facing it, swinging in turn.
          const row = Math.floor(i / 2)
          along = grip.hold.along + side * 5.6
          across = (row - 1.5) * (plan.halfAt(along) * 0.45)
          face = side > 0 ? Math.PI : 0
        } else {
          across += Math.sin(time * 0.6 + i * 2) * 0.5
        }
        const at = onShip(ship, along, across)
        euler.set(0, -(ship.heading + face), flat ? -Math.PI / 2 + 0.12 : working ? -0.2 : 0)
        base.compose(
          spot.set(at.x, deck + 0.7 + (flat ? 0.5 : 0), at.y),
          turn.setFromEuler(euler),
          new Vector3(HEIGHT / 4, HEIGHT / 4, HEIGHT / 4),
        )
        place(bodies, i, 0, 1.6, 0)
        place(heads, i, 0.05, 3.5, 0)
        if (working) {
          const swing = Math.max(0, Math.sin(time * 7 + i * 1.3))
          const lean = 0.5 - swing * 2
          place(axes, i, 1.1 - Math.sin(lean) * 1.3, 2.5 + Math.cos(lean) * 1.3, 0, lean)
          place(blades, i, 1.1 - Math.sin(lean) * 2.7, 2.5 + Math.cos(lean) * 2.7, 0, lean)
        } else {
          local.makeScale(0, 0, 0)
          axes.setMatrixAt(i, local)
          blades.setMatrixAt(i, local)
        }
      }
      for (const part of parts) {
        part.count = count
        part.instanceMatrix.needsUpdate = true
      }
    },
    dispose: () => {
      for (const shape of [bodyShape, headShape, axeShape, bladeShape, plain, skin, wood, steel])
        shape.dispose()
      for (const part of parts) part.dispose()
    },
  }
}
