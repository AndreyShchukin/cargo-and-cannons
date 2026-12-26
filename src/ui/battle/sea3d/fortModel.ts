import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshLambertMaterial,
  type BufferGeometry,
} from 'three'
import { FORT_RADIUS } from '../../../data/liveBattle.ts'

/** The island's fort for the 3D battle: a rock, a round wall with guns, a tower with a flag. */
export type FortModel = { root: Group; dispose: () => void }

const ROCK = '#5d5a50'
const WALL = '#a89d86'
const DARK = '#2a241d'
const ROOF = '#8a4a34'
const FLAG = '#3f5a66'

const WALL_HEIGHT = 13
const WALL_RADIUS = FORT_RADIUS * 0.68
const MERLONS = 14
const PORTS = 10

export const buildFort = (at: { x: number; y: number }): FortModel => {
  const root = new Group()
  const geometries: BufferGeometry[] = []
  const materials = new Map<string, MeshLambertMaterial>()
  const add = (geometry: BufferGeometry, color: string, x: number, up: number, z: number): Mesh => {
    geometries.push(geometry)
    const material = materials.get(color) ?? new MeshLambertMaterial({ color, flatShading: true })
    materials.set(color, material)
    const mesh = new Mesh(geometry, material)
    mesh.position.set(x, up, z)
    root.add(mesh)
    return mesh
  }
  add(new CylinderGeometry(FORT_RADIUS * 0.84, FORT_RADIUS * 1.05, 7, 11), ROCK, 0, 2, 0)
  const wallAt = 5 + WALL_HEIGHT / 2
  add(new CylinderGeometry(WALL_RADIUS, WALL_RADIUS * 1.08, WALL_HEIGHT, 24), WALL, 0, wallAt, 0)
  for (let i = 0; i < MERLONS; i++) {
    const angle = (i / MERLONS) * Math.PI * 2
    const [x, z] = [Math.cos(angle) * WALL_RADIUS * 0.93, Math.sin(angle) * WALL_RADIUS * 0.93]
    add(new BoxGeometry(3.4, 3.6, 5.4), WALL, x, 5 + WALL_HEIGHT + 1.8, z).rotation.y = -angle
  }
  for (let i = 0; i < PORTS; i++) {
    const angle = ((i + 0.5) / PORTS) * Math.PI * 2
    const [x, z] = [Math.cos(angle) * WALL_RADIUS * 1.04, Math.sin(angle) * WALL_RADIUS * 1.04]
    add(new BoxGeometry(3, 2.6, 3), DARK, x, 5 + WALL_HEIGHT * 0.6, z).rotation.y = -angle
  }
  const top = 5 + WALL_HEIGHT
  add(new CylinderGeometry(7, 8, 16, 12), WALL, 0, top + 8, 0)
  add(new CylinderGeometry(0.5, 9, 8, 12), ROOF, 0, top + 20, 0)
  add(new CylinderGeometry(0.4, 0.4, 14, 5), DARK, 0, top + 30, 0)
  add(new BoxGeometry(10, 5.5, 0.5), FLAG, 5, top + 34, 0)
  root.position.set(at.x, 0, at.y)
  return {
    root,
    dispose: () => {
      for (const geometry of geometries) geometry.dispose()
      for (const material of materials.values()) material.dispose()
    },
  }
}
