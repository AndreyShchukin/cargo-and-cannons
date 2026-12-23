import { CapsuleGeometry, ConeGeometry, Mesh, SphereGeometry, TorusGeometry, Vector3 } from 'three'
import { RIMAU_MEN } from '../../data/tigersCardsAndBeans.ts'
import { RIMAU_POINTS } from '../../engine/games/rimau.ts'
import { createMenTable, manShape, type MenTable } from './men3d.ts'
import { layBoard } from './props3d.ts'
import type { Room, RoomOptions } from './room3d.ts'
import { RIMAU_LENGTH, RIMAU_WIDTH, rimauSpot, rimauTexture } from './textures.ts'

const TOP = 0.3
const SCALE = 0.8

/** A carved tiger lying down: a long back, a big head, stripes and a curled tail. */
const createTiger = ({ solid }: Room): Mesh => {
  const coat = solid('#c7802f', 0.45)
  const dark = solid('#2a1509', 0.6)
  const cream = solid('#efdcb0', 0.55)
  const tiger = new Mesh(new CapsuleGeometry(0.24, 0.46, 8, 18), coat)
  tiger.geometry.rotateX(Math.PI / 2).translate(0, 0.26, -0.06)
  const add = (mesh: Mesh, x: number, y: number, z: number): Mesh => {
    mesh.position.set(x, y, z)
    mesh.castShadow = true
    tiger.add(mesh)
    return mesh
  }
  for (const z of [-0.34, -0.19, -0.04, 0.11])
    add(new Mesh(new TorusGeometry(0.235, 0.024, 6, 24), dark), 0, 0.26, z)
  add(new Mesh(new SphereGeometry(0.235, 20, 14), coat), 0, 0.5, 0.36)
  add(new Mesh(new SphereGeometry(0.12, 16, 10), cream), 0, 0.44, 0.52)
  add(new Mesh(new SphereGeometry(0.045, 10, 8), dark), 0, 0.5, 0.63)
  for (const side of [-1, 1]) {
    add(new Mesh(new ConeGeometry(0.085, 0.16, 12), coat), side * 0.15, 0.72, 0.32)
    add(new Mesh(new SphereGeometry(0.032, 8, 6), dark), side * 0.1, 0.57, 0.555)
    add(
      new Mesh(new CapsuleGeometry(0.075, 0.26, 6, 10), coat),
      side * 0.18,
      0.09,
      0.36,
    ).rotation.x = Math.PI / 2
    add(new Mesh(new SphereGeometry(0.15, 14, 10), coat), side * 0.2, 0.15, -0.24)
  }
  add(
    new Mesh(new TorusGeometry(0.2, 0.045, 8, 20, Math.PI * 1.1), dark),
    0.16,
    0.12,
    -0.4,
  ).rotation.x = Math.PI / 2
  return tiger
}

/** Two tigers and the crowd; men not laid out yet wait on the left, the eaten lie on the right. */
export const createRimauTable = (canvas: HTMLCanvasElement, options: RoomOptions): MenTable => {
  const shape = manShape()
  let cloth: ReturnType<Room['solid']> | undefined
  return createMenTable(canvas, options, {
    half: { x: RIMAU_WIDTH / 2 + 0.98, z: RIMAU_LENGTH / 2 },
    top: TOP,
    spots: Array.from({ length: RIMAU_POINTS }, (_, point) => rimauSpot(point)),
    scale: SCALE,
    men: { t: 2, m: RIMAU_MEN },
    pileSpot: (_, index) =>
      new Vector3(2.48 + (index % 2) * 0.55, 0, 2.3 - Math.floor(index / 2) * 0.58),
    waitingSpot: (_, index) =>
      new Vector3(-2.48 - (index % 2) * 0.55, 0, 2.3 - Math.floor(index / 2) * 0.58),
    isJumping: true,
    createBoard: (room) => layBoard(room, rimauTexture(), RIMAU_WIDTH, RIMAU_LENGTH, TOP),
    // Colours go with the part played, not with the player: the men are always pale.
    createMan: (mark, room) => {
      if (mark === 't') return createTiger(room)
      cloth ??= room.solid('#ead8ae', 0.42)
      return new Mesh(shape, cloth)
    },
  })
}
