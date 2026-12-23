import { Mesh, MeshStandardMaterial, PlaneGeometry, Vector3 } from 'three'
import { playKnock } from '../../audio/tableSounds.ts'
import { PACHISI_MEN } from '../../data/raceAndSowing.ts'
import { HOME, pachisiSquare, WAITING, type Pachisi } from '../../engine/games/pachisi.ts'
import type { Side } from '../../engine/games/side.ts'
import { createCowries } from './cowries3d.ts'
import { manShape } from './men3d.ts'
import { createCarry, createFling, createRing } from './props3d.ts'
import { createRoom, smooth, type RoomOptions, type Stage } from './room3d.ts'
import { REACH_MS, STEP_MS, WALK_MS } from './showTimes.ts'
import { PACHISI_SPAN, PACHISI_STEP, pachisiTexture } from './textures.ts'

export type PachisiView = {
  game: Pachisi
  /** Our men that can play the throw. */
  movable: readonly number[]
  selected?: number | undefined
  /** The square the chosen man would come to. */
  target?: number | undefined
}

export type PachisiTable = Stage & {
  show: (view: PachisiView) => void
  /** Our man, or the square he may go to, under this place of the canvas. */
  pointAt: (x: number, y: number) => number | 'target' | undefined
}

type Man = {
  mesh: Mesh
  side: Side
  /** The places he passes, the last one being where he stops. */
  way: readonly Vector3[]
  start: number
  length: number
  hop: number
}

const TOP = 0.03
const SCALE = 0.62

const signOf = (side: Side): 1 | -1 => (side === 'us' ? 1 : -1)

/** Where a man stands; `order` among `count` of his own on the same square. */
const spotOf = (side: Side, step: number, man: number, order: number, count: number): Vector3 => {
  const sign = signOf(side)
  if (step === WAITING)
    return new Vector3(sign * (man - (PACHISI_MEN - 1) / 2) * 0.37, TOP, sign * 0.48)
  if (step === HOME)
    return new Vector3(sign * (1.35 + order * 0.5), 0, sign * (PACHISI_SPAN / 2 - 0.25))
  const { x, z } = pachisiSquare(side, step)
  const shift = count > 1 ? (order - (count - 1) / 2) * 0.17 : 0
  return new Vector3(x * PACHISI_STEP + shift, TOP, z * PACHISI_STEP + shift * 0.5)
}

/** Shells fall in the empty corner of the cross by the hand that throws them. */
const shellSpot = (side: Side): Vector3 =>
  new Vector3(signOf(side) * 1.95, 0.01, signOf(side) * 1.75)

/** The cloth cross, four men a side and six shells. */
export const createPachisiTable = (
  canvas: HTMLCanvasElement,
  options: RoomOptions,
): PachisiTable => {
  const { isCalm } = options
  const room = createRoom(canvas, {
    ...options,
    half: { x: PACHISI_SPAN / 2, z: PACHISI_SPAN / 2 },
    isBusy: () => isMoving || shells.isFalling() || fling.isOn() || carry.isOn(),
    onFrame: (now) => {
      shells.onFrame(now)
      fling.onFrame(now)
      moveMen(now)
      carry.onFrame(now)
      return shells.isFalling() ? shells.watched() : walker?.mesh.position
    },
  })
  const { put, solid, scene } = room
  const cloth = new Mesh(
    new PlaneGeometry(PACHISI_SPAN, PACHISI_SPAN),
    new MeshStandardMaterial({ map: pachisiTexture(), roughness: 0.95, alphaTest: 0.5 }),
  )
  cloth.rotation.x = -Math.PI / 2
  cloth.position.y = TOP - 0.01
  cloth.receiveShadow = true
  scene.add(cloth)

  const shells = createCowries(room)
  const fling = createFling(room)
  const carry = createCarry(room)
  const shape = manShape()
  const looks = { us: solid('#ead8ae', 0.42), them: solid('#4b2416', 0.4) }
  const menOf = (side: Side): Man[] =>
    Array.from({ length: PACHISI_MEN }, () => {
      const mesh = put(new Mesh(shape, looks[side]), 0, TOP, 0)
      mesh.scale.setScalar(SCALE)
      return { mesh, side, way: [], start: 0, length: 0, hop: 0 }
    })
  const men: Record<Side, readonly Man[]> = { us: menOf('us'), them: menOf('them') }
  const movableRings = men.us.map(() => createRing(room, 0.25, '#b7c46a'))
  const chosenRing = createRing(room, 0.25)
  const targetRing = createRing(room, 0.22)
  const targetDot = createRing(room, 0.05)

  let shown: Pachisi | undefined
  let isMoving = false
  let walker: Man | undefined
  let goal: Vector3 | undefined

  const standsAt = (game: Pachisi, side: Side, man: number): Vector3 => {
    const steps = game.men[side]
    const step = steps[man] ?? WAITING
    const mates = steps.flatMap((each, index) => (each === step ? [index] : []))
    return spotOf(side, step, man, mates.indexOf(man), mates.length)
  }

  /** Lays every man where the game says; those who moved walk there if `now` is given. */
  const settle = (game: Pachisi, before: Pachisi | undefined, now: number | undefined) => {
    walker = undefined
    const { last } = game
    const start = (now ?? 0) + (last?.side === 'them' ? REACH_MS : 0)
    for (const side of ['us', 'them'] as const)
      for (const [index, man] of men[side].entries()) {
        const to = standsAt(game, side, index)
        const old = before?.men[side][index]
        const step = game.men[side][index] ?? WAITING
        if (now === undefined || old === undefined) {
          man.mesh.position.copy(to)
          man.way = []
          continue
        }
        const from = man.mesh.position.clone()
        if (old === step) {
          // Only makes room for a mate who came or went.
          Object.assign(man, { way: [from, to], start, length: STEP_MS, hop: 0 })
          continue
        }
        const isHit = step === WAITING
        const passed = isHit
          ? []
          : Array.from({ length: Math.max(0, Math.min(step, HOME) - old - 1) }, (_, each) =>
              spotOf(side, old + 1 + each, index, 0, 1),
            )
        Object.assign(man, {
          way: [from, ...passed, to],
          start: isHit ? start + WALK_MS : start,
          length: isHit ? STEP_MS : WALK_MS,
          hop: isHit ? 1.1 : 0.16,
        })
        if (!isHit) walker = man
      }
    isMoving = now !== undefined
    if (walker && now !== undefined && last?.side === 'them') {
      const [from] = walker.way
      const to = walker.way.at(-1)
      if (from && to) carry.begin({ man: walker.mesh, from, to, start, length: WALK_MS }, REACH_MS)
    }
  }

  const moveMen = (now: number) => {
    if (!isMoving) return
    room.wake()
    let isDone = true
    for (const { mesh, way, start, length, hop } of [...men.us, ...men.them]) {
      if (way.length < 2) continue
      const t = Math.min(1, Math.max(0, (now - start) / length))
      const at = smooth(t) * (way.length - 1)
      const leg = Math.min(way.length - 2, Math.floor(at))
      const from = way[leg]
      const to = way[leg + 1]
      if (!from || !to) continue
      mesh.position.lerpVectors(from, to, at - leg)
      mesh.position.y += Math.sin(Math.PI * (at - leg)) * hop
      if (t < 1) isDone = false
    }
    if (!isDone) return
    isMoving = false
    walker = undefined
    playKnock(0.6)
  }

  return {
    show: ({ game, movable, selected, target }) => {
      const before = shown
      shown = game
      if (before !== game) {
        const { last, mouths } = game
        const now = performance.now()
        const isPlayed = before !== undefined && !isCalm
        const thrower = last?.side ?? 'us'
        if (last?.move.kind === 'throw' && mouths !== undefined && isPlayed) {
          const isTheirs = thrower === 'them'
          if (isTheirs) fling.begin(now)
          const from = isTheirs ? new Vector3(-0.3, 1.2, -2.4) : new Vector3(0.8, 1.4, 4)
          shells.toss(mouths, shellSpot(thrower), from, now + (isTheirs ? 90 : 0))
        } else if (mouths !== undefined && !shells.isFalling() && !isPlayed)
          shells.lay(mouths, shellSpot(thrower))
        if (!before || before.men !== game.men) settle(game, before, isPlayed ? now : undefined)
      }
      const ringUnder = (ring: Mesh, at: Vector3 | undefined) => {
        ring.visible = at !== undefined
        if (at) ring.position.set(at.x, TOP + 0.012, at.z)
      }
      movableRings.forEach((ring, man) =>
        ringUnder(
          ring,
          movable.includes(man) && man !== selected ? standsAt(game, 'us', man) : undefined,
        ),
      )
      ringUnder(chosenRing, selected === undefined ? undefined : standsAt(game, 'us', selected))
      goal =
        target === undefined || selected === undefined
          ? undefined
          : spotOf('us', target, selected, game.men.us.filter((step) => step === HOME).length, 1)
      ringUnder(targetRing, goal)
      ringUnder(targetDot, goal)
      room.wake()
    },
    pointAt: (x, y) => {
      const place = room.placeAt(x, y, TOP + 0.1)
      if (!place) return undefined
      let near: number | 'target' | undefined
      let nearest = 0.42
      const consider = (spot: Vector3, what: number | 'target') => {
        const far = Math.hypot(spot.x - place.x, spot.z - place.z)
        if (far >= nearest) return
        near = what
        nearest = far
      }
      for (const [man, { mesh }] of men.us.entries()) consider(mesh.position, man)
      if (goal) consider(goal, 'target')
      return near
    },
    setInsets: room.setInsets,
    dispose: room.dispose,
  }
}
