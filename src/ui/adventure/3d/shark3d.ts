import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  LatheGeometry,
  Mesh,
  MeshLambertMaterial,
  SphereGeometry,
  DoubleSide,
  Vector2,
} from 'three'

/** A shark some six yards long, swimming towards +x. */
export type SharkFigure = {
  group: Group
  /** `haste` 0 to 1: how hard it beats its tail; `gape` opens the jaw. */
  swim: (time: number, haste: number, gape: number) => void
  dispose: () => void
}

/** Half its girth from the snout to the root of the tail. */
const GIRTH = [
  [0, 3],
  [0.22, 2.85],
  [0.52, 2.2],
  [0.76, 1.2],
  [0.82, 0.3],
  [0.7, -0.9],
  [0.45, -2],
  [0.2, -2.9],
  [0.13, -3.3],
  [0, -3.35],
] as const

export const createShark = (): SharkFigure => {
  const group = new Group()
  const hide = new MeshLambertMaterial({ color: '#ffffff', vertexColors: true })
  const finPaint = new MeshLambertMaterial({ color: '#55666a', side: DoubleSide })
  const dark = new MeshLambertMaterial({ color: '#1a1413' })
  const shapes: BufferGeometry[] = []

  const lathe = new LatheGeometry(GIRTH.map(([r, y]) => new Vector2(r, y)).reverse(), 18)
  lathe.rotateZ(-Math.PI / 2)
  const spots = lathe.getAttribute('position')
  const tints = new Float32Array(spots.count * 3)
  const back = new Color('#5b6c70')
  const belly = new Color('#d5d8cb')
  const tint = new Color()
  for (let i = 0; i < spots.count; i++) {
    spots.setZ(i, spots.getZ(i) * 0.82)
    tint.copy(spots.getY(i) < -0.12 ? belly : back)
    tint.toArray(tints, i * 3)
  }
  lathe.setAttribute('color', new BufferAttribute(tints, 3))
  lathe.computeVertexNormals()
  shapes.push(lathe)
  const body = new Mesh(lathe, hide)
  group.add(body)

  const fin = (parent: Group, corners: readonly (readonly [number, number, number])[]) => {
    const shape = new BufferGeometry()
    const order = corners.slice(1, -1).flatMap((_, i) => [0, i + 1, i + 2])
    shape.setAttribute(
      'position',
      new BufferAttribute(
        new Float32Array(order.flatMap((i) => [...(corners[i] ?? [0, 0, 0])])),
        3,
      ),
    )
    shape.computeVertexNormals()
    shapes.push(shape)
    parent.add(new Mesh(shape, finPaint))
  }
  fin(group, [
    [0.9, 0.7, 0],
    [-0.25, 1.95, 0],
    [-0.45, 0.7, 0],
  ])
  for (const side of [-1, 1])
    fin(group, [
      [1.1, -0.25, side * 0.55],
      [-0.4, -0.75, side * 2.1],
      [0.2, -0.3, side * 0.5],
    ])
  const tail = new Group()
  tail.position.x = -3
  group.add(tail)
  fin(tail, [
    [0.2, 0.1, 0],
    [-1.5, 1.7, 0],
    [-0.75, 0.1, 0],
    [-1.05, -0.95, 0],
  ])
  const eye = new SphereGeometry(0.075, 8, 6)
  shapes.push(eye)
  for (const side of [-1, 1]) {
    const mesh = new Mesh(eye, dark)
    mesh.position.set(2.25, 0.12, side * 0.42)
    group.add(mesh)
  }
  const mouth = new SphereGeometry(0.3, 10, 8)
  shapes.push(mouth)
  const jaw = new Mesh(mouth, dark)
  jaw.position.set(2.15, -0.34, 0)
  group.add(jaw)

  return {
    group,
    swim: (time, haste, gape) => {
      const beat = time * (3 + haste * 9)
      tail.rotation.y = Math.sin(beat) * (0.4 + haste * 0.25)
      body.rotation.y = Math.sin(beat - 1) * 0.05
      jaw.scale.set(1.4, 0.25 + gape * 1.1, 1.2)
    },
    dispose: () => {
      for (const shape of shapes) shape.dispose()
      hide.dispose()
      finPaint.dispose()
      dark.dispose()
    },
  }
}
