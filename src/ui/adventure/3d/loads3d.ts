import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshLambertMaterial,
  SphereGeometry,
  type BufferGeometry,
  type Material,
} from 'three'
import type { LoadKind } from '../../../data/galleon.ts'

/** The things worth fetching from the galleon, made of a few plain pieces. */
export const createLoadMaker = () => {
  const owned: (BufferGeometry | Material)[] = []
  const paint = (color: string, emissive = '#000000') => {
    const material = new MeshLambertMaterial({ color, emissive })
    owned.push(material)
    return material
  }
  const keep = <T extends BufferGeometry>(geometry: T): T => {
    owned.push(geometry)
    return geometry
  }
  const oak = paint('#8a5a2c')
  const iron = paint('#3a3a36')
  const silver = paint('#e6e8e0', '#5a5c56')
  const bronze = paint('#b08d45', '#3a2a0c')
  const gold = paint('#e3b64e', '#6a4708')
  const box = keep(new BoxGeometry(1, 1, 1))
  const coin = keep(new SphereGeometry(0.2, 7, 5))
  const barrel = keep(new CylinderGeometry(0.24, 0.4, 3.3, 12))
  const ring = keep(new CylinderGeometry(0.42, 0.42, 0.16, 12))
  const knob = keep(new SphereGeometry(0.2, 8, 6))

  const block = (
    parent: Group,
    material: Material,
    size: readonly number[],
    at: readonly number[],
  ) => {
    const mesh = new Mesh(box, material)
    mesh.scale.set(size[0] ?? 1, size[1] ?? 1, size[2] ?? 1)
    mesh.position.set(at[0] ?? 0, at[1] ?? 0, at[2] ?? 0)
    parent.add(mesh)
    return mesh
  }

  const chest = (): Group => {
    const group = new Group()
    block(group, oak, [1.7, 0.85, 1.1], [0, 0.42, 0])
    for (const x of [-0.6, 0.6]) block(group, iron, [0.16, 0.9, 1.16], [x, 0.43, 0])
    // The lid is thrown back and silver is heaped inside.
    const lid = block(group, oak, [1.7, 0.16, 1.05], [0, 1.25, -0.72])
    lid.rotation.x = 1.15
    for (let i = 0; i < 13; i++) {
      const piece = new Mesh(coin, silver)
      piece.position.set(
        ((i % 5) - 2) * 0.32,
        0.86 + (i % 3) * 0.07,
        (Math.floor(i / 5) - 1) * 0.32,
      )
      group.add(piece)
    }
    return group
  }

  const guns = (): Group => {
    const group = new Group()
    for (const [z, turn] of [
      [-0.5, 0.12],
      [0.55, -0.16],
    ] as const) {
      const gun = new Group()
      const tube = new Mesh(barrel, bronze)
      tube.rotation.z = Math.PI / 2
      gun.add(tube)
      for (const x of [-1.2, -0.1, 1.5]) {
        const band = new Mesh(ring, bronze)
        band.rotation.z = Math.PI / 2
        band.position.x = x
        band.scale.setScalar(x > 1 ? 0.75 : 1)
        gun.add(band)
      }
      const cascabel = new Mesh(knob, bronze)
      cascabel.position.x = -1.85
      gun.add(cascabel)
      gun.position.set(0, 0.42, z)
      gun.rotation.y = turn
      group.add(gun)
    }
    return group
  }

  const cabin = (): Group => {
    const group = new Group()
    block(group, gold, [1.3, 0.75, 0.9], [0, 0.4, 0])
    block(group, oak, [1.1, 0.5, 0.94], [0, 0.4, 0])
    block(group, gold, [1.36, 0.22, 0.96], [0, 0.88, 0])
    const jewel = new Mesh(knob, silver)
    jewel.position.set(0, 1.05, 0)
    group.add(jewel)
    return group
  }

  return {
    make: (kind: LoadKind): Group => ({ chest, guns, cabin })[kind](),
    dispose: () => {
      for (const thing of owned) thing.dispose()
    },
  }
}
