import {
  CylinderGeometry,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  SphereGeometry,
  Vector3,
} from 'three'
import { PATOLLI_MEN, PATOLLI_PURSE } from '../../data/tigersCardsAndBeans.ts'
import {
  PATOLLI_HOME,
  PATOLLI_WAITING,
  patolliHome,
  type Patolli,
} from '../../engine/games/patolli.ts'
import type { Side } from '../../engine/games/side.ts'
import { createCowries, MARKED_BEANS } from './cowries3d.ts'
import { manShape } from './men3d.ts'
import { createFling, createRing } from './props3d.ts'
import { createRoom, smooth, type RoomOptions, type Stage } from './room3d.ts'
import { STEP_MS, WALK_MS } from './showTimes.ts'
import { PATOLLI_SPAN, patolliSpot, patolliTexture } from './textures.ts'
import { createWalkers } from './walkers3d.ts'

export type PatolliView = {
  game: Patolli
  /** Our men that can play the throw. */
  movable: readonly number[]
  selected?: number | undefined
  /** The square the chosen man would come to. */
  target?: number | undefined
}

export type PatolliTable = Stage & {
  show: (view: PatolliView) => void
  /** Our man, or the square he may go to, under this place of the canvas. */
  pointAt: (x: number, y: number) => number | 'target' | undefined
}

const TOP = 0.03
const SCALE = 0.62
const HALF = PATOLLI_SPAN / 2

const signOf = (side: Side): 1 | -1 => (side === 'us' ? 1 : -1)

/** Men wait between the arms at their owner's edge, and line up on the bare table when they are round. */
const spotOf = (side: Side, step: number, man: number, order: number): Vector3 => {
  const sign = signOf(side)
  if (step === PATOLLI_WAITING)
    return new Vector3(sign * (man - (PATOLLI_MEN - 1) / 2) * 0.52, TOP, sign * (HALF - 0.4))
  if (step === PATOLLI_HOME)
    return new Vector3(sign * (HALF + 0.35), 0, sign * (HALF - 0.4 - order * 0.52))
  const { x, z } = patolliSpot(side, step)
  return new Vector3(x, TOP, z)
}

/** Marked beans fall between the right arms, wherever the hand is. */
const throwSpot = (side: Side): Vector3 => new Vector3(HALF - 0.75, TOP, signOf(side) * 0.12)

/** The bowl for the god stands between the left arms. */
const BOWL = new Vector3(-(HALF - 0.8), TOP, 0)

const ALL_BEANS = 2 * PATOLLI_PURSE

/** Cocoa beans lie in loose rows of three behind the waiting men. */
const purseSpot = (side: Side, index: number): Vector3 => {
  const sign = signOf(side)
  return new Vector3(
    sign * (-0.55 + (index % 6) * 0.22),
    TOP + 0.05,
    sign * (HALF - 0.98 - Math.floor(index / 6) * 0.2),
  )
}

const bowlSpot = (index: number): Vector3 => {
  const angle = index * 2.4
  const reach = index === 0 ? 0 : 0.1 + (index % 3) * 0.06
  return BOWL.clone().add(
    new Vector3(
      Math.cos(angle) * reach,
      0.09 + Math.floor(index / 5) * 0.07,
      Math.sin(angle) * reach,
    ),
  )
}

/** The painted mat, three men a side, five marked beans and the cocoa everything is paid in. */
export const createPatolliTable = (
  canvas: HTMLCanvasElement,
  options: RoomOptions,
): PatolliTable => {
  const { isCalm } = options
  const room = createRoom(canvas, {
    ...options,
    half: { x: HALF + 0.35, z: HALF },
    isBusy: () => walkers.isOn() || beans.isFalling() || fling.isOn() || trips.size > 0,
    onFrame: (now) => {
      beans.onFrame(now)
      fling.onFrame(now)
      walkers.onFrame(now)
      moveCocoa(now)
      return beans.isFalling() ? beans.watched() : walkers.watched()
    },
  })
  const { put, solid, scene } = room
  const mat = new Mesh(
    new PlaneGeometry(PATOLLI_SPAN, PATOLLI_SPAN),
    new MeshStandardMaterial({ map: patolliTexture(), roughness: 0.95 }),
  )
  mat.rotation.x = -Math.PI / 2
  mat.position.y = TOP - 0.01
  mat.receiveShadow = true
  scene.add(mat)
  const clay = solid('#8a4a2c', 0.75)
  put(new Mesh(new CylinderGeometry(0.44, 0.32, 0.07, 32), clay), BOWL.x, TOP + 0.035, BOWL.z)

  const beans = createCowries(room, MARKED_BEANS)
  const fling = createFling(room)
  const walkers = createWalkers(room, {
    count: PATOLLI_MEN,
    shape: manShape(),
    looks: { us: solid('#ead8ae', 0.42), them: solid('#7c3420', 0.42) },
    scale: SCALE,
    waiting: PATOLLI_WAITING,
    home: PATOLLI_HOME,
    spotOf,
  })
  const movableRings = Array.from({ length: PATOLLI_MEN }, () => createRing(room, 0.25, '#b7c46a'))
  const chosenRing = createRing(room, 0.25)
  const targetRing = createRing(room, 0.22)
  const targetDot = createRing(room, 0.05)

  // --- Cocoa: every bean has an owner, and goes over when it is paid.
  type Owner = Side | 'god'
  const husk = solid('#5a2f1a', 0.5)
  const seed = new SphereGeometry(1, 14, 10)
  const cocoa = Array.from({ length: ALL_BEANS }, (_, index) => {
    const mesh = put(new Mesh(seed, husk), 0, 0, 0)
    mesh.scale.set(0.105, 0.05, 0.065)
    mesh.rotation.y = index * 1.7
    return { mesh, owner: (index < PATOLLI_PURSE ? 'us' : 'them') as Owner }
  })
  type Trip = { from: Vector3; to: Vector3; start: number }
  const trips = new Map<Mesh, Trip>()
  const placeFor = (owner: Owner, index: number): Vector3 =>
    owner === 'god' ? bowlSpot(index) : purseSpot(owner, index)

  const share = (game: Patolli, start: number | undefined) => {
    const due: Record<Owner, number> = { ...game.purse, god: game.offering }
    const have: Record<Owner, number> = { us: 0, them: 0, god: 0 }
    const loose: (typeof cocoa)[number][] = []
    const place = (bean: (typeof cocoa)[number], owner: Owner) => {
      const to = placeFor(owner, have[owner])
      have[owner] += 1
      bean.owner = owner
      if (start === undefined) bean.mesh.position.copy(to)
      else if (bean.mesh.position.distanceTo(to) > 0.01)
        trips.set(bean.mesh, { from: bean.mesh.position.clone(), to, start })
    }
    for (const bean of cocoa)
      if (have[bean.owner] < due[bean.owner]) place(bean, bean.owner)
      else loose.push(bean)
    for (const owner of ['us', 'them', 'god'] as const)
      while (have[owner] < due[owner]) {
        const bean = loose.pop()
        if (!bean) return
        place(bean, owner)
      }
  }

  const moveCocoa = (now: number) => {
    for (const [mesh, { from, to, start }] of trips) {
      const t = Math.min(1, Math.max(0, (now - start) / STEP_MS))
      mesh.position.lerpVectors(from, to, smooth(t))
      mesh.position.y += Math.sin(Math.PI * t) * 0.5
      if (t >= 1) trips.delete(mesh)
      room.wake()
    }
  }

  let shown: Patolli | undefined
  let goal: Vector3 | undefined

  return {
    show: ({ game, movable, selected, target }) => {
      const before = shown
      shown = game
      if (before !== game) {
        const { last, marks } = game
        const now = performance.now()
        const isPlayed = before !== undefined && !isCalm
        const thrower = last?.side ?? 'us'
        const isThrow = last?.move.kind === 'throw'
        if (isThrow && marks !== undefined && isPlayed) {
          const isTheirs = thrower === 'them'
          if (isTheirs) fling.begin(now)
          const from = isTheirs ? new Vector3(-0.3, 1.2, -2.4) : new Vector3(1.6, 1.4, 4)
          beans.toss(marks, throwSpot(thrower), from, now + (isTheirs ? 90 : 0))
        } else if (marks !== undefined && !beans.isFalling() && !isPlayed)
          beans.lay(marks, throwSpot(thrower))
        if (!before || before.men !== game.men)
          walkers.settle(game.men, before?.men, isPlayed ? now : undefined, last?.side)
        share(game, isPlayed ? now + (isThrow ? 900 : WALK_MS) : undefined)
      }
      const ringUnder = (ring: Mesh, at: Vector3 | undefined) => {
        ring.visible = at !== undefined
        if (at) ring.position.set(at.x, TOP + 0.012, at.z)
      }
      movableRings.forEach((ring, man) =>
        ringUnder(
          ring,
          movable.includes(man) && man !== selected
            ? walkers.standsAt(game.men, 'us', man)
            : undefined,
        ),
      )
      ringUnder(
        chosenRing,
        selected === undefined ? undefined : walkers.standsAt(game.men, 'us', selected),
      )
      goal =
        target === undefined || selected === undefined
          ? undefined
          : spotOf('us', target, selected, patolliHome(game, 'us'))
      ringUnder(targetRing, goal)
      ringUnder(targetDot, goal)
      room.wake()
    },
    pointAt: (x, y) => {
      const place = room.placeAt(x, y, TOP + 0.1)
      return place && walkers.nearest(place, goal)
    },
    setInsets: room.setInsets,
    dispose: room.dispose,
  }
}
