import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Path,
  PlaneGeometry,
  Shape,
  ExtrudeGeometry,
  ShapeGeometry,
  SphereGeometry,
  Vector3,
} from 'three'
import { playKnock } from '../../audio/tableSounds.ts'
import { COURSES, SHOTS_EACH, type AimGameId, type Course } from '../../data/aimGames.ts'
import {
  runShot,
  shotsLeft,
  startOf,
  type AimGame,
  type Disc,
  type Run,
  type Shot,
} from '../../engine/games/aimGame.ts'
import type { Side } from '../../engine/games/side.ts'
import { CARRY_MS, FRAMES_PER_MS } from './showTimes.ts'
import { HAND_REST } from './rivalFigure.ts'
import { createRoom, smooth, type RoomOptions, type Stage } from './room3d.ts'
import { clothTexture, gateTexture, shoveTexture } from './textures.ts'

export type AimView = {
  game: AimGame
  /** The player's shot as it is being aimed. */
  aiming?: Shot | undefined
  /** The shot advised in the first match. */
  advice?: Shot | undefined
}

export type AimTable = Stage & { show: (view: AimView) => void }

const TOP = 0.3
const HAND_RETURN_MS = 480
const SIDES = ['us', 'them'] as const

/** A slim arrow one unit long, lying flat and pointing away from the player. */
const arrowShape = () => {
  const shape = new Shape()
  shape.moveTo(-0.05, 0)
  shape.lineTo(-0.05, 0.86)
  shape.lineTo(-0.14, 0.86)
  shape.lineTo(0, 1)
  shape.lineTo(0.14, 0.86)
  shape.lineTo(0.05, 0.86)
  shape.lineTo(0.05, 0)
  const geometry = new ShapeGeometry(shape)
  geometry.rotateX(-Math.PI / 2)
  return geometry
}

/** The board with gates: a wall of round-headed openings. */
const arcadeShape = (course: Course) => {
  const wall = new Shape()
  const { halfWidth, arches } = course
  wall.moveTo(-halfWidth, 0)
  wall.lineTo(halfWidth, 0)
  wall.lineTo(halfWidth, 0.86)
  wall.lineTo(-halfWidth, 0.86)
  for (const { x, half } of arches) {
    const opening = new Path()
    opening.moveTo(x - half, 0.001)
    opening.lineTo(x + half, 0.001)
    opening.lineTo(x + half, 0.24)
    opening.absarc(x, 0.24, half, 0, Math.PI, false)
    wall.holes.push(opening)
  }
  return new ExtrudeGeometry(wall, { depth: 0.12, bevelEnabled: false, curveSegments: 14 })
}

type Film = {
  run: Run
  side: Side
  /** Pieces in the order of the run's pictures: those on the board, then the pushed one. */
  pieces: Mesh[]
  gates: readonly (Side | null)[]
  start: number
  length: number
  knocked: number
}

/** A board on which something is sent sliding or rolling: shovegroat or trou-madame. */
export const createAimTable = (
  canvas: HTMLCanvasElement,
  id: AimGameId,
  options: RoomOptions,
): AimTable => {
  const course: Course = COURSES[id]
  const isCoin = id === 'shoveGroat'
  const halfLength = course.startZ + 0.4
  const room = createRoom(canvas, {
    ...options,
    half: { x: course.halfWidth, z: halfLength },
    isBusy: () => film !== undefined || returning !== undefined,
    onFrame: (now) => {
      runFilm(now)
      moveHand(now)
      return watched
    },
  })
  const { scene, hand, solid, put } = room
  const { isCalm } = options

  // --- The board.
  put(
    new Mesh(
      new BoxGeometry(2 * course.halfWidth + 0.3, 0.26, 2 * halfLength + 0.3),
      solid('#4b2b15', 0.6),
    ),
    0,
    0.13,
    0,
  )
  const face = new Mesh(
    new PlaneGeometry(2 * course.halfWidth, 2 * halfLength),
    new MeshStandardMaterial({
      map: isCoin ? shoveTexture(course.halfWidth, halfLength) : clothTexture(),
      roughness: isCoin ? 0.38 : 0.95,
    }),
  )
  face.rotation.x = -Math.PI / 2
  face.position.y = TOP - 0.01
  face.receiveShadow = true
  scene.add(face)
  if (course.hasRails) {
    const wood = solid('#5d3719', 0.55)
    for (const side of [-1, 1])
      put(
        new Mesh(new BoxGeometry(0.15, 0.2, 2 * halfLength + 0.3), wood),
        side * (course.halfWidth + 0.075),
        TOP + 0.08,
        0,
      )
    put(new Mesh(arcadeShape(course), solid('#8a5c30', 0.6)), 0, TOP, course.archZ - 0.12)
    const numbers = new Mesh(
      new PlaneGeometry(2 * course.halfWidth, 0.36),
      new MeshStandardMaterial({
        map: gateTexture(2 * course.halfWidth, course.arches),
        roughness: 0.7,
      }),
    )
    // Tilted back a little, so the numbers face the player's eyes.
    numbers.rotation.x = -0.75
    numbers.position.set(0, TOP + 0.98, course.archZ - 0.13)
    scene.add(numbers)
  }

  // --- Coins or balls.
  const shape = isCoin
    ? new CylinderGeometry(course.radius, course.radius, 0.07, 36)
    : new SphereGeometry(course.radius, 24, 18)
  const lift = isCoin ? 0.035 : course.radius
  const material = isCoin
    ? { us: solid('#cfcdc0', 0.3, 0.7), them: solid('#7a4526', 0.42, 0.6) }
    : { us: solid('#efe2c0', 0.35), them: solid('#4a2413', 0.35) }
  const pieces = new Group()
  scene.add(pieces)
  const laid = (side: Side, x: number, y: number, z: number): Mesh =>
    put(new Mesh(shape, material[side]), x, y, z, pieces)

  const laidOnBoard = ({ side, x, z }: Disc): Mesh => laid(side, x, TOP + lift, z)

  const waitingSpot = (side: Side, index: number): Vector3 => {
    // Balls of ours wait before the board: it is too wide for them to be seen beside it.
    if (!isCoin && side === 'us') return new Vector3(1 + index * 0.36, lift, halfLength + 0.45)
    const sign = side === 'us' ? 1 : -1
    const gap = isCoin ? 0.6 : 0.36
    return new Vector3(sign * (course.halfWidth + 0.62), lift, sign * (2.3 - index * gap))
  }

  // --- The arrow of the shot being aimed, and the pale one of advice.
  const arrow = (color: string, opacity: number) => {
    const mesh = new Mesh(
      arrowShape(),
      new MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, fog: false }),
    )
    mesh.position.set(0, TOP + 0.02, startOf(id, 'us').z)
    mesh.visible = false
    scene.add(mesh)
    return mesh
  }
  const adviceArrow = arrow('#f0c35a', 0.6)
  const aimArrow = arrow('#fff3d0', 0.92)
  const point = (mesh: Mesh, shot: Shot | undefined) => {
    mesh.visible = shot !== undefined
    if (!shot) return
    mesh.rotation.y = -shot.aim
    mesh.scale.set(1, 1, Math.max(0.05, shot.power * 4))
  }

  // --- State of the picture.
  let shown: AimView | undefined
  let film: Film | undefined
  let returning: { from: Vector3; start: number } | undefined
  let watched: Vector3 | undefined
  let nextOne: Mesh | undefined

  /** Everything where it lies between shots. */
  const lay = (game: AimGame) => {
    pieces.clear()
    nextOne = undefined
    game.discs.forEach(laidOnBoard)
    layGates(game.gates)
    for (const side of SIDES) {
      const left = shotsLeft(game, side)
      for (let i = 0; i < left; i++) {
        if (side === 'us' && i === left - 1 && game.turn === 'us') {
          nextOne = laid('us', 0, TOP + lift, startOf(id, 'us').z)
        } else {
          const { x, y, z } = waitingSpot(side, i)
          laid(side, x, y, z)
        }
      }
    }
  }

  const layGates = (gates: readonly (Side | null)[]) => {
    for (const [index, owner] of gates.entries()) {
      const arch = course.arches[index]
      if (owner && arch) laid(owner, arch.x, TOP + lift, course.archZ - 0.04)
    }
  }

  /** Lays the board as it was before the last shot and starts showing the shot. */
  const startFilm = (game: AimGame) => {
    const { last } = game
    if (!last || isCalm) {
      lay(game)
      if (last) playKnock(0.6)
      return
    }
    const run = runShot(id, last, last.side, last.shot, true)
    pieces.clear()
    nextOne = undefined
    const onBoard = last.discs.map(laidOnBoard)
    layGates(last.gates)
    for (const side of SIDES)
      for (let i = 0; i < shotsLeft(game, side); i++) {
        const { x, y, z } = waitingSpot(side, i)
        laid(side, x, y, z)
      }
    const isTheirs = last.side === 'them'
    const from = isTheirs
      ? waitingSpot('them', Math.min(SHOTS_EACH - 1, shotsLeft(game, 'them')))
      : new Vector3(0, TOP + lift, startOf(id, 'us').z)
    film = {
      run,
      side: last.side,
      pieces: [...onBoard, laid(last.side, from.x, from.y, from.z)],
      gates: last.gates,
      start: performance.now() + (isTheirs ? CARRY_MS : 0),
      length: run.frames.length / FRAMES_PER_MS,
      knocked: 0,
    }
  }

  const carry = ({ start, pieces: moving }: Film, now: number) => {
    const pushed = moving.at(-1)
    if (!pushed) return
    const t = smooth(Math.max(0, Math.min(1, 1 - (start - now) / CARRY_MS)))
    const from = waitingSpot('them', shown ? shotsLeft(shown.game, 'them') : 0)
    const to = new Vector3(0, TOP + lift, startOf(id, 'them').z)
    pushed.position.lerpVectors(from, to, t)
    pushed.position.y += Math.sin(Math.PI * t) * 0.7
    hand.copy(pushed.position).add(new Vector3(0, 0.45, -0.42))
  }

  const runFilm = (now: number) => {
    if (!film || !shown) return
    const { run, start, length, pieces: moving, side } = film
    watched = moving.at(-1)?.position
    if (now < start) {
      carry(film, now)
      return
    }
    if (side === 'them' && !returning) returning = { from: hand.clone(), start: now }
    const at = Math.min(run.frames.length - 1, Math.floor((now - start) * FRAMES_PER_MS))
    const frame = run.frames[at] ?? []
    const before = run.frames[Math.max(0, at - 1)] ?? []
    for (const [index, piece] of moving.entries()) {
      const place = frame[index]
      if (!place) continue
      if (place.isGone) {
        // A coin drops off the edge; a ball stays in its gate.
        if (isCoin) piece.position.y = Math.max(-0.1, piece.position.y - 0.05)
        else if (place.z < 0) piece.position.set(place.x, TOP + lift, course.archZ - 0.04)
        else piece.visible = false
        continue
      }
      const dx = place.x - (before[index]?.x ?? place.x)
      const dz = place.z - (before[index]?.z ?? place.z)
      piece.position.set(place.x, TOP + lift, place.z)
      if (!isCoin) {
        piece.rotation.x += dz / course.radius
        piece.rotation.z -= dx / course.radius
      }
    }
    while ((run.knocks[film.knocked] ?? Infinity) <= at) {
      playKnock(0.5)
      film.knocked += 1
    }
    if (now < start + length) return
    film = undefined
    watched = undefined
    lay(shown.game)
    room.wake()
  }

  const moveHand = (now: number) => {
    if (!returning) return
    const t = smooth(Math.min(1, (now - returning.start) / HAND_RETURN_MS))
    hand.lerpVectors(returning.from, HAND_REST, t)
    hand.y += Math.sin(Math.PI * t) * 0.4
    if (t >= 1) returning = undefined
  }

  return {
    show: (view) => {
      const isNewShot = shown !== undefined && shown.game !== view.game
      const isFirst = shown === undefined
      shown = view
      if (isFirst) lay(view.game)
      else if (isNewShot) startFilm(view.game)
      point(aimArrow, view.aiming)
      point(adviceArrow, view.advice)
      // The coin is drawn back with the finger.
      if (nextOne) {
        const { aim, power } = view.aiming ?? { aim: 0, power: 0 }
        nextOne.position.x = -Math.sin(aim) * power * 0.35
        nextOne.position.z = startOf(id, 'us').z + Math.cos(aim) * power * 0.35
      }
      room.wake()
    },
    setInsets: room.setInsets,
    dispose: room.dispose,
  }
}
