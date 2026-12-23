import {
  BackSide,
  ExtrudeGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Path,
  Quaternion,
  RepeatWrapping,
  Shape,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
} from 'three'
import { playKnock } from '../../audio/tableSounds.ts'
import { SOWING_BOARDS, type SowingId } from '../../data/raceAndSowing.ts'
import { sowFrom, STORE, type Sowing } from '../../engine/games/sowing.ts'
import type { Side } from '../../engine/games/side.ts'
import { createRing } from './props3d.ts'
import { HAND_REST } from './rivalFigure.ts'
import { createRoom, smooth, type RoomOptions, type Stage } from './room3d.ts'
import { FALL_MS, HARVEST_MS, REACH_MS, seedMs } from './showTimes.ts'
import { createTally, woodTexture } from './textures.ts'

export type SowingView = {
  game: Sowing
  movable: readonly number[]
  selected?: number | undefined
  /** Where the last seed of the chosen pit falls. */
  end?: number | undefined
  /** Pits whose seeds would be won. */
  won: readonly number[]
}

export type SowingTable = Stage & {
  show: (view: SowingView) => void
  /** The pit under this place of the canvas. */
  pointAt: (x: number, y: number) => number | undefined
}

type Spot = { x: number; z: number }

/** A hollow in the board: round for pits, long for stores. */
type Hollow = Spot & { rx: number; rz: number }

type BoardPlan = {
  half: { x: number; z: number }
  pits: readonly Hollow[]
  stores: Record<Side, Hollow>
  wood: string
  seed: { color: string; size: readonly [number, number, number]; roughness: number }
}

const TOP = 0.42
const DEPTH = 0.26

/** Two rows with a store at each end; `isMirrored`: sown clockwise, the player's store on his left. */
const twoRows = (
  count: number,
  step: number,
  isMirrored: boolean,
): Pick<BoardPlan, 'half' | 'pits' | 'stores'> => {
  const radius = step * 0.43
  const turn = isMirrored ? -1 : 1
  const row = (sign: number) =>
    Array.from({ length: count }, (_, index) => ({
      x: sign * turn * (index - (count - 1) / 2) * step,
      z: sign * step * 0.8,
      rx: radius,
      rz: radius * 1.5,
    }))
  const end = ((count + 1) / 2) * step + 0.03
  return {
    half: { x: end + step / 2 + 0.08, z: step * 1.6 },
    pits: [...row(1), ...row(-1)],
    stores: {
      us: { x: turn * end, z: 0, rx: radius, rz: step * 1.3 },
      them: { x: -turn * end, z: 0, rx: radius, rz: step * 1.3 },
    },
  }
}

/** Four rows of eight, and a trough for the seeds taken before each player. */
const fourRows = (step: number): Pick<BoardPlan, 'half' | 'pits' | 'stores'> => {
  const radius = step * 0.42
  const own = (sign: number) =>
    Array.from({ length: 16 }, (_, index) => {
      const isOuter = index < 8
      const column = isOuter ? index : 15 - index
      return {
        x: sign * (column - 3.5) * step,
        z: sign * step * (isOuter ? 1.62 : 0.56),
        rx: radius,
        rz: radius,
      }
    })
  const trough = { x: 0, rx: step * 2.4, rz: step * 0.4 }
  return {
    half: { x: step * 4.15, z: step * 3.12 },
    pits: [...own(1), ...own(-1)],
    stores: { us: { ...trough, z: step * 2.58 }, them: { ...trough, z: -step * 2.58 } },
  }
}

const PLANS: Record<SowingId, BoardPlan> = {
  mangala: {
    ...twoRows(SOWING_BOARDS.mangala.pits, 0.8, false),
    wood: '#8a5a34',
    seed: { color: '#d8cfba', size: [0.1, 0.075, 0.09], roughness: 0.5 },
  },
  oware: {
    ...twoRows(SOWING_BOARDS.oware.pits, 0.8, false),
    wood: '#6b4022',
    seed: { color: '#a9a58c', size: [0.095, 0.09, 0.095], roughness: 0.35 },
  },
  sungka: {
    ...twoRows(SOWING_BOARDS.sungka.pits, 0.72, true),
    wood: '#7a4526',
    seed: { color: '#ecdcb4', size: [0.1, 0.06, 0.07], roughness: 0.3 },
  },
  mpale: {
    ...fourRows(0.76),
    wood: '#94683c',
    seed: { color: '#c9bfa0', size: [0.095, 0.09, 0.095], roughness: 0.4 },
  },
}

/** Where a seed is: in a pit or in somebody's store. */
type Place = number | Side

type Hop = { seed: number; from: Vector3; to: Vector3; start: number; length: number }
type Count = { at: number; place: Place; count: number; isHeard: boolean }

/** Seeds lie in rounds: one in the middle, six about it, then the next layer. */
const LAYER = 7

const slotIn = ({ x, z, rx, rz }: Hollow, order: number): Vector3 => {
  const isLong = rz > rx * 1.8 || rx > rz * 1.8
  if (isLong) {
    // A store fills in rows, layer upon layer.
    const across = 3
    const along = 9
    const layer = Math.floor(order / (across * along))
    const row = Math.floor((order % (across * along)) / across)
    const place = (order % across) - 1
    const isDeep = rz > rx
    const far = ((row - (along - 1) / 2) / along) * 1.5
    const near = place * 0.5
    return new Vector3(
      x + (isDeep ? near : far) * rx,
      TOP - DEPTH * 0.55 + layer * 0.12 + Math.abs(place) * 0.05,
      z + (isDeep ? far : near) * rz,
    )
  }
  const layer = Math.floor(order / LAYER)
  const place = order % LAYER
  const angle = place * (Math.PI / 3) + layer * 0.5
  const reach = place === 0 ? 0 : 0.56 - Math.min(layer, 3) * 0.05
  return new Vector3(
    x + Math.cos(angle) * reach * rx,
    TOP - DEPTH * 0.72 + layer * 0.12 + (place === 0 ? 0 : 0.06),
    z + Math.sin(angle) * reach * rz,
  )
}

/** A carved board with real hollows, and every seed a thing of its own. */
export const createSowingTable = (
  canvas: HTMLCanvasElement,
  options: RoomOptions,
  id: SowingId,
): SowingTable => {
  const { isCalm } = options
  const { half, pits, stores, wood, seed } = PLANS[id]
  const room = createRoom(canvas, {
    ...options,
    half,
    isBusy: () => hops.length > 0 || counts.length > 0 || isHandOut,
    onFrame: (now) => {
      moveSeeds(now)
      return moveHand(now)
    },
  })
  const { scene, put, hand } = room
  const hollowOf = (place: Place): Hollow =>
    (typeof place === 'number' ? pits[place] : stores[place]) ?? stores.us

  // --- The board: a slab with holes, a bowl under each.
  const outline = new Shape()
  const corner = 0.28
  outline.moveTo(-half.x + corner, -half.z)
  outline.lineTo(half.x - corner, -half.z)
  outline.quadraticCurveTo(half.x, -half.z, half.x, -half.z + corner)
  outline.lineTo(half.x, half.z - corner)
  outline.quadraticCurveTo(half.x, half.z, half.x - corner, half.z)
  outline.lineTo(-half.x + corner, half.z)
  outline.quadraticCurveTo(-half.x, half.z, -half.x, half.z - corner)
  outline.lineTo(-half.x, -half.z + corner)
  outline.quadraticCurveTo(-half.x, -half.z, -half.x + corner, -half.z)
  const hollows = [...pits, stores.us, stores.them]
  for (const { x, z, rx, rz } of hollows) {
    const hole = new Path()
    hole.absellipse(x, -z, rx, rz, 0, Math.PI * 2, true)
    outline.holes.push(hole)
  }
  const picture = woodTexture(wood)
  picture.wrapS = RepeatWrapping
  picture.wrapT = RepeatWrapping
  picture.repeat.set(1 / (2 * half.x), 1 / (2 * half.z))
  const slab = new Mesh(
    new ExtrudeGeometry(outline, { depth: TOP, bevelEnabled: false, curveSegments: 28 }),
    new MeshStandardMaterial({ map: picture, roughness: 0.55 }),
  )
  slab.rotation.x = -Math.PI / 2
  put(slab, 0, 0, 0)
  const bowl = new SphereGeometry(1, 28, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)
  const hollowed = new MeshStandardMaterial({ color: '#4a2a14', roughness: 0.8, side: BackSide })
  for (const { x, z, rx, rz } of hollows) {
    const mesh = put(new Mesh(bowl, hollowed), x, TOP - 0.02, z)
    mesh.scale.set(rx, DEPTH, rz)
    mesh.castShadow = false
  }

  // --- The seeds.
  const total = SOWING_BOARDS[id].seeds * pits.length
  const seeds = new InstancedMesh(
    new SphereGeometry(1, 12, 9),
    new MeshStandardMaterial({ color: seed.color, roughness: seed.roughness }),
    total,
  )
  seeds.castShadow = true
  seeds.receiveShadow = true
  seeds.frustumCulled = false
  scene.add(seeds)
  const spots = Array.from({ length: total }, () => new Vector3())
  const size = new Vector3(...seed.size)
  const turns = spots.map((_, index) =>
    new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), index * 2.4),
  )
  const matrix = new Matrix4()
  const placeSeed = (index: number) => {
    const spot = spots[index]
    const turn = turns[index]
    if (!spot || !turn) return
    seeds.setMatrixAt(index, matrix.compose(spot, turn, size))
    seeds.instanceMatrix.needsUpdate = true
  }

  // --- Numbers, and rings that help to choose.
  const places: readonly Place[] = [...pits.keys(), 'us', 'them']
  const tallies = new Map(
    places.map((place) => {
      const tally = createTally()
      const sprite = new Sprite(new SpriteMaterial({ map: tally.texture, depthTest: false }))
      const { x, z, rx, rz } = hollowOf(place)
      const isStore = typeof place !== 'number'
      sprite.position.set(x + (isStore ? 0 : rx * 0.72), TOP + 0.16, z + rz * (isStore ? 0 : 0.72))
      sprite.scale.setScalar(isStore ? 0.46 : 0.34)
      sprite.renderOrder = 2
      scene.add(sprite)
      return [place, { tally, sprite }]
    }),
  )
  const write = (place: Place, count: number) => {
    const shownAt = tallies.get(place)
    if (!shownAt) return
    shownAt.sprite.visible = count > 0
    if (count > 0) shownAt.tally.write(String(count))
  }
  const ringAt = (color?: string) =>
    pits.map(({ x, z, rx, rz }) => {
      const ring = createRing(room, rx, color)
      ring.position.set(x, TOP + 0.012, z)
      ring.scale.y = rz / rx
      return ring
    })
  const movableRings = ringAt('#b7c46a')
  const goldRings = ringAt()
  const wonRings = pits.map(({ x, z, rx, rz }) => {
    const ring = createRing(room, rx * 0.8)
    ring.position.set(x, TOP + 0.014, z)
    ring.scale.y = rz / rx
    return ring
  })
  const endMark = createRing(room, 0.05)

  // --- What moves.
  let shown: Sowing | undefined
  let inside = new Map<Place, number[]>()
  let hops: Hop[] = []
  let counts: Count[] = []
  let isHandOut = false

  const seedsAt = (place: Place): number[] => {
    const here = inside.get(place) ?? []
    inside.set(place, here)
    return here
  }

  const lay = (game: Sowing) => {
    hops = []
    counts = []
    inside = new Map()
    let next = 0
    for (const place of places) {
      const count = typeof place === 'number' ? (game.pits[place] ?? 0) : game.stores[place]
      const here = seedsAt(place)
      for (let i = 0; i < count && next < total; i++, next++) {
        here.push(next)
        spots[next]?.copy(slotIn(hollowOf(place), i))
      }
      write(place, count)
    }
    spots.forEach((_, index) => placeSeed(index))
  }

  /** Sends one seed on its way; where it starts from is where it will be by then. */
  const send = (index: number, from: Vector3, to: Place, start: number, length: number) => {
    const here = seedsAt(to)
    const end = slotIn(hollowOf(to), here.length)
    here.push(index)
    hops.push({ seed: index, from, to: end, start, length })
    counts.push({ at: start + length, place: to, count: here.length, isHeard: true })
    return end
  }

  const sow = (before: Sowing, after: Sowing, last: NonNullable<Sowing['last']>, now: number) => {
    const { side, from } = last
    const { laps, won } = sowFrom(id, before, side, from)
    const pace = seedMs(last.seeds)
    let clock = now + (side === 'them' ? REACH_MS : 0)
    const restAt = new Map<number, Vector3>()
    const spotOf = (index: number) => restAt.get(index) ?? spots[index]?.clone() ?? new Vector3()
    const empty = (place: Place, at: number): number[] => {
      const lifted = seedsAt(place)
      inside.set(place, [])
      counts.push({ at, place, count: 0, isHeard: false })
      return lifted
    }
    for (const lap of laps) {
      const lifted = empty(lap.from, clock)
      for (const [order, fall] of lap.falls.entries()) {
        const index = lifted[order]
        if (index === undefined) break
        const to = fall === STORE ? side : fall
        restAt.set(index, send(index, spotOf(index), to, clock + order * pace, FALL_MS))
      }
      clock += lap.falls.length * pace
    }
    clock += FALL_MS
    const harvest = (place: number, to: Side) => {
      for (const index of empty(place, clock))
        restAt.set(index, send(index, spotOf(index), to, clock, HARVEST_MS))
    }
    for (const pit of won) harvest(pit, side)
    // When the match is counted, everybody takes in his own pits.
    if (after.isOver && id !== 'mpale')
      for (const pit of pits.keys())
        if ((after.pits[pit] ?? 0) === 0 && seedsAt(pit).length > 0)
          harvest(pit, pit < pits.length / 2 ? 'us' : 'them')
    counts.sort((a, b) => a.at - b.at)
    isHandOut = side === 'them'
  }

  const moveSeeds = (now: number) => {
    if (hops.length === 0 && counts.length === 0) return
    room.wake()
    const going: Hop[] = []
    for (const hop of hops) {
      const { seed: index, from, to, start, length } = hop
      const t = (now - start) / length
      if (t < 1) going.push(hop)
      // A seed sown twice in a move waits for its earlier flight to end.
      if (t < 0) continue
      const way = Math.min(1, t)
      spots[index]?.lerpVectors(from, to, smooth(way))
      const spot = spots[index]
      if (spot) spot.y += Math.sin(Math.PI * way) * 0.55
      placeSeed(index)
    }
    hops = going
    const due = counts.filter(({ at }) => at <= now)
    if (due.length === 0) return
    counts = counts.filter(({ at }) => at > now)
    for (const { place, count } of due) write(place, count)
    if (due.some(({ isHeard }) => isHeard)) playKnock(0.22)
  }

  /** The rival's hand goes along with the seeds he sows; returns what he watches. */
  const moveHand = (now: number): Vector3 | undefined => {
    const flying = hops.find(({ start }) => start <= now) ?? hops[0]
    const watched = flying && spots[flying.seed]
    if (!isHandOut) return watched
    room.wake()
    const goal = watched ? new Vector3(watched.x, TOP + 0.75, watched.z - 0.42) : HAND_REST
    hand.lerp(goal, 0.22)
    if (!watched && hand.distanceTo(HAND_REST) < 0.02) {
      hand.copy(HAND_REST)
      isHandOut = false
    }
    return watched
  }

  return {
    show: ({ game, movable, selected, end, won }) => {
      const before = shown
      shown = game
      if (before !== game) {
        const { last } = game
        const isNext = before !== undefined && last !== undefined && hops.length === 0 && !isCalm
        if (isNext) sow(before, game, last, performance.now())
        else lay(game)
      }
      for (const pit of pits.keys()) {
        const movableRing = movableRings[pit]
        const goldRing = goldRings[pit]
        const wonRing = wonRings[pit]
        if (movableRing) movableRing.visible = movable.includes(pit) && pit !== selected
        if (goldRing) goldRing.visible = pit === selected || won.includes(pit)
        if (wonRing) wonRing.visible = won.includes(pit)
      }
      const goal = end === undefined ? undefined : hollowOf(end === STORE ? 'us' : end)
      endMark.visible = goal !== undefined
      if (goal) {
        endMark.position.set(goal.x, TOP + 0.3, goal.z)
        endMark.scale.setScalar(2.4)
      }
      room.wake()
    },
    pointAt: (x, y) => {
      const place = room.placeAt(x, y, TOP)
      if (!place) return undefined
      let near: number | undefined
      let nearest = 0.62
      for (const [pit, spot] of pits.entries()) {
        const far = Math.hypot(spot.x - place.x, spot.z - place.z)
        if (far < nearest) {
          near = pit
          nearest = far
        }
      }
      return near
    },
    setInsets: room.setInsets,
    dispose: room.dispose,
  }
}
