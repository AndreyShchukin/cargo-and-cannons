import {
  Group,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  Vector2,
  Vector3,
  type Material,
} from 'three'
import { playKnock } from '../../audio/tableSounds.ts'
import type { Side } from '../../engine/games/side.ts'
import { createCarry } from './props3d.ts'
import { createRoom, smooth, type Room, type RoomOptions, type Stage } from './room3d.ts'

/** What the board shows now: the men and the marks that help the player move them. */
export type MenView = {
  /** One letter a point; a dot is an empty one. */
  board: string
  /** Men still waiting beside the board, by their letters. */
  waiting?: Readonly<Record<string, number>>
  /** Whose the men of a letter are. */
  ownerOf: (mark: string) => Side
  /** Our men that may move. */
  movable: readonly number[]
  selected?: number | undefined
  /** The selected man is in the player's hand, not only pointed out as advice. */
  isLifted: boolean
  /** Where the selected man may go, or whom he may take. */
  targets: readonly number[]
  /** Our men who would be taken next, pointed out to a learner. */
  endangered?: readonly number[]
  /** The point under the keyboard's cursor. */
  cursor?: number | undefined
}

export type MenTable = Stage & {
  show: (view: MenView) => void
  /** The point of the board under this place of the canvas, in CSS pixels. */
  pointAt: (x: number, y: number) => number | undefined
}

/** How one game's board differs from another's. */
export type MenPlan = {
  half: { x: number; z: number }
  /** Height of the board's face. */
  top: number
  /** Where the points lie. */
  spots: readonly { x: number; z: number }[]
  /** Size of men and marks beside those of alquerque. */
  scale: number
  /** How many men of each letter there are in all. */
  men: Readonly<Record<string, number>>
  /** Where the men taken from a side are lined up. */
  pileSpot: (loser: Side, index: number) => Vector3
  waitingSpot?: (owner: Side, index: number) => Vector3
  /** Men are taken by jumping over them. */
  isJumping?: boolean
  createBoard: (room: Room) => void
  /** What a man of this letter looks like. */
  createMan: (mark: string, room: Room) => Mesh
}

const GOLD = '#f0c35a'
const OLIVE = '#b7c46a'
const BRICK = '#c2593a'

/** A man lifted from one place to another along an arc, then set down with a knock. */
type Flight = {
  man: Mesh
  from: Vector3
  to: Vector3
  height: number
  start: number
  length: number
  loudness: number
}

/** No single move takes more men than this: a tiger's longest jump. */
const MOST_FALLEN = 7

const HAND_REACH_MS = 380
const FLIGHT_MS = 420
const FALL_MS = 520

type Profile = readonly (readonly [number, number])[]

const MAN: Profile = [
  [0, 0],
  [0.33, 0],
  [0.36, 0.05],
  [0.34, 0.1],
  [0.29, 0.14],
  [0.31, 0.19],
  [0.28, 0.27],
  [0.18, 0.33],
  [0, 0.35],
]

/** Taller than the rest, with a waist and a round head like a chess king's. */
const KING: Profile = [
  [0, 0],
  [0.38, 0],
  [0.4, 0.07],
  [0.34, 0.14],
  [0.2, 0.26],
  [0.17, 0.5],
  [0.28, 0.62],
  [0.32, 0.86],
  [0.2, 0.8],
  [0.1, 0.84],
  [0.13, 0.95],
  [0.1, 1.04],
  [0, 1.08],
]

const turned = (profile: Profile): LatheGeometry =>
  new LatheGeometry(
    profile.map(([x, y]) => new Vector2(x, y)),
    32,
  )

export const manShape = (): LatheGeometry => turned(MAN)
export const kingShape = (): LatheGeometry => turned(KING)

/** Pale men and dark men, as on every board in these taverns. */
export const createManOf = (looks: (room: Room) => Record<string, Material>, isKing = false) => {
  let made: { looks: Record<string, Material>; man: LatheGeometry; king: LatheGeometry } | undefined
  return (mark: string, room: Room): Mesh => {
    made ??= { looks: looks(room), man: manShape(), king: isKing ? kingShape() : manShape() }
    return new Mesh(isKing && mark === 'k' ? made.king : made.man, made.looks[mark])
  }
}

/** A board of points with men on them; every game of that kind only draws its own. */
export const createMenTable = (
  canvas: HTMLCanvasElement,
  options: RoomOptions,
  plan: MenPlan,
): MenTable => {
  const { top, spots, scale, men: all, pileSpot, waitingSpot } = plan
  const { isCalm } = options
  const room = createRoom(canvas, {
    ...options,
    half: plan.half,
    isBusy: () => flights.length > 0 || carry.isOn(),
    onFrame: (now) => {
      moveMen(now)
      carry.onFrame(now)
      pulseMarks(now)
      return flights[0]?.man.position
    },
  })
  const { scene, put } = room
  plan.createBoard(room)
  const carry = createCarry(room)

  const spotOf = (point: number, y = top): Vector3 => {
    const { x, z } = spots[point] ?? { x: 0, z: 0 }
    return new Vector3(x, y, z)
  }

  // --- The men.
  const men = new Map<number, Mesh>()
  const taken: Record<Side, Mesh[]> = { us: [], them: [] }
  const waiting = new Map<string, Mesh[]>()
  const allMen = new Group()
  scene.add(allMen)
  const newMan = (mark: string, at: Vector3): Mesh => {
    const man = put(plan.createMan(mark, room), at.x, at.y, at.z, allMen)
    man.scale.setScalar(scale)
    man.rotation.y = at.x * 3 + at.z
    return man
  }

  // --- Marks over the board.
  const ring = new RingGeometry(0.38 * scale, 0.46 * scale, 40)
  const disc = new RingGeometry(0, 0.2 * scale, 32)
  const frame = new RingGeometry(0.5 * scale, 0.55 * scale, 4, 1, Math.PI / 4)
  const marks = spots.map((_, point) => {
    const mark = (geometry: RingGeometry, color: string, lift: number) => {
      const mesh = new Mesh(
        geometry,
        new MeshBasicMaterial({ color, transparent: true, depthWrite: false, fog: false }),
      )
      mesh.rotation.x = -Math.PI / 2
      mesh.position.copy(spotOf(point, top + lift))
      mesh.visible = false
      scene.add(mesh)
      return mesh
    }
    return {
      movable: mark(ring, OLIVE, 0.012),
      endangered: mark(ring, BRICK, 0.013),
      target: mark(disc, GOLD, 0.014),
      targetRing: mark(ring, GOLD, 0.014),
      cursor: mark(frame, '#fff3d0', 0.016),
    }
  })

  // --- State of the picture.
  let shown: MenView | undefined
  let flights: Flight[] = []

  const fillBoard = ({ board, ownerOf, waiting: aside = {} }: MenView) => {
    allMen.clear()
    men.clear()
    waiting.clear()
    flights = []
    carry.stop()
    taken.us = []
    taken.them = []
    for (const [mark, count] of Object.entries(all)) {
      const owner = ownerOf(mark)
      const here = [...board].filter((each) => each === mark).length
      const idle = aside[mark] ?? 0
      for (let i = here + idle; i < count; i++)
        taken[owner].push(newMan(mark, pileSpot(owner, taken[owner].length)))
      waiting.set(
        mark,
        Array.from({ length: waitingSpot ? idle : 0 }, (_, i) =>
          newMan(mark, waitingSpot?.(owner, i) ?? new Vector3()),
        ),
      )
    }
    for (const [point, mark] of [...board].entries())
      if (mark !== '.') men.set(point, newMan(mark, spotOf(point)))
  }

  /** Turns the difference between two boards into flights; anything but a single move is laid afresh. */
  const playDifference = (before: MenView, view: MenView) => {
    const { board: old, ownerOf } = before
    const { board } = view
    const changed = [...board].flatMap((mark, point) => (mark === old[point] ? [] : [point]))
    if (changed.length === 0) return
    const arrived = changed.filter((point) => board[point] !== '.')
    const [to] = arrived
    const mark = to === undefined ? undefined : board[to]
    const from = mark && changed.find((point) => old[point] === mark && board[point] === '.')
    const fallen = changed.filter((point) => point !== from && point !== to)
    const man =
      typeof from === 'number' ? men.get(from) : mark ? waiting.get(mark)?.pop() : undefined
    if (arrived.length > 1 || (to !== undefined && !man) || fallen.length > MOST_FALLEN) {
      fillBoard(view)
      return
    }
    const now = performance.now()
    const isHis =
      (mark ?? '') !== ''
        ? ownerOf(mark ?? '') === 'them'
        : fallen.some((point) => ownerOf(old[point] ?? '') === 'us')
    const start = now + (isHis && !isCalm ? HAND_REACH_MS : 0)
    const lift = (flown: Mesh, end: Vector3, height: number, delay: number, loudness: number) => {
      const flight: Flight = {
        man: flown,
        from: flown.position.clone(),
        to: end,
        height,
        start: start + (isCalm ? 0 : delay),
        length: isCalm ? 1 : delay > 0 ? FALL_MS : FLIGHT_MS,
        loudness,
      }
      flights.push(flight)
      return flight
    }
    const isLeap = plan.isJumping && fallen.length > 0
    let carried: Flight | undefined
    if (man && to !== undefined) {
      carried = lift(man, spotOf(to), isLeap ? 1.1 : 0.45, 0, isLeap ? 1 : 0.7)
      if (typeof from === 'number') men.delete(from)
      men.set(to, man)
    }
    for (const point of fallen) {
      const lost = men.get(point)
      const loser = ownerOf(old[point] ?? '')
      if (!lost) continue
      men.delete(point)
      const end = pileSpot(loser, taken[loser].length)
      const flight = lift(lost, end, 1.6, man ? FLIGHT_MS * 0.7 : 0, 0.45)
      carried ??= flight
      taken[loser].push(lost)
    }
    if (isHis && !isCalm && carried) carry.begin(carried, HAND_REACH_MS)
  }

  const show = (view: MenView) => {
    if (!shown) fillBoard(view)
    else playDifference(shown, view)
    shown = view
    for (const [point, mark] of marks.entries()) {
      const isTarget = view.targets.includes(point)
      const isTaken = isTarget && view.board[point] !== '.'
      mark.movable.visible = view.movable.includes(point) && point !== view.selected
      mark.endangered.visible = view.endangered?.includes(point) === true
      mark.target.visible = isTarget && !isTaken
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
      const y = top + (shown?.isLifted && point === shown.selected ? 0.32 : 0)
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

  const pulseMarks = (now: number) => {
    const pulse = isCalm ? 0.95 : 0.85 + Math.sin(now / 250) * 0.15
    for (const { target, targetRing, movable } of marks) {
      target.material.opacity = pulse
      targetRing.material.opacity = 0.95
      movable.material.opacity = 0.75
    }
  }

  return {
    show,
    pointAt: (x, y) => {
      const place = room.placeAt(x, y, top + 0.12 * scale)
      if (!place) return undefined
      let near: number | undefined
      let nearest = 0.72 * scale
      for (const [point, spot] of spots.entries()) {
        const far = Math.hypot(spot.x - place.x, spot.z - place.z)
        if (far < nearest) {
          near = point
          nearest = far
        }
      }
      return near
    },
    setInsets: room.setInsets,
    dispose: room.dispose,
  }
}
