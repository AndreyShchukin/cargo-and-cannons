import { BoxGeometry, CylinderGeometry, Mesh, Vector3 } from 'three'
import { playKnock } from '../../audio/tableSounds.ts'
import { TRICTRAC_MEN } from '../../data/boardGames.ts'
import { BAR, menAt, TRICTRAC_POINTS, type Trictrac } from '../../engine/games/trictrac.ts'
import type { Side } from '../../engine/games/side.ts'
import { createDice, DIE_SIZE } from './dice3d.ts'
import { createCarry, createFling, createRing, layBoard } from './props3d.ts'
import { createRoom, smooth, type RoomOptions, type Stage } from './room3d.ts'
import { REACH_MS, STEP_MS } from './showTimes.ts'
import {
  columnX,
  TRICTRAC_BAR,
  TRICTRAC_LENGTH,
  TRICTRAC_STEP,
  TRICTRAC_WIDTH,
  trictracTexture,
} from './textures.ts'

export type TrictracView = {
  game: Trictrac
  /** Points of our men that may move; BAR stands for the bar. */
  movable: readonly number[]
  selected?: number | undefined
  targets: readonly number[]
}

export type TrictracTable = Stage & {
  show: (view: TrictracView) => void
  /** The point under this place of the canvas; BAR for the bar, undefined off the board. */
  pointAt: (x: number, y: number) => number | undefined
}

/** Where a man is: on a point, on the bar or off the board. */
type Place = number | 'off'

type Man = { mesh: Mesh; side: Side; place: Place; from: Vector3; to: Vector3; start: number }

const TOP = 0.18
const RADIUS = 0.215
const THICK = 0.11
const PILE_STEP = 2 * RADIUS + 0.01
const EDGE = TRICTRAC_LENGTH / 2 - RADIUS - 0.04
/** Men lie side by side up to so many; more of them overlap. */
const ROW = 5

const isFar = (point: number): boolean => point >= TRICTRAC_POINTS / 2

const columnOf = (point: number): number => (isFar(point) ? point - 12 : 11 - point)

const spotOf = (side: Side, place: Place, order: number, count: number): Vector3 => {
  const sign = side === 'us' ? 1 : -1
  if (place === 'off')
    return new Vector3(sign * (TRICTRAC_WIDTH / 2 + 0.5), THICK * (order + 0.5), sign * 2.1)
  if (place === BAR) return new Vector3(0, TOP + 0.08, sign * (0.65 + order * PILE_STEP))
  const step = count > ROW ? (PILE_STEP * (ROW - 1)) / (count - 1) : PILE_STEP
  const deep = EDGE - order * step
  const lift = count > ROW ? order * 0.02 : 0
  return new Vector3(columnX(columnOf(place)), TOP + THICK / 2 + lift, isFar(place) ? -deep : deep)
}

const dieSpot = (side: Side, index: number): Vector3 => {
  const sign = side === 'us' ? 1 : -1
  return new Vector3(sign * (1.35 + index * 0.75), TOP + DIE_SIZE / 2, 0)
}

/** The tables: a rimmed board, seven men a side and two dice. */
export const createTrictracTable = (
  canvas: HTMLCanvasElement,
  options: RoomOptions,
): TrictracTable => {
  const { isCalm } = options
  const room = createRoom(canvas, {
    ...options,
    half: { x: TRICTRAC_WIDTH / 2 + 0.15, z: TRICTRAC_LENGTH / 2 + 0.15 },
    isBusy: () => dice.isRolling() || fling.isOn() || carry.isOn() || isMoving,
    onFrame: (now) => {
      dice.onFrame(now)
      fling.onFrame(now)
      moveMen(now)
      carry.onFrame(now)
      return dice.isRolling() ? dice.dice[0]?.position : undefined
    },
  })
  const { put, solid } = room
  layBoard(room, trictracTexture(), TRICTRAC_WIDTH, TRICTRAC_LENGTH, TOP)
  const rim = solid('#4b2b15', 0.55)
  for (const sign of [-1, 1]) {
    const side = new BoxGeometry(0.15, 0.3, TRICTRAC_LENGTH + 0.3)
    put(new Mesh(side, rim), sign * (TRICTRAC_WIDTH / 2 + 0.075), TOP, 0)
    const end = new BoxGeometry(TRICTRAC_WIDTH, 0.3, 0.15)
    put(new Mesh(end, rim), 0, TOP, sign * (TRICTRAC_LENGTH / 2 + 0.075))
  }
  put(new Mesh(new BoxGeometry(TRICTRAC_BAR - 0.08, 0.08, TRICTRAC_LENGTH), rim), 0, TOP, 0)

  const dice = createDice(room, 2)
  const fling = createFling(room)
  const carry = createCarry(room)
  const shape = new CylinderGeometry(RADIUS, RADIUS, THICK - 0.01, 28)
  const looks = { us: solid('#ead8ae', 0.42), them: solid('#7c3b22', 0.4) }
  const men: Man[] = (['us', 'them'] as const).flatMap((side) =>
    Array.from({ length: TRICTRAC_MEN }, () => ({
      mesh: put(new Mesh(shape, looks[side]), 0, 0, 0),
      side,
      place: 'off' as Place,
      from: new Vector3(),
      to: new Vector3(),
      start: 0,
    })),
  )

  const movableRings = Array.from({ length: 6 }, () => createRing(room, RADIUS, '#b7c46a'))
  const targetRings = Array.from({ length: 4 }, () => createRing(room, RADIUS))
  const chosenRing = createRing(room, RADIUS)
  const targetDots = targetRings.map(() => createRing(room, 0.05))
  let isMoving = false
  let shown: Trictrac | undefined

  /** Finds the men who are not where the game says, and sends them there. */
  const settle = (game: Trictrac, start: number) => {
    let carried: Man | undefined
    for (const side of ['us', 'them'] as const) {
      const wanted = new Map<Place, number>([
        ['off', game.off[side]],
        [BAR, game.bar[side]],
        ...game.points.map((_, point) => [point, menAt(game.points, point, side)] as const),
      ])
      const own = men.filter((man) => man.side === side)
      const stray: Man[] = []
      // The last to come is the first to go: the top man of a row moves, not the bottom one.
      const counts = new Map(wanted)
      for (const man of own) {
        const left = counts.get(man.place) ?? 0
        if (left > 0) counts.set(man.place, left - 1)
        else stray.push(man)
      }
      for (const [place, missing] of counts)
        for (let i = 0; i < missing; i++) {
          const man = stray.pop()
          if (!man) continue
          man.place = place
          // Whoever moves lies down last in his new row.
          men.splice(men.indexOf(man), 1)
          men.push(man)
          if (side === 'them') carried = man
        }
    }
    const seen = new Map<string, number>()
    for (const man of men) {
      const key = `${man.side}:${man.place}`
      const order = seen.get(key) ?? 0
      seen.set(key, order + 1)
      const count = typeof man.place === 'number' ? menAt(game.points, man.place, man.side) : 0
      man.from.copy(man.mesh.position)
      man.to.copy(spotOf(man.side, man.place, order, count))
      man.start = start
    }
    isMoving = true
    return carried
  }

  const moveMen = (now: number) => {
    if (!isMoving) return
    let isDone = true
    for (const { mesh, from, to, start } of men) {
      const t = start === 0 ? 1 : Math.min(1, Math.max(0, (now - start) / STEP_MS))
      mesh.position.lerpVectors(from, to, smooth(t))
      if (from.distanceTo(to) > 0.3) mesh.position.y += Math.sin(Math.PI * t) * 0.6
      if (t < 1) isDone = false
    }
    if (!isDone) return
    isMoving = false
    playKnock(0.55)
  }

  const markAt = (ring: Mesh, place: number | undefined, game: Trictrac, isNew: boolean) => {
    ring.visible = place !== undefined
    if (place === undefined) return
    const count = place === BAR ? game.bar.us : menAt(game.points, place, 'us')
    const order = isNew ? count : Math.max(0, count - 1)
    ring.position.copy(spotOf('us', place, order, isNew ? count + 1 : count))
    ring.position.y += 0.012 - THICK / 2
  }

  return {
    show: ({ game, movable, selected, targets }) => {
      const before = shown
      shown = game
      if (before !== game) {
        const { last } = game
        const now = performance.now()
        const isPlayed = before !== undefined && !isCalm
        const isTheirs = last?.side === 'them'
        if (game.dice && last && before?.dice !== game.dice) {
          const from = isTheirs ? new Vector3(-0.3, 1.3, -2.4) : new Vector3(0.6, 1.6, 3.4)
          const thrower = last.move.kind === 'throw' ? last.side : game.turn
          if (isPlayed && isTheirs) fling.begin(now)
          game.dice.forEach((value, index) => {
            const at = dieSpot(thrower, index)
            if (isPlayed) dice.roll(index, value, from, at, now + (isTheirs ? 90 : 0))
            else dice.lay(index, value, at)
          })
        }
        if (!before || before.points !== game.points) {
          const start = isPlayed ? now + (isTheirs ? REACH_MS : 0) : 0
          const man = settle(game, start)
          if (man && isPlayed && isTheirs) {
            const { mesh, from, to } = man
            carry.begin({ man: mesh, from, to, start, length: STEP_MS }, REACH_MS)
          }
        }
      }
      movableRings.forEach((ring, index) => {
        const place = movable.filter((each) => each !== selected)[index]
        markAt(ring, place, game, false)
      })
      for (const rings of [targetRings, targetDots])
        rings.forEach((ring, index) => markAt(ring, targets[index], game, true))
      markAt(chosenRing, selected, game, false)
      room.wake()
    },
    pointAt: (x, y) => {
      const place = room.placeAt(x, y, TOP + THICK)
      if (!place || Math.abs(place.z) > TRICTRAC_LENGTH / 2 + 0.4) return undefined
      if (Math.abs(place.x) < TRICTRAC_BAR / 2) return BAR
      const shift = place.x > 0 ? -TRICTRAC_BAR / 2 : TRICTRAC_BAR / 2
      const column = Math.round((place.x + shift) / TRICTRAC_STEP + 5.5)
      if (column < 0 || column > 11) return undefined
      return place.z < 0 ? column + 12 : 11 - column
    },
    setInsets: room.setInsets,
    dispose: room.dispose,
  }
}
