import {
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  Quaternion,
  Euler,
  TubeGeometry,
  CatmullRomCurve3,
  Vector3,
  BoxGeometry,
  type Material,
} from 'three'
import { SEA_FLOOR } from '../../../data/galleon.ts'
import { hash, noise, smooth } from './stageKit.ts'

/** The bottom of the sea about the galleon: sand, weed, rocks, and the hulk herself. */

export type Seabed = {
  group: Group
  update: (time: number, lean: number) => void
  /** Whether the captain's casket is still in the cabin, and its windows gleam. */
  setGleam: (isThere: boolean) => void
  dispose: () => void
}

/** How high the sand lies. */
export const sandAt = (x: number, y: number): number => {
  const out = Math.hypot(x / SEA_FLOOR.x, y / SEA_FLOOR.y)
  return (
    (noise(x * 0.11 + 40, y * 0.11 + 40) - 0.5) * 2 +
    (noise(x * 0.4 + 9, y * 0.4 + 9) - 0.5) * 0.35 +
    smooth(1, 1.7, out) * 7
  )
}

const HULK = { stern: -27, bow: 27 } as const
const CASTLE_ENDS = -13

/** Half her width at `x`. */
const halfWidth = (x: number): number => {
  if (x > 8) return 7 * Math.sqrt(Math.max(0, 1 - ((x - 8) / 19.5) ** 2))
  return 7 - smooth(0, -27, x) * 2
}

/** Where her side still stands at `x`: high at the stern castle, broken down amidships. */
const railAt = (x: number): number => {
  const castle = 1 - smooth(-15, -12, x)
  const fore = smooth(14, 18, x)
  return 4.6 + castle * 2.6 + fore * 1.8
}

const DECK = 3.9

/** What a diver swims over at this spot: the sand, or the hulk. */
export const bottomAt = (x: number, y: number): number => {
  const sand = sandAt(x, y)
  if (x < HULK.stern - 1 || x > HULK.bow + 1) return sand
  const inside = 1 - smooth(halfWidth(x) - 0.4, halfWidth(x) + 2.4, Math.abs(y))
  return sand + (Math.max(DECK, railAt(x) - 0.9) - sand) * inside
}

/** Where a load lies: on the sand, on the deck, or on the cabin floor. */
export const restAt = (x: number, y: number): number =>
  x > HULK.stern && x < HULK.bow && Math.abs(y) < halfWidth(x) - 0.4 ? DECK + 0.1 : sandAt(x, y)

/** Light playing over everything on the bottom, as the waves above bend it. */
const withCaustics = (
  material: MeshLambertMaterial,
  clock: { value: number },
): MeshLambertMaterial => {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uClock = clock
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPlace;')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvPlace = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        varying vec3 vPlace;
        uniform float uClock;
        float web(vec2 p, float t) {
          vec2 q = p + vec2(sin(p.y * 0.9 + t), cos(p.x * 0.8 - t * 0.8)) * 0.7;
          float a = abs(sin(q.x * 0.9 + sin(q.y * 1.1 + t * 0.6)));
          float b = abs(sin(q.y * 0.95 + sin(q.x * 1.2 - t * 0.7)));
          return pow(1.0 - min(a, b), 7.0);
        }`,
      )
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `
        float bright = web(vPlace.xz * 1.05 + vPlace.y * 0.3, uClock * 0.9);
        outgoingLight *= 0.94 + bright * 0.34;
        #include <opaque_fragment>`,
      )
  }
  return material
}

export const createSeabed = (): Seabed => {
  const group = new Group()
  const owned: (BufferGeometry | Material)[] = []
  const clock = { value: 0 }
  const paint = (color: string, options: { painted?: boolean } = {}) => {
    const material = withCaustics(
      new MeshLambertMaterial({
        color,
        side: DoubleSide,
        ...(options.painted && { vertexColors: true }),
      }),
      clock,
    )
    owned.push(material)
    return material
  }
  const keep = <T extends BufferGeometry>(geometry: T): T => {
    owned.push(geometry)
    return geometry
  }

  // The sand.
  const sand = keep(new PlaneGeometry(210, 170, 150, 120))
  sand.rotateX(-Math.PI / 2)
  const spots = sand.getAttribute('position')
  const tints = new Float32Array(spots.count * 3)
  const pale = new Color('#cdbf98')
  const dark = new Color('#7f8060')
  const tint = new Color()
  for (let i = 0; i < spots.count; i++) {
    const [x, y] = [spots.getX(i), spots.getZ(i)]
    spots.setY(i, sandAt(x, y))
    const nearHull = 1 - smooth(6, 13, Math.abs(y)) * 1
    const shade =
      noise(x * 0.16 + 5, y * 0.16 + 5) * 0.75 + (Math.abs(x) < 28 ? nearHull * 0.25 : 0)
    tint.copy(pale).lerp(dark, shade)
    tint.toArray(tints, i * 3)
  }
  sand.setAttribute('color', new BufferAttribute(tints, 3))
  sand.computeVertexNormals()
  group.add(new Mesh(sand, paint('#ffffff', { painted: true })))

  // The hulk: strakes along the ribs, some of them long gone.
  const hulk = new Group()
  hulk.rotation.x = 0.07
  group.add(hulk)
  const section = (x: number, t: number, side: number): Vector3 => {
    const w = halfWidth(x)
    return new Vector3(x, railAt(x) * t ** 1.5 - 0.6, side * w * (1 - Math.max(0, 1 - t) ** 2.4))
  }
  const points: number[] = []
  const colours: number[] = []
  const oak = ['#6d5434', '#5a452b', '#7b6340', '#4d4a30', '#62603c'].map((c) => new Color(c))
  const quad = (a: Vector3, b: Vector3, c: Vector3, d: Vector3, colour: Color, shade = 1) => {
    for (const p of [a, b, c, a, c, d]) {
      points.push(p.x, p.y, p.z)
      colours.push(colour.r * shade, colour.g * shade, colour.b * shade)
    }
  }
  const STRAKES = 8
  const STATIONS = 27
  const isGone = (x: number, strake: number, side: number): boolean => {
    // The hole that sank her, on the side of the bell; rot has taken planks elsewhere.
    if (side > 0 && Math.hypot((x - 4) / 6.5, (strake - 4.6) / 3) < 1) return true
    if (strake >= STRAKES - 1 && x > -12 && x < 15) return hash(x * 3.1 + strake + side) < 0.6
    return hash(x * 7.3 + strake * 13.7 + side * 3) < 0.07
  }
  for (const side of [-1, 1]) {
    for (let s = 0; s < STRAKES; s++) {
      for (let i = 0; i < STATIONS; i++) {
        const x0 = HULK.stern + (i / STATIONS) * (HULK.bow - HULK.stern)
        const x1 = HULK.stern + ((i + 1) / STATIONS) * (HULK.bow - HULK.stern)
        if (isGone((x0 + x1) / 2, s, side)) continue
        const [t0, t1] = [s / STRAKES + 0.012, (s + 1) / STRAKES]
        const colour = oak[Math.floor(hash(s * 5 + Math.floor(i / 4) + side) * oak.length)] ?? pale
        quad(
          section(x0, t0, side),
          section(x1, t0, side),
          section(x1, t1, side),
          section(x0, t1, side),
          colour,
          0.8 + hash(i + s * 9) * 0.35,
        )
      }
    }
  }
  // Deck planks, sprung and missing here and there.
  for (let row = 0; row < 11; row++) {
    for (let i = 0; i < STATIONS; i++) {
      const x0 = HULK.stern + 0.5 + (i / STATIONS) * (HULK.bow - HULK.stern - 1)
      const x1 = x0 + (HULK.bow - HULK.stern - 1) / STATIONS
      const w = Math.min(halfWidth(x0), halfWidth(x1)) - 0.25
      if (w < 0.6) continue
      const [z0, z1] = [-w + (row / 11) * 2 * w + 0.04, -w + ((row + 1) / 11) * 2 * w]
      const middle = (x0 + x1) / 2
      if (z0 > 0.5 && Math.hypot((middle - 4) / 5.5, (z0 - 5) / 4.2) < 1) continue
      if (hash(row * 4.3 + i * 1.9) < 0.12) continue
      const sag = (hash(row + i * 3) - 0.5) * 0.25
      quad(
        new Vector3(x0, DECK + sag, z0),
        new Vector3(x1, DECK - sag, z0),
        new Vector3(x1, DECK - sag, z1),
        new Vector3(x0, DECK + sag, z1),
        oak[Math.floor(hash(row * 3 + Math.floor((i + row * 2) / 6)) * oak.length)] ?? pale,
        0.92 + hash(row * 2 + i) * 0.14,
      )
    }
  }
  // Her transom.
  for (let s = 0; s < STRAKES; s++) {
    const [t0, t1] = [s / STRAKES, (s + 1) / STRAKES]
    quad(
      section(HULK.stern, t0, -1),
      section(HULK.stern, t0, 1),
      section(HULK.stern, t1, 1),
      section(HULK.stern, t1, -1),
      oak[s % oak.length] ?? pale,
      0.8,
    )
  }
  const planking = keep(new BufferGeometry())
  planking.setAttribute('position', new BufferAttribute(new Float32Array(points), 3))
  planking.setAttribute('color', new BufferAttribute(new Float32Array(colours), 3))
  planking.computeVertexNormals()
  hulk.add(new Mesh(planking, paint('#ffffff', { painted: true })))

  const timber = paint('#4c3a24')
  const beam = (path: readonly Vector3[], radius: number, material = timber, parent = hulk) => {
    const tube = keep(new TubeGeometry(new CatmullRomCurve3([...path]), 12, radius, 6))
    parent.add(new Mesh(tube, material))
  }
  for (let x = -24; x <= 24; x += 3.2) {
    for (const side of [-1, 1]) {
      const reach = x > -12 && x < 15 ? 1.02 + hash(x + side) * 0.32 : 1.02
      beam(
        Array.from({ length: 6 }, (_, i) => section(x, 0.1 + (i / 5) * (reach - 0.1), side)),
        0.2,
      )
    }
  }
  // Rails, gilt once, along the castle.
  const gilt = paint('#a88a45')
  for (const side of [-1, 1]) {
    for (const t of [0.86, 1.01])
      beam(
        [HULK.stern, -23, -19, CASTLE_ENDS - 1].map((x) => section(x, t, side)),
        0.14,
        gilt,
      )
    beam(
      [16, 19, 22, 25].map((x) => section(x, 1.01, side)),
      0.14,
      gilt,
    )
  }
  // The stem and beak.
  beam(
    [
      new Vector3(26.8, 0, 0),
      new Vector3(28, 3.4, 0),
      new Vector3(32, 6.4, 0),
      new Vector3(37, 8, 0),
    ],
    0.42,
  )
  // Masts: a stump, the mainmast fallen towards the bell, a leaning foremast with its rags.
  beam([new Vector3(-6, 1, 0), new Vector3(-6.4, 6.4, -0.3)], 0.55)
  const spar = paint('#5c4629')
  beam(
    [new Vector3(-5, 5.6, 1.5), new Vector3(-10, 3.2, 13), new Vector3(-15, 1.2, 25)],
    0.42,
    spar,
    group,
  )
  beam(
    [new Vector3(-17.5, 2.4, 17.4), new Vector3(-10.5, 2.8, 19), new Vector3(-4.4, 1.2, 21)],
    0.24,
    spar,
    group,
  )
  beam([new Vector3(15, 2, 0), new Vector3(17, 13, -2.4), new Vector3(18.6, 21, -4.4)], 0.4)
  beam([new Vector3(12, 13.6, -6.6), new Vector3(17.2, 14, -2.6), new Vector3(22, 13, 1.6)], 0.2)
  const cloth = paint('#b7ad88')
  const rags: Mesh[] = []
  for (const [x, z, wide] of [
    [13.4, -5.4, 2.4],
    [16.2, -3.2, 1.7],
    [20, 0.2, 2.6],
  ] as const) {
    const rag = new Mesh(keep(new PlaneGeometry(wide, 5.4, 3, 6)), cloth)
    rag.position.set(x, 11, z)
    rag.rotation.y = -0.7
    hulk.add(rag)
    rags.push(rag)
  }

  // The windows of the captain's cabin gleam while there is something in it to fetch.
  const glass = new MeshLambertMaterial({ color: '#d9ab58', emissive: '#c98a34' })
  owned.push(glass)
  for (const side of [-1, 1]) {
    for (const x of [-24.6, -21.4, -18.2]) {
      const at = section(x, 0.77, side)
      const pane = new Mesh(keep(new BoxGeometry(1.5, 1.25, 0.16)), glass)
      pane.position.set(at.x, at.y, at.z + side * 0.06)
      const frame = new Mesh(keep(new BoxGeometry(1.9, 1.6, 0.1)), gilt)
      frame.position.copy(at)
      hulk.add(pane, frame)
    }
  }

  // Rocks round the rim and a few about.
  const ROCKS = 60
  const rocks = new InstancedMesh(keep(new DodecahedronGeometry(1, 0)), paint('#6c7362'), ROCKS)
  const matrix = new Matrix4()
  const turn = new Quaternion()
  const scale = new Vector3()
  for (let i = 0; i < ROCKS; i++) {
    const a = (i / ROCKS) * Math.PI * 2 + hash(i) * 0.2
    const r = 1.08 + hash(i * 3) * 0.55
    const [x, y] = [Math.cos(a) * SEA_FLOOR.x * r, Math.sin(a) * SEA_FLOOR.y * r]
    const size = 1.2 + hash(i * 7) * 3.4
    turn.setFromEuler(new Euler(hash(i) * 3, hash(i * 2) * 3, 0))
    matrix.compose(
      new Vector3(x, sandAt(x, y) + size * 0.1, y),
      turn,
      scale.set(size * 1.3, size * (0.6 + hash(i * 5) * 0.7), size),
    )
    rocks.setMatrixAt(i, matrix)
  }
  rocks.frustumCulled = false
  group.add(rocks)

  // Weed: tall blades in tufts, swaying together.
  const BLADES = 260
  const blade = keep(new ConeGeometry(0.17, 1, 4, 1))
  blade.translate(0, 0.5, 0)
  const weed = new InstancedMesh(blade, paint('#ffffff'), BLADES)
  weed.frustumCulled = false
  group.add(weed)
  const greens = ['#8fa155', '#a8a552', '#6f9465', '#b08a4e'].map((c) => new Color(c))
  const blades = Array.from({ length: BLADES }, (_, i) => {
    const tuft = Math.floor(i / 7)
    const a = hash(tuft * 1.3) * Math.PI * 2
    const r = 0.45 + hash(tuft * 2.7) * 0.75
    const x = Math.cos(a) * SEA_FLOOR.x * r + (hash(i) - 0.5) * 3
    const y = Math.sin(a) * SEA_FLOOR.y * r + (hash(i * 3) - 0.5) * 3
    weed.setColorAt(i, greens[tuft % greens.length] ?? pale)
    const isUnderHull = Math.abs(y) < 9 && Math.abs(x) < 29
    return { x, y, tall: isUnderHull ? 0 : 2 + hash(i * 5) * 4.5, sway: hash(tuft) * 6 }
  })
  const euler = new Euler()
  const place = new Vector3()

  // Barrels and shot left on the sand.
  const cask = keep(new CylinderGeometry(0.75, 0.75, 1.9, 10))
  for (const [x, y, roll] of [
    [10, 11, 0.4],
    [-13, 9.5, 1.3],
    [22, 12.5, 2.2],
  ] as const) {
    const barrel = new Mesh(cask, paint('#6a4a28'))
    barrel.position.set(x, sandAt(x, y) + 0.5, y)
    barrel.rotation.set(Math.PI / 2 - 0.15, 0, roll)
    group.add(barrel)
  }

  return {
    group,
    update: (time, lean) => {
      clock.value = time
      for (const [i, { x, y, tall, sway }] of blades.entries()) {
        const bend = Math.sin(time * 1.1 + sway + x * 0.1) * 0.16
        euler.set(bend * 0.5, 0, bend - lean * 0.75)
        matrix.compose(
          place.set(x, sandAt(x, y) - 0.1, y),
          turn.setFromEuler(euler),
          scale.set(1, tall, 1),
        )
        weed.setMatrixAt(i, matrix)
      }
      weed.instanceMatrix.needsUpdate = true
      for (const [i, rag] of rags.entries())
        rag.rotation.set(
          0.12 * Math.sin(time + i),
          -0.7,
          Math.sin(time * 0.8 + i * 2) * 0.12 + lean * 0.5,
        )
    },
    setGleam: (isThere) => {
      glass.color.set(isThere ? '#d9ab58' : '#22302f')
      glass.emissive.set(isThere ? '#c98a34' : '#000000')
    },
    dispose: () => {
      for (const thing of owned) thing.dispose()
      rocks.dispose()
      weed.dispose()
    },
  }
}
