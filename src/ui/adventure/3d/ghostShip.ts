import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  TorusGeometry,
  type Material,
} from 'three'
import { DECK, LAMPS, OBSTACLES, PLANK } from '../../../data/dutchman.ts'
import { deckHeight, halfDeck } from '../../../engine/ghostDeck.ts'
import { clamp01, hash } from './stageKit.ts'

/** The Dutchman herself: rotten planks, broken rails, rags on the yards, three lamps that never went out. */

export type GhostShip = {
  group: Group
  /** `near`: where the captain stands along her, so that sails in the way of the eye are drawn aside; `faded`: 0 to 1. */
  update: (moment: { time: number; captainAt: number; eyeAt: number; faded: number }) => void
  dispose: () => void
}

/** How far the hull goes down to the water. */
export const FREEBOARD = 7

const planks = (): CanvasTexture => {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const WIDE = 32
    for (let i = 0; i < 8; i++) {
      const joint = hash(i * 7) * 512
      for (const [part, from, to] of [
        [0, 0, joint],
        [1, joint, 512],
      ] as const) {
        const shade = 88 + hash(i * 3 + part * 11) * 34
        ctx.fillStyle = `rgb(${shade * 0.98}, ${shade}, ${shade * 0.93})`
        ctx.fillRect(i * WIDE, from, WIDE, to - from)
      }
      for (let k = 0; k < 26; k++) {
        ctx.fillStyle = `rgba(20, 26, 24, ${0.08 + hash(i * 31 + k) * 0.16})`
        ctx.fillRect(
          i * WIDE + hash(i + k * 5) * WIDE,
          hash(i * 9 + k) * 512,
          1.5,
          40 + hash(k) * 90,
        )
      }
      ctx.fillStyle = 'rgba(12, 16, 16, 0.85)'
      ctx.fillRect(i * WIDE, 0, 2, 512)
      ctx.fillRect(i * WIDE, joint, WIDE, 3)
    }
    // Weed and damp.
    for (let k = 0; k < 60; k++) {
      ctx.fillStyle = `rgba(70, 104, 84, ${0.05 + hash(k * 3) * 0.12})`
      ctx.beginPath()
      ctx.ellipse(
        hash(k) * 256,
        hash(k * 7) * 512,
        6 + hash(k * 5) * 22,
        4 + hash(k * 9) * 12,
        k,
        0,
        7,
      )
      ctx.fill()
    }
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.anisotropy = 4
  return texture
}

/** A sail in rags: ragged at the foot, with holes. */
const rags = (): CanvasTexture => {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#a9b8ae'
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(256, 0)
    for (let x = 256; x >= 0; x -= 12) ctx.lineTo(x, 150 + hash(x) * 100 - ((x / 12) % 2) * 34)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = 'rgba(60, 76, 72, 0.35)'
    for (let x = 0; x < 256; x += 42) ctx.fillRect(x, 0, 2, 256)
    ctx.globalCompositeOperation = 'destination-out'
    for (let k = 0; k < 9; k++) {
      ctx.beginPath()
      ctx.ellipse(
        20 + hash(k * 3) * 216,
        30 + hash(k * 7) * 130,
        5 + hash(k) * 15,
        8 + hash(k * 5) * 26,
        hash(k) * 2,
        0,
        7,
      )
      ctx.fill()
    }
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

const ROWS = 60

/** A strip along the ship between two lines given at each place along her. */
const strip = (
  a: (y: number) => readonly [number, number],
  b: (y: number) => readonly [number, number],
  keep: (row: number) => boolean = () => true,
): BufferGeometry => {
  const at: number[] = []
  const uv: number[] = []
  for (let i = 0; i < ROWS; i++) {
    if (!keep(i)) continue
    const [y0, y1] = [i, i + 1].map((k) => ((k / ROWS) * 2 - 1) * DECK.long) as [number, number]
    const corner = (line: typeof a, y: number) => {
      const [x, up] = line(y)
      at.push(x, up, y)
      uv.push(x / 8, y / 16 + up / 16)
    }
    corner(a, y0)
    corner(b, y0)
    corner(b, y1)
    corner(a, y0)
    corner(b, y1)
    corner(a, y1)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(at), 3))
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
  geometry.computeVertexNormals()
  return geometry
}

const RAIL = 1.9

export const createGhostShip = (): GhostShip => {
  const owned: { dispose: () => void }[] = []
  const own = <T extends { dispose: () => void }>(thing: T): T => {
    owned.push(thing)
    return thing
  }
  const solid: Material[] = []
  const paint = (color: string, more: { map?: CanvasTexture; side?: typeof DoubleSide } = {}) => {
    const material = own(new MeshLambertMaterial({ color, ...more }))
    solid.push(material)
    return material
  }
  const group = new Group()
  const add = (geometry: BufferGeometry, material: Material, x = 0, up = 0, y = 0): Mesh => {
    const mesh = new Mesh(own(geometry), material)
    mesh.position.set(x, up, y)
    group.add(mesh)
    return mesh
  }

  const deck = paint('#a9b3a6', { map: own(planks()), side: DoubleSide })
  const timber = paint('#4b5650', { side: DoubleSide })
  const dark = paint('#2c3533', { side: DoubleSide })
  const pale = paint('#6f7c72')
  const iron = paint('#262b2b')

  add(
    strip(
      (y) => [-halfDeck(y), deckHeight(y)],
      (y) => [halfDeck(y), deckHeight(y)],
    ),
    deck,
  )
  for (const side of [-1, 1] as const) {
    const edge = (y: number) => side * (halfDeck(y) + 0.1)
    // The side down to the water, and the bulwark with gaps where the planks are gone.
    add(
      strip(
        (y) => [edge(y), deckHeight(y)],
        (y) => [edge(y) * (y > 20 ? 0.7 : 1.06), -FREEBOARD],
      ),
      dark,
    )
    add(
      strip(
        (y) => [edge(y), deckHeight(y)],
        (y) => [edge(y), deckHeight(y) + RAIL * 0.8],
        (row) => {
          const y = ((row + 0.5) / ROWS) * 2 * DECK.long - DECK.long
          if (side > 0 && Math.abs(y - PLANK.y) < 2.4) return false
          return hash(row * 3 + side * 17) > 0.17
        },
      ),
      timber,
    )
    const post = own(new BoxGeometry(0.3, RAIL, 0.3))
    for (let y = -DECK.long + 1; y < DECK.long - 2; y += 4) {
      if (side > 0 && Math.abs(y - PLANK.y) < 1.6) continue
      const mesh = new Mesh(post, pale)
      mesh.position.set(edge(y), deckHeight(y) + RAIL / 2, y)
      mesh.rotation.z = (hash(y * 3 + side) - 0.5) * 0.35
      group.add(mesh)
    }
  }
  // The steps up to the quarterdeck are drawn as lines of shadow across the slope.
  for (let i = 0; i < 5; i++) {
    const y = DECK.aft + DECK.steps * (1 - (i + 0.5) / 5)
    add(new BoxGeometry(halfDeck(y) * 1.9, 0.1, 0.18), dark, 0, deckHeight(y) + 0.06, y)
  }
  // The taffrail across her stern, with the great carved frame of the windows gone dark.
  const stern = -DECK.long
  add(new BoxGeometry(halfDeck(stern) * 2, 3.4, 0.5), timber, 0, DECK.rise + 1.7, stern)
  add(new BoxGeometry(halfDeck(stern) * 1.5, 0.4, 0.9), pale, 0, DECK.rise + 3.5, stern)

  const canvas = own(rags())
  type Rig = { y: number; parts: Material[]; group: Group; sails: Mesh[] }
  const rigs: Rig[] = []
  for (const each of OBSTACLES) {
    const up = deckHeight(each.y)
    if (each.kind === 'mast') {
      add(
        new CylinderGeometry(each.reach * 0.62, each.reach * 0.8, 9, 10),
        timber,
        each.x,
        up + 4.5,
        each.y,
      )
      add(
        new CylinderGeometry(each.reach * 0.95, each.reach * 1.05, 0.7, 10),
        dark,
        each.x,
        up + 0.35,
        each.y,
      )
      // Above a man's reach the mast and its rags can be drawn aside from the eye.
      const rig = new Group()
      rig.position.set(each.x, up + 9, each.y)
      group.add(rig)
      const wood = own(new MeshLambertMaterial({ color: '#4b5650', transparent: true }))
      const cloth = own(
        new MeshLambertMaterial({
          map: canvas,
          transparent: true,
          side: DoubleSide,
          emissive: '#26332f',
          depthWrite: false,
        }),
      )
      const upper = new Mesh(
        own(new CylinderGeometry(each.reach * 0.4, each.reach * 0.62, 26, 8)),
        wood,
      )
      upper.position.y = 13
      rig.add(upper)
      const sails: Mesh[] = []
      for (const [i, wide] of [17, 13].entries()) {
        const spar = new Mesh(own(new CylinderGeometry(0.22, 0.22, wide + 1.5, 6)), wood)
        spar.rotation.z = Math.PI / 2 + (hash(each.y + i) - 0.5) * 0.22
        spar.position.y = 11 + i * 10
        rig.add(spar)
        const sail = new Mesh(own(new PlaneGeometry(wide, 9, 6, 3)), cloth)
        sail.position.set(0, 6.4 + i * 10, 0.5)
        rig.add(sail)
        sails.push(sail)
      }
      rigs.push({ y: each.y, parts: [wood, cloth], group: rig, sails })
    } else if (each.kind === 'hatch') {
      add(new BoxGeometry(5, 0.5, 4.4), timber, each.x, 0.25, each.y)
      const bar = own(new BoxGeometry(0.22, 0.12, 4))
      const cross = own(new BoxGeometry(4.6, 0.12, 0.22))
      add(new BoxGeometry(4.5, 0.06, 3.9), iron, each.x, 0.52, each.y)
      for (let i = 0; i < 7; i++) {
        const mesh = new Mesh(bar, pale)
        mesh.position.set(each.x - 2.1 + i * 0.7, 0.6, each.y)
        group.add(mesh)
        if (i > 5) continue
        const other = new Mesh(cross, pale)
        other.position.set(each.x, 0.62, each.y - 1.75 + i * 0.7)
        group.add(other)
      }
    } else if (each.kind === 'boat') {
      // Her longboat, keel up, a plank stove in.
      const hull = add(
        new CylinderGeometry(1.7, 1.7, 5.4, 12, 1, false, 0, Math.PI),
        timber,
        each.x,
        0.1,
        each.y,
      )
      hull.rotation.set(0, Math.PI / 2, Math.PI / 2)
      add(new BoxGeometry(0.24, 0.24, 5.8), pale, each.x, 1.86, each.y)
    } else {
      const wheel = new Group()
      wheel.position.set(each.x, up + 1.9, each.y)
      const rim = new Mesh(own(new TorusGeometry(1.15, 0.12, 6, 20)), pale)
      wheel.add(rim)
      const spoke = own(new BoxGeometry(3, 0.12, 0.12))
      for (let i = 0; i < 4; i++) {
        const mesh = new Mesh(spoke, pale)
        mesh.rotation.z = (i / 4) * Math.PI
        wheel.add(mesh)
      }
      group.add(wheel)
      add(new BoxGeometry(0.7, 1.8, 0.6), timber, each.x, up + 0.9, each.y - 0.5)
    }
  }

  // The lamps on their posts.
  const flame = own(new MeshBasicMaterial({ color: '#ffd58a' }))
  const box = own(new BoxGeometry(0.62, 0.8, 0.62))
  const lid = own(new CylinderGeometry(0.08, 0.55, 0.4, 4))
  const stand = own(new CylinderGeometry(0.12, 0.16, 3.3, 6))
  for (const lamp of LAMPS) {
    const up = deckHeight(lamp.y)
    for (const [geometry, material, height] of [
      [stand, iron, 1.65],
      [box, flame, 3.7],
      [lid, iron, 4.3],
    ] as const) {
      const mesh = new Mesh(geometry, material)
      mesh.position.set(lamp.x, up + height, lamp.y)
      group.add(mesh)
    }
  }

  // The plank across to one's own ship.
  const plank = add(new BoxGeometry(12, 0.2, 1.7), pale, PLANK.x + 6.6, 0.7, PLANK.y)
  plank.rotation.z = 0.05

  return {
    group,
    update: ({ time, captainAt, eyeAt, faded }) => {
      for (const rig of rigs) {
        const isInTheWay = rig.y > captainAt - 7 && rig.y < eyeAt + 6
        const [wood, cloth] = rig.parts
        const step = (material: Material | undefined, wanted: number) => {
          if (material) material.opacity += (wanted * (1 - faded) - material.opacity) * 0.09
        }
        step(wood, isInTheWay ? 0 : 1)
        step(cloth, isInTheWay ? 0 : 0.62)
        rig.group.visible = (wood?.opacity ?? 0) > 0.02
        for (const [i, sail] of rig.sails.entries()) {
          sail.rotation.x = Math.sin(time * 0.8 + i + rig.y) * 0.09 - 0.05
          sail.scale.y = 1 + Math.sin(time * 1.3 + i * 2 + rig.y) * 0.03
        }
      }
      for (const material of solid) {
        const isClear = faded > 0
        if (material.transparent !== isClear) {
          material.transparent = isClear
          material.needsUpdate = true
        }
        material.opacity = 1 - clamp01(faded) * 0.8
      }
    },
    dispose: () => {
      for (const thing of owned) thing.dispose()
    },
  }
}
