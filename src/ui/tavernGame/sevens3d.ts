import {
  BoxGeometry,
  CylinderGeometry,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
} from 'three'
import { playKnock } from '../../audio/tableSounds.ts'
import { SEVENS_COUNTERS } from '../../data/chanceGames.ts'
import { ROOMS, type Sevens } from '../../engine/games/sevens.ts'
import type { Side } from '../../engine/games/side.ts'
import { createDice, DIE_SIZE } from './dice3d.ts'
import { createFling, createRing } from './props3d.ts'
import { createRoom, smooth, type RoomOptions, type Stage } from './room3d.ts'
import { COUNTERS_MS, ROLL_MS } from './showTimes.ts'
import { createTally, roomSpot, SEVENS_SPAN, sevensTexture } from './textures.ts'

export type SevensTable = Stage & { show: (game: Sevens) => void }

/** A counter is in a player's hoard or in a room. */
type Place = Side | number

type Counter = { mesh: Mesh; place: Place; from: Vector3; to: Vector3; start: number }

const TOP = 0.3
const THICK = 0.07
const PILE = 6

/** Where the nth counter of a place lies: piles of six, side by side. */
const slotOf = (place: Place, order: number): Vector3 => {
  const pile = Math.floor(order / PILE)
  const level = (order % PILE) * THICK + THICK / 2
  if (place === 'us') return new Vector3(1 + pile * 0.46, level, 3)
  if (place === 'them') return new Vector3(-1 - pile * 0.46, level, -3)
  const { x, z } = roomSpot(place)
  const spread = place === 7 ? 0.42 : 0.34
  return new Vector3(x + ((pile % 3) - (order >= PILE ? 0.5 : 0)) * spread, TOP + level, z + 0.12)
}

const dieSpot = (side: Side, index: number): Vector3 => {
  const sign = side === 'us' ? 1 : -1
  return new Vector3(sign * (index * 0.72 - 0.85), DIE_SIZE / 2, sign * 3)
}

/** The board of eleven rooms, two dice and everybody's counters. */
export const createSevensTable = (canvas: HTMLCanvasElement, options: RoomOptions): SevensTable => {
  const { isCalm } = options
  const room = createRoom(canvas, {
    ...options,
    half: { x: SEVENS_SPAN / 2, z: 3.1 },
    isBusy: () => dice.isRolling() || fling.isOn() || isCarrying,
    onFrame: (now) => {
      dice.onFrame(now)
      fling.onFrame(now)
      carry(now)
      return dice.isRolling() ? dice.dice[0]?.position : undefined
    },
  })
  const { scene, put, solid } = room
  put(
    new Mesh(new BoxGeometry(SEVENS_SPAN + 0.2, 0.28, SEVENS_SPAN + 0.2), solid('#4b2b15', 0.6)),
    0,
    0.14,
    0,
  )
  const face = new Mesh(
    new PlaneGeometry(SEVENS_SPAN, SEVENS_SPAN),
    new MeshStandardMaterial({ map: sevensTexture(), roughness: 0.6 }),
  )
  face.rotation.x = -Math.PI / 2
  face.position.y = TOP - 0.01
  face.receiveShadow = true
  scene.add(face)
  const dice = createDice(room, 2)
  const fling = createFling(room)
  /** Round the room the dice point to. */
  const mark = createRing(room, 0.5)

  const tallies = ROOMS.map((number) => {
    const tally = createTally()
    const sprite = new Sprite(new SpriteMaterial({ map: tally.texture, depthTest: false }))
    const { x, z } = roomSpot(number)
    sprite.position.set(x + 0.36, TOP + 0.3, z + 0.3)
    sprite.scale.setScalar(0.34)
    sprite.visible = false
    scene.add(sprite)
    return { number, tally, sprite }
  })

  const shape = new CylinderGeometry(0.19, 0.19, THICK - 0.01, 24)
  const brass = solid('#cda04a', 0.35, 0.65)
  const counters: Counter[] = Array.from({ length: 2 * SEVENS_COUNTERS }, (_, index) => ({
    mesh: put(new Mesh(shape, brass), 0, 0, 0),
    place: index < SEVENS_COUNTERS ? 'us' : 'them',
    from: new Vector3(),
    to: new Vector3(),
    start: 0,
  }))
  let isCarrying = false
  let shown: Sevens | undefined
  let written: Sevens | undefined

  /** Moves counters from places that have too many to those that have too few. */
  const share = ({ rooms, counters: hoards }: Sevens, start: number) => {
    const wanted = new Map<Place, number>([
      ['us', hoards.us],
      ['them', hoards.them],
      ...ROOMS.map((number) => [number, rooms[number] ?? 0] as const),
    ])
    const spare: Counter[] = []
    for (const counter of counters) {
      const left = wanted.get(counter.place) ?? 0
      if (left > 0) wanted.set(counter.place, left - 1)
      else spare.push(counter)
    }
    for (const [place, missing] of wanted)
      for (let i = 0; i < missing; i++) {
        const counter = spare.pop()
        if (counter) counter.place = place
      }
    const seen = new Map<Place, number>()
    for (const counter of counters) {
      const order = seen.get(counter.place) ?? 0
      seen.set(counter.place, order + 1)
      counter.from.copy(counter.mesh.position)
      counter.to.copy(slotOf(counter.place, order))
      counter.start = start
    }
    isCarrying = true
  }

  const writeTallies = ({ rooms }: Sevens) => {
    for (const { number, tally, sprite } of tallies) {
      const count = rooms[number] ?? 0
      sprite.visible = count > 1
      if (count > 1) tally.write(String(count))
    }
  }

  const carry = (now: number) => {
    if (!isCarrying) return
    let isDone = true
    for (const { mesh, from, to, start } of counters) {
      const t = start === 0 ? 1 : Math.min(1, Math.max(0, (now - start) / COUNTERS_MS))
      mesh.position.lerpVectors(from, to, smooth(t))
      if (from.distanceTo(to) > 0.5) mesh.position.y += Math.sin(Math.PI * t) * 1.1
      if (t < 1) isDone = false
    }
    if (!isDone) return
    isCarrying = false
    if (shown && written !== shown) {
      if (written) playKnock(0.45)
      written = shown
      writeTallies(shown)
    }
  }

  return {
    show: (game) => {
      const before = shown
      if (before === game) return
      shown = game
      const { last } = game
      const now = performance.now()
      const isRolled = last?.move.kind === 'throw' || last?.move.kind === 'nudge'
      const isPlayed = before !== undefined && !isCalm
      if (game.dice && last && last.move.kind !== 'pass') {
        const { side, move } = last
        if (side === 'them' && isRolled && isPlayed) fling.begin(now)
        const from = side === 'us' ? new Vector3(0.6, 1.5, 4) : new Vector3(-0.3, 1.2, -2.2)
        game.dice.forEach((value, index) => {
          const isThrown = move.kind === 'throw' || (move.kind === 'nudge' && move.die === index)
          if (isPlayed && isThrown) dice.roll(index, value, from, dieSpot(side, index), now)
          else if (!dice.isRolling() || !isPlayed) dice.lay(index, value, dieSpot(side, index))
        })
      }
      const isMoved =
        before === undefined ||
        before.counters.us !== game.counters.us ||
        before.counters.them !== game.counters.them
      if (isMoved) share(game, isPlayed ? now + (isRolled ? ROLL_MS + 40 : 0) : 0)
      const pointed = game.isOpen && game.dice ? game.dice[0] + game.dice[1] : last?.room
      mark.visible = pointed !== undefined && last?.move.kind !== 'pass'
      if (pointed !== undefined) {
        const { x, z } = roomSpot(pointed)
        mark.position.set(x, TOP + 0.012, z)
        mark.scale.setScalar(pointed === 7 ? 1.44 : 1)
      }
      room.wake()
    },
    setInsets: room.setInsets,
    dispose: room.dispose,
  }
}
