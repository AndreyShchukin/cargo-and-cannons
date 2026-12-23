import {
  BoxGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  RingGeometry,
  Vector2,
  Vector3,
  type Material,
} from 'three'
import { colOf, countOf, ownerAt, POINTS, rowOf, type Board } from '../../engine/games/alquerque.ts'
import type { Side } from '../../engine/games/side.ts'
import { playKnock } from '../../audio/tableSounds.ts'
import { HAND_REST } from './rivalFigure.ts'
import { createRoom, smooth, type RoomOptions, type Stage } from './room3d.ts'
import { alquerqueTexture, BOARD_SPAN } from './textures.ts'

/** What the table shows now: the men and the marks that help the player move them. */
export type TableView = {
  board: Board
  /** Our men that may move. */
  movable: readonly number[]
  selected?: number | undefined
  /** The selected man is in the player's hand, not only pointed out as advice. */
  isLifted: boolean
  /** Where the selected man may go. */
  targets: readonly number[]
  /** The point under the keyboard's cursor. */
  cursor?: number | undefined
}

export type AlquerqueTable = Stage & {
  show: (view: TableView) => void
  /** The point of the board under this place of the canvas, in CSS pixels. */
  pointAt: (x: number, y: number) => number | undefined
}

const BOARD_TOP = 0.34
const GOLD = '#f0c35a'
const OLIVE = '#b7c46a'

const spotOf = (point: number, y = BOARD_TOP): Vector3 =>
  new Vector3(colOf(point) - 2, y, rowOf(point) - 2)

/** A man lifted from one place to another along an arc, then set down with a knock. */
type Flight = {
  man: Mesh
  from: Vector3
  to: Vector3
  height: number
  start: number
  length: number
  /** The rival's hand goes with this man. */
  isCarried: boolean
  loudness: number
}

const HAND_REACH_MS = 380
const HAND_RETURN_MS = 420
const FLIGHT_MS = 420

const manShape = () =>
  new LatheGeometry(
    (
      [
        [0, 0],
        [0.33, 0],
        [0.36, 0.05],
        [0.34, 0.1],
        [0.29, 0.14],
        [0.31, 0.19],
        [0.28, 0.27],
        [0.18, 0.33],
        [0, 0.35],
      ] as const
    ).map(([x, y]) => new Vector2(x, y)),
    32,
  )

/** Where taken men are lined up: his beside our right hand, ours beside his. */
const pileSpot = (side: Side, index: number): Vector3 => {
  const col = index % 2
  const row = Math.floor(index / 2)
  return side === 'them'
    ? new Vector3(3.35 + col * 0.76, 0, 2.3 - row * 0.76)
    : new Vector3(-3.35 - col * 0.76, 0, -2.3 + row * 0.76)
}

/** The alquerque board with its men. */
export const createAlquerqueTable = (
  canvas: HTMLCanvasElement,
  options: RoomOptions,
): AlquerqueTable => {
  const room = createRoom(canvas, {
    ...options,
    half: { x: BOARD_SPAN / 2, z: BOARD_SPAN / 2 },
    isBusy: () => flights.length > 0 || handTrip !== undefined,
    onFrame: (now) => {
      moveMen(now)
      moveHand(now)
      pulseMarks(now)
      return flights[0]?.man.position
    },
  })
  const { scene, hand, solid, put } = room
  const { isCalm } = options

  // --- The board: a frame and the burnt lines on top.
  put(
    new Mesh(new BoxGeometry(BOARD_SPAN + 0.3, 0.3, BOARD_SPAN + 0.3), solid('#4b2b15', 0.6)),
    0,
    0.15,
    0,
  )
  const face = new Mesh(
    new PlaneGeometry(BOARD_SPAN, BOARD_SPAN),
    new MeshStandardMaterial({ map: alquerqueTexture(), roughness: 0.55 }),
  )
  face.rotation.x = -Math.PI / 2
  face.position.y = BOARD_TOP - 0.02
  face.receiveShadow = true
  scene.add(face)

  // --- The men.
  const shape = manShape()
  const MATERIAL = {
    us: solid('#ead8ae', 0.42),
    them: solid('#3a1d10', 0.36),
  } as const satisfies Record<Side, Material>
  const men = new Map<number, Mesh>()
  const taken: Record<Side, Mesh[]> = { us: [], them: [] }
  const allMen = new Group()
  scene.add(allMen)
  const newMan = (side: Side, at: Vector3): Mesh => {
    const man = put(new Mesh(shape, MATERIAL[side]), at.x, at.y, at.z, allMen)
    man.rotation.y = at.x * 3 + at.z
    return man
  }

  // --- Marks over the board.
  const ring = new RingGeometry(0.38, 0.46, 40)
  const disc = new RingGeometry(0, 0.2, 32)
  const marks = Array.from({ length: POINTS }, (_, point) => {
    const mark = (geometry: RingGeometry, color: string, lift: number) => {
      const mesh = new Mesh(
        geometry,
        new MeshBasicMaterial({ color, transparent: true, depthWrite: false, fog: false }),
      )
      mesh.rotation.x = -Math.PI / 2
      mesh.position.copy(spotOf(point, BOARD_TOP + lift))
      mesh.visible = false
      scene.add(mesh)
      return mesh
    }
    return {
      movable: mark(ring, OLIVE, 0.012),
      target: mark(disc, GOLD, 0.014),
      targetRing: mark(ring, GOLD, 0.014),
      cursor: mark(new RingGeometry(0.5, 0.55, 4, 1, Math.PI / 4), '#fff3d0', 0.016),
    }
  })

  // --- State of the picture.
  let shown: TableView | undefined
  let flights: Flight[] = []
  /** Until this moment the rival's hand is away from its place. */
  let handTrip: { flight: Flight; from: Vector3 } | undefined
  const fillBoard = (board: Board) => {
    allMen.clear()
    men.clear()
    flights = []
    handTrip = undefined
    for (const side of ['us', 'them'] as const) {
      taken[side] = []
      for (let i = countOf(board, side); i < 12; i++)
        taken[side].push(newMan(side, pileSpot(side, i - countOf(board, side))))
    }
    for (let point = 0; point < POINTS; point++) {
      const side = ownerAt(board, point)
      if (side) men.set(point, newMan(side, spotOf(point)))
    }
  }

  /** Turns the difference between two boards into flights; anything but a single move is laid afresh. */
  const playDifference = (before: Board, after: Board) => {
    const changed = Array.from({ length: POINTS }, (_, point) => point).filter(
      (point) => before[point] !== after[point],
    )
    if (changed.length === 0) return
    const to = changed.find((point) => ownerAt(after, point) !== undefined)
    const side = to === undefined ? undefined : ownerAt(after, to)
    const from = changed.find((point) => side && ownerAt(before, point) === side)
    const over = changed.find((point) => point !== from && point !== to)
    const man = from === undefined ? undefined : men.get(from)
    if (to === undefined || from === undefined || !side || !man || changed.length > 3) {
      fillBoard(after)
      return
    }
    const now = performance.now()
    const isCarried = side === 'them' && !isCalm
    const start = now + (isCarried ? HAND_REACH_MS : 0)
    const flight: Flight = {
      man,
      from: man.position.clone(),
      to: spotOf(to),
      height: over === undefined ? 0.45 : 1.1,
      start,
      length: isCalm ? 1 : FLIGHT_MS,
      isCarried,
      loudness: over === undefined ? 0.7 : 1,
    }
    flights.push(flight)
    if (isCarried) handTrip = { flight, from: hand.clone() }
    men.delete(from)
    men.set(to, man)
    const fallen = over === undefined ? undefined : men.get(over)
    const loser = over === undefined ? undefined : ownerAt(before, over)
    if (over === undefined || !fallen || !loser) return
    men.delete(over)
    flights.push({
      man: fallen,
      from: fallen.position.clone(),
      to: pileSpot(loser, taken[loser].length),
      height: 1.6,
      start: start + (isCalm ? 0 : FLIGHT_MS * 0.7),
      length: isCalm ? 1 : 520,
      isCarried: false,
      loudness: 0.45,
    })
    taken[loser].push(fallen)
  }

  const show = (view: TableView) => {
    if (!shown) fillBoard(view.board)
    else playDifference(shown.board, view.board)
    shown = view
    for (let point = 0; point < POINTS; point++) {
      const mark = marks[point]
      if (!mark) continue
      const isTarget = view.targets.includes(point)
      mark.movable.visible = view.movable.includes(point) && point !== view.selected
      mark.target.visible = isTarget
      mark.targetRing.visible = isTarget || point === view.selected
      mark.cursor.visible = view.cursor === point
    }
    room.wake()
  }

  const moveMen = (now: number) => {
    const flying = new Set(flights.map(({ man }) => man))
    // The chosen man hovers over his point until told where to go.
    for (const [point, man] of men) {
      if (flying.has(man)) continue
      const lift = shown?.isLifted && point === shown.selected ? 0.32 : 0
      const y = BOARD_TOP + lift
      if (Math.abs(man.position.y - y) > 0.004) {
        man.position.y += isCalm ? y - man.position.y : (y - man.position.y) * 0.3
        room.wake()
      }
    }
    for (const { man, from, to, height, start, length } of flights) {
      const t = Math.min(1, Math.max(0, (now - start) / length))
      man.position.lerpVectors(from, to, smooth(t))
      man.position.y += Math.sin(Math.PI * t) * height
    }
    const landed = flights.filter(({ start, length }) => now >= start + length)
    for (const flight of landed) playKnock(flight.loudness)
    if (flights.length > 0) {
      flights = flights.filter((flight) => !landed.includes(flight))
      room.wake()
    }
  }

  const moveHand = (now: number) => {
    if (!handTrip) return
    room.wake()
    const { flight, from } = handTrip
    const end = flight.start + flight.length
    const over = (at: Vector3) => at.clone().add(new Vector3(0, 0.5, -0.42))
    if (now < flight.start) {
      const t = smooth(Math.max(0, 1 - (flight.start - now) / HAND_REACH_MS))
      hand.lerpVectors(from, over(flight.from), t)
      hand.y += Math.sin(Math.PI * t) * 0.6
    } else if (now < end) hand.copy(over(flight.man.position))
    else {
      const t = smooth(Math.min(1, (now - end) / HAND_RETURN_MS))
      hand.lerpVectors(over(flight.to), HAND_REST, t)
      hand.y += Math.sin(Math.PI * t) * 0.5
      if (t >= 1) handTrip = undefined
    }
  }

  const pulseMarks = (now: number) => {
    const seconds = now / 1000
    const pulse = isCalm ? 0.95 : 0.85 + Math.sin(seconds * 4) * 0.15
    for (const { target, targetRing, movable } of marks) {
      target.material.opacity = pulse
      targetRing.material.opacity = 0.95
      movable.material.opacity = 0.75
    }
  }

  return {
    show,
    pointAt: (x, y) => {
      const place = room.placeAt(x, y, BOARD_TOP + 0.12)
      if (!place) return undefined
      const col = Math.round(place.x) + 2
      const row = Math.round(place.z) + 2
      return col < 0 || col > 4 || row < 0 || row > 4 ? undefined : row * 5 + col
    },
    setInsets: room.setInsets,
    dispose: room.dispose,
  }
}
