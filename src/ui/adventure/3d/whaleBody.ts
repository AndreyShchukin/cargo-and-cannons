import {
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  DodecahedronGeometry,
  DoubleSide,
  Euler,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type Material,
} from 'three'
import { BLOWHOLE, BOAT, WHALE_BACK } from '../../../data/whale.ts'
import { clamp01, hash, noise, smooth } from './stageKit.ts'

/** The island that is a whale: hide under sand and moss, an eye by the waterline, flukes far astern. */

export type WhaleBody = {
  group: Group
  update: (moment: { time: number; stir: number; sunk: number; isListening: boolean }) => void
  dispose: () => void
}

/** How high its back stands over the water at this spot; below nought off the edge. */
export const backAt = (x: number, y: number): number => {
  const out = Math.hypot(x / (WHALE_BACK.x * 1.07), y / (WHALE_BACK.y * 1.12))
  const dome = out < 1 ? (1 - out ** 2.3) ** 0.75 : -(out - 1) * 2.4
  const knots = (noise(x * 0.16 + 30, y * 0.16 + 30) - 0.5) * 1.1 * smooth(1, 0.7, out)
  return dome * WHALE_BACK.height + knots
}

export const createWhaleBody = (): WhaleBody => {
  const group = new Group()
  const owned: (BufferGeometry | Material)[] = []
  const paint = (color: string, options: { painted?: boolean; glow?: string } = {}) => {
    const material = new MeshLambertMaterial({
      color,
      side: DoubleSide,
      ...(options.painted && { vertexColors: true }),
      ...(options.glow && { emissive: options.glow }),
    })
    owned.push(material)
    return material
  }
  const keep = <T extends BufferGeometry>(geometry: T): T => {
    owned.push(geometry)
    return geometry
  }

  // The back: a sheet draped over the dome, sand on top and bare hide at the water.
  const back = keep(new PlaneGeometry(WHALE_BACK.x * 2.5, WHALE_BACK.y * 2.9, 170, 70))
  back.rotateX(-Math.PI / 2)
  const spots = back.getAttribute('position')
  const tints = new Float32Array(spots.count * 3)
  const [sand, moss, hide, wet] = ['#c9b586', '#7f8a55', '#59625f', '#333d3d'].map(
    (c) => new Color(c),
  ) as [Color, Color, Color, Color]
  const tint = new Color()
  for (let i = 0; i < spots.count; i++) {
    const [x, y] = [spots.getX(i), spots.getZ(i)]
    const up = backAt(x, y)
    spots.setY(i, up)
    const out = Math.hypot(x / WHALE_BACK.x, y / WHALE_BACK.y)
    const patch = noise(x * 0.13 + 7, y * 0.13 + 7)
    tint.copy(sand).lerp(moss, smooth(0.5, 0.68, patch))
    tint.lerp(hide, smooth(0.62, 0.9, out + (noise(x * 0.3, y * 0.3) - 0.5) * 0.3))
    tint.lerp(hide, smooth(8, 4, Math.hypot(x - BLOWHOLE.x, y - BLOWHOLE.y)) * 0.9)
    tint.lerp(wet, smooth(1.6, 0.2, up) * 0.85)
    tint.multiplyScalar(0.9 + hash(i) * 0.14)
    tint.toArray(tints, i * 3)
  }
  back.setAttribute('color', new BufferAttribute(tints, 3))
  back.computeVertexNormals()
  group.add(new Mesh(back, paint('#ffffff', { painted: true })))

  // The great head, low in the water, with the groove of its mouth and an eye on the near side.
  const dark = paint('#3e4847')
  const head = new Mesh(keep(new SphereGeometry(1, 28, 18)), dark)
  head.scale.set(30, 9, 20)
  head.position.set(64, -2.6, 0)
  group.add(head)
  const eye = new Group()
  eye.position.set(58, 2, 16.6)
  eye.rotation.set(-0.45, 0.1, 0)
  group.add(eye)
  const ball = new Mesh(
    keep(new SphereGeometry(1.7, 18, 14)),
    paint('#e2b45c', { glow: '#5a3806' }),
  )
  ball.scale.z = 0.55
  const pupil = new Mesh(keep(new SphereGeometry(0.8, 14, 10)), paint('#120d08'))
  pupil.scale.set(0.8, 1.2, 0.4)
  pupil.position.z = 0.8
  const socket = new Mesh(keep(new TorusGeometry(1.95, 0.5, 8, 22)), dark)
  const lidShape = keep(new SphereGeometry(1.86, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2))
  const lids = [1, -1].map((side) => {
    const hinge = new Group()
    const lid = new Mesh(lidShape, dark)
    lid.scale.set(1, side, 0.62)
    hinge.add(lid)
    eye.add(hinge)
    return hinge
  })
  eye.add(ball, pupil, socket)

  // Flukes astern.
  const tail = new Group()
  tail.position.set(-68, -5, 0)
  tail.scale.setScalar(1.35)
  const stem = new Mesh(keep(new ConeGeometry(4.2, 30, 14)), dark)
  stem.position.y = -14
  stem.scale.z = 0.7
  tail.add(stem)
  group.add(tail)
  const outline: readonly (readonly [number, number, number])[] = [
    [0, 0, 0],
    [-1, 13, 4],
    [-7, 17, 15],
    [-4, 12.5, 17],
    [-1, 9.5, 9],
    [1, 9, 0],
  ]
  for (const side of [-1, 1]) {
    const shape = keep(new BufferGeometry())
    const corners = outline.slice(1, -1).flatMap((_, i) => [0, i + 1, i + 2])
    shape.setAttribute(
      'position',
      new BufferAttribute(
        new Float32Array(
          corners.flatMap((i) => {
            const [x, up, z] = outline[i] ?? [0, 0, 0]
            return [x, up, z * side]
          }),
        ),
        3,
      ),
    )
    shape.computeVertexNormals()
    tail.add(new Mesh(shape, dark))
  }

  // The blowhole: two lips in a hollow.
  for (const side of [-1, 1]) {
    const lip = new Mesh(keep(new SphereGeometry(1, 14, 8)), dark)
    lip.scale.set(2.4, 0.8, 0.8)
    lip.position.set(BLOWHOLE.x, backAt(BLOWHOLE.x, BLOWHOLE.y) + 0.15, BLOWHOLE.y + side * 0.95)
    lip.rotation.y = side * 0.24
    group.add(lip)
  }

  const matrix = new Matrix4()
  const turn = new Quaternion()
  const euler = new Euler()
  const place = new Vector3()
  const scale = new Vector3()
  const isFree = (x: number, y: number) =>
    Math.hypot(x - BOAT.x, y - BOAT.y) > 10 && Math.hypot(x - BLOWHOLE.x, y - BLOWHOLE.y) > 6
  const strewn = (count: number, seed: number, reach: number) =>
    Array.from({ length: count * 3 }, (_, i) => {
      const a = hash(i * 1.7 + seed) * Math.PI * 2
      const r = Math.sqrt(hash(i * 2.9 + seed)) * reach
      return { x: Math.cos(a) * r * WHALE_BACK.x, y: Math.sin(a) * r * WHALE_BACK.y, i }
    })
      .filter(({ x, y }) => isFree(x, y))
      .slice(0, count)

  // Low bushes and grass took root in the sand.
  const leaves = keep(new IcosahedronGeometry(1, 1))
  const bushes = strewn(24, 3, 0.72)
  const bush = new InstancedMesh(leaves, paint('#ffffff'), bushes.length * 3)
  const greens = ['#6c7a40', '#83894a', '#596b3e'].map((c) => new Color(c))
  for (const [n, { x, y }] of bushes.entries()) {
    for (let k = 0; k < 3; k++) {
      const [dx, dy] = [(hash(n + k * 3) - 0.5) * 2.2, (hash(n * 2 + k) - 0.5) * 2.2]
      const size = 0.8 + hash(n * 5 + k) * 0.8
      matrix.compose(
        place.set(x + dx, backAt(x + dx, y + dy) + size * 0.45, y + dy),
        turn.setFromEuler(euler.set(n, k, n * k)),
        scale.set(size, size * 0.75, size),
      )
      bush.setMatrixAt(n * 3 + k, matrix)
      bush.setColorAt(n * 3 + k, greens[(n + k) % greens.length] ?? moss)
    }
  }
  const blades = strewn(170, 21, 0.86)
  const grass = new InstancedMesh(
    keep(new ConeGeometry(0.13, 1.5, 4)),
    paint('#a39a58'),
    blades.length,
  )
  for (const [n, { x, y }] of blades.entries()) {
    matrix.compose(
      place.set(x, backAt(x, y) + 0.6, y),
      turn.setFromEuler(euler.set((hash(n) - 0.5) * 0.6, 0, (hash(n * 3) - 0.5) * 0.6)),
      scale.set(1, 0.7 + hash(n * 7) * 0.7, 1),
    )
    grass.setMatrixAt(n, matrix)
  }
  // Barnacles on the bare hide.
  const shells = Array.from({ length: 130 }, (_, i) => {
    const a = hash(i * 3.3) * Math.PI * 2
    const r = 0.86 + hash(i * 5.1) * 0.14
    return { x: Math.cos(a) * r * WHALE_BACK.x, y: Math.sin(a) * r * WHALE_BACK.y }
  })
  const barnacles = new InstancedMesh(
    keep(new DodecahedronGeometry(0.42, 0)),
    paint('#c3bda4'),
    shells.length,
  )
  for (const [n, { x, y }] of shells.entries()) {
    matrix.compose(
      place.set(x, backAt(x, y) + 0.08, y),
      turn.setFromEuler(euler.set(n, n * 2, 0)),
      scale.setScalar(0.6 + hash(n) * 1.1),
    )
    barnacles.setMatrixAt(n, matrix)
  }
  const instanced = [bush, grass, barnacles]
  for (const mesh of instanced) mesh.frustumCulled = false
  group.add(...instanced)

  let open = 0
  let raised = 0
  let last = 0
  return {
    group,
    update: ({ time, stir, sunk, isListening }) => {
      const dt = clamp01(time - last)
      last = time
      const wanted = sunk > 0 ? 1 : isListening ? 0.95 : smooth(45, 95, stir) * 0.7
      open += (wanted - open) * Math.min(1, dt * 5)
      // Asleep it breathes; roused, it heaves.
      const breath = Math.sin(time * 0.9) * 0.28
      const heave = Math.sin(time * 4.3) * 0.16 * smooth(55, 100, stir)
      group.position.y = breath + heave - sunk * sunk * (WHALE_BACK.height + 5)
      group.rotation.z = -sunk * 0.045 + heave * 0.012
      for (const [i, lid] of lids.entries()) lid.rotation.x = (i === 0 ? -1 : 1) * open * 1.15
      pupil.position.x = Math.sin(time * 1.7) * 0.4 * open
      raised += ((sunk > 0 ? 1 : 0) - raised) * Math.min(1, dt * 0.6)
      tail.position.y = -14 + smooth(50, 100, stir) * 4 + raised * 17
      tail.rotation.z = Math.sin(time * 0.8) * 0.08 - raised * 0.35
    },
    dispose: () => {
      for (const thing of owned) thing.dispose()
      for (const mesh of instanced) mesh.dispose()
    },
  }
}
