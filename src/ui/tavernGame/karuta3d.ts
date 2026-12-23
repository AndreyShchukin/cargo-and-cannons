import {
  BoxGeometry,
  Euler,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
  type Material,
} from 'three'
import { playKnock } from '../../audio/tableSounds.ts'
import { isHandOver, KARUTA_CARDS, type Karuta } from '../../engine/games/karuta.ts'
import type { Side } from '../../engine/games/side.ts'
import { cardBack, cardFace } from './cardTextures.ts'
import { createFling, createRing, layMat } from './props3d.ts'
import { createRoom, smooth, type RoomOptions, type Stage } from './room3d.ts'
import { CARD_MS, DEAL_MS, SWEEP_MS, TRICK_MS } from './showTimes.ts'

export type KarutaView = {
  game: Karuta
  /** Our cards that may be played now; the rest are dimmed while it is our turn. */
  open: readonly number[]
  isChoosing: boolean
  selected?: number | undefined
}

export type KarutaTable = Stage & {
  show: (view: KarutaView) => void
  /** Our card under this place of the canvas. */
  cardAt: (x: number, y: number) => number | undefined
}

type Pose = { at: Vector3; turn: Quaternion; scale: number }

type Motion = {
  mesh: Mesh
  /** Taken when the motion starts, so one may follow another. */
  from?: Pose
  to: Pose
  start: number
  length: number
  hop: number
  isHeard: boolean
}

const CARD = { width: 0.98, length: 1.47, thick: 0.014 }
const TOP = 0.06
const HAND_Z = 2.55
const FAN = 0.78

const posed = (
  x: number,
  y: number,
  z: number,
  [tilt, spin, lean]: readonly [number, number, number] = [0, 0, 0],
  scale = 1,
): Pose => ({
  at: new Vector3(x, y, z),
  turn: new Quaternion().setFromEuler(new Euler(tilt, spin, lean, 'YXZ')),
  scale,
})

const FACE_DOWN = Math.PI

/** Cards of a hand spread by their number, tilted towards their owner. */
const handPose = (side: Side, index: number, count: number, isChosen = false): Pose => {
  const from = index - (count - 1) / 2
  if (side === 'us')
    return posed(
      from * FAN,
      0.5 + index * 0.03 + (isChosen ? 0.3 : 0) - Math.abs(from) * 0.012,
      HAND_Z + Math.abs(from) * 0.05 - (isChosen ? 0.25 : 0),
      [0.55, -from * 0.035, 0],
    )
  // His cards stand on edge with their backs to us.
  return posed(
    0.2 + from * 0.36,
    0.72 - index * 0.004,
    -2.35 + index * 0.012,
    [-1.25, -from * 0.05, 0],
    0.8,
  )
}

/** The answer lies a little across the card that was led. */
const trickPose = (side: Side): Pose =>
  side === 'us'
    ? posed(0.42, TOP + 0.02, 0.5, [0, -0.12, 0])
    : posed(-0.42, TOP, -0.55, [0, 0.1, 0])

/** Tricks taken lie face down in crossed pairs on the right. */
const pilePose = (side: Side, trick: number, order: number): Pose =>
  posed(
    2.35 + (trick % 2) * 0.12,
    TOP + (2 * trick + order) * 0.02,
    side === 'us' ? 0.95 : -1.2,
    [FACE_DOWN, trick % 2 === 0 ? 0.1 : 1.45, 0],
    0.62,
  )

const DECK = { x: -2.35, z: -0.55 }
const TRUMP = posed(DECK.x, TOP + 0.005, DECK.z + 1.12, [0, 0.06, 0], 0.92)

/** Card play: a fan in our hand, backs in his, and a trick in the middle. */
export const createKarutaTable = (canvas: HTMLCanvasElement, options: RoomOptions): KarutaTable => {
  const { isCalm } = options
  const room = createRoom(canvas, {
    ...options,
    half: { x: 2.95, z: 3 },
    isBusy: () => motions.length > 0 || fling.isOn(),
    onFrame: (now) => {
      fling.onFrame(now)
      move(now)
      return motions[0]?.mesh.position
    },
  })
  const { scene, solid } = room
  layMat(room)
  const fling = createFling(room)
  const box = new BoxGeometry(CARD.width, CARD.thick, CARD.length)
  const edge = solid('#d9c79b', 0.8)
  const back = new MeshStandardMaterial({ map: cardBack(), roughness: 0.65 })
  const cards = new Map<number, Mesh<BoxGeometry, Material[]>>()

  const cardOf = (card: number): Mesh<BoxGeometry, Material[]> => {
    const made = cards.get(card)
    if (made) return made
    const face = new MeshStandardMaterial({ map: cardFace(card), roughness: 0.65 })
    const mesh = new Mesh(box, [edge, edge, face, back, edge, edge])
    mesh.castShadow = true
    mesh.receiveShadow = true
    scene.add(mesh)
    cards.set(card, mesh)
    return mesh
  }
  const dim = (card: number, isDim: boolean) => {
    const face = cardOf(card).material[2]
    if (face instanceof MeshStandardMaterial) face.color.set(isDim ? '#8f8371' : '#ffffff')
  }

  const pack = new Mesh(new BoxGeometry(CARD.width * 0.92, 0.36, CARD.length * 0.92), [
    edge,
    edge,
    back,
    back,
    edge,
    edge,
  ])
  pack.position.set(DECK.x, TOP + 0.18, DECK.z - 0.35)
  pack.rotation.y = 0.04
  pack.castShadow = true
  scene.add(pack)
  const leadRing = createRing(room, 0.12)

  let motions: Motion[] = []
  let shown: Karuta | undefined
  let lifted: number | undefined

  const poseOf = (mesh: Mesh): Pose => ({
    at: mesh.position.clone(),
    turn: mesh.quaternion.clone(),
    scale: mesh.scale.x,
  })
  const put = (mesh: Mesh, { at, turn, scale }: Pose) => {
    mesh.position.copy(at)
    mesh.quaternion.copy(turn)
    mesh.scale.setScalar(scale)
  }
  const send = (
    card: number,
    to: Pose,
    start: number,
    length: number,
    hop: number,
    isHeard = false,
  ) => {
    motions.push({ mesh: cardOf(card), to, start, length, hop, isHeard })
  }

  const move = (now: number) => {
    if (motions.length === 0) return
    room.wake()
    for (const motion of motions) {
      if (now < motion.start) continue
      const { mesh, to, start, length, hop, isHeard } = motion
      const from = (motion.from ??= poseOf(mesh))
      const t = Math.min(1, (now - start) / length)
      const at = smooth(t)
      mesh.position.lerpVectors(from.at, to.at, at)
      mesh.position.y += Math.sin(Math.PI * t) * hop
      mesh.quaternion.slerpQuaternions(from.turn, to.turn, at)
      mesh.scale.setScalar(from.scale + (to.scale - from.scale) * at)
      if (t >= 1 && isHeard) playKnock(0.35)
    }
    motions = motions.filter(({ start, length }) => now < start + length)
  }

  /** Lays the whole table at once, as after a reload. */
  const layOut = (game: Karuta) => {
    motions = []
    for (const [, mesh] of cards) mesh.visible = false
    const lay = (card: number, pose: Pose) => {
      const mesh = cardOf(card)
      mesh.visible = true
      put(mesh, pose)
    }
    lay(game.trump, TRUMP)
    for (const side of ['us', 'them'] as const)
      game.hands[side].forEach((card, index) =>
        lay(card, handPose(side, index, game.hands[side].length)),
      )
    if (game.lead !== undefined) lay(game.lead, trickPose(game.turn === 'us' ? 'them' : 'us'))
    // Which card went to whom no longer shows: only the number of tricks matters.
    const gone = game.played.filter((card) => card !== game.lead)
    gone.forEach((card, index) => {
      const trick = Math.floor(index / 2)
      const isOurs = trick < game.tricks.us
      lay(
        card,
        pilePose(isOurs ? 'us' : 'them', isOurs ? trick : trick - game.tricks.us, index % 2),
      )
    })
  }

  const deal = (game: Karuta, now: number) => {
    layOut(game)
    const from = posed(DECK.x, TOP + 0.4, DECK.z - 0.35, [FACE_DOWN, 0, 0], 0.92)
    let order = 0
    const count = game.hands.us.length
    for (let index = 0; index < count; index++)
      for (const side of ['them', 'us'] as const) {
        const card = game.hands[side][index]
        if (card === undefined) continue
        put(cardOf(card), from)
        send(card, handPose(side, index, count), now + order * DEAL_MS, CARD_MS, 0.5)
        order += 1
      }
    put(cardOf(game.trump), from)
    send(game.trump, TRUMP, now + order * DEAL_MS, CARD_MS, 0.6, true)
  }

  /** One card played, and the trick taken if it was the second. */
  const playOn = (before: Karuta, game: Karuta, now: number) => {
    const { last } = game
    if (last?.move.kind !== 'play') return
    const { side, trick } = last
    if (side === 'them') fling.begin(now)
    send(
      last.move.card,
      trickPose(side),
      now,
      isCalm ? 1 : CARD_MS,
      side === 'us' ? 0.3 : 0.7,
      true,
    )
    game.hands[side].forEach((card, index) =>
      send(card, handPose(side, index, game.hands[side].length), now, isCalm ? 1 : CARD_MS, 0),
    )
    if (!trick) return
    const { winner } = trick
    const start = now + (isCalm ? 0 : CARD_MS) + TRICK_MS
    ;[trick.cards.us, trick.cards.them].forEach((card, order) =>
      send(
        card,
        pilePose(winner, before.tricks[winner], order),
        start,
        isCalm ? 1 : SWEEP_MS,
        0.35,
        order === 1,
      ),
    )
  }

  return {
    show: ({ game, open, isChoosing, selected }) => {
      const before = shown
      shown = game
      const now = performance.now()
      if (before !== game) {
        const kind = game.last?.move.kind
        if (!before) layOut(game)
        else if (kind === 'deal') {
          if (isCalm) layOut(game)
          else deal(game, now)
        } else if (kind === 'play') playOn(before, game, now)
        lifted = undefined
      }
      const count = game.hands.us.length
      game.hands.us.forEach((card, index) => {
        dim(card, isChoosing && !open.includes(card))
        if ((card === selected) !== (card === lifted))
          send(card, handPose('us', index, count, card === selected), now, isCalm ? 1 : 140, 0)
      })
      lifted = selected
      // A gold ring by whoever leads the trick.
      leadRing.visible = game.bids !== undefined && !isHandOver(game) && game.lead === undefined
      leadRing.position.set(-1.35, TOP, game.turn === 'us' ? 1.15 : -1.15)
      room.wake()
    },
    cardAt: (x, y) => {
      if (!shown) return undefined
      const hand = shown.hands.us
      let near: number | undefined
      let nearest = Infinity
      hand.forEach((card, index) => {
        const { at } = handPose('us', index, hand.length)
        const middle = room.screenOf(at)
        const right = room.screenOf(at.clone().add(new Vector3(CARD.width / 2, 0, 0)))
        const top = room.screenOf(at.clone().add(new Vector3(0, 0.4, -CARD.length / 2)))
        const half = right.x - middle.x
        // The left part of a card shows; the last one shows whole.
        const seen = index === hand.length - 1 ? middle.x : middle.x - half * (1 - FAN / CARD.width)
        const far = Math.abs(x - seen)
        if (far > half + 4 || y < top.y - 14 || far >= nearest) return
        near = card
        nearest = far
      })
      return near !== undefined && near < KARUTA_CARDS ? near : undefined
    },
    setInsets: room.setInsets,
    dispose: room.dispose,
  }
}
