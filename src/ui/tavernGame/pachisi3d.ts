import { Mesh, MeshStandardMaterial, PlaneGeometry, Vector3 } from 'three'
import { PACHISI_MEN } from '../../data/raceAndSowing.ts'
import { HOME, pachisiSquare, WAITING, type Pachisi } from '../../engine/games/pachisi.ts'
import type { Side } from '../../engine/games/side.ts'
import { createCowries } from './cowries3d.ts'
import { manShape } from './men3d.ts'
import { createFling, createRing } from './props3d.ts'
import { createRoom, type RoomOptions, type Stage } from './room3d.ts'
import { PACHISI_SPAN, PACHISI_STEP, pachisiTexture } from './textures.ts'
import { createWalkers } from './walkers3d.ts'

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
    isBusy: () => walkers.isOn() || shells.isFalling() || fling.isOn(),
    onFrame: (now) => {
      shells.onFrame(now)
      fling.onFrame(now)
      walkers.onFrame(now)
      return shells.isFalling() ? shells.watched() : walkers.watched()
    },
  })
  const { solid, scene } = room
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
  const walkers = createWalkers(room, {
    count: PACHISI_MEN,
    shape: manShape(),
    looks: { us: solid('#ead8ae', 0.42), them: solid('#4b2416', 0.4) },
    scale: SCALE,
    waiting: WAITING,
    home: HOME,
    spotOf,
  })
  const movableRings = Array.from({ length: PACHISI_MEN }, () => createRing(room, 0.25, '#b7c46a'))
  const chosenRing = createRing(room, 0.25)
  const targetRing = createRing(room, 0.22)
  const targetDot = createRing(room, 0.05)

  let shown: Pachisi | undefined
  let goal: Vector3 | undefined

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
        if (!before || before.men !== game.men)
          walkers.settle(game.men, before?.men, isPlayed ? now : undefined, last?.side)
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
          : spotOf('us', target, selected, game.men.us.filter((step) => step === HOME).length, 1)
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
