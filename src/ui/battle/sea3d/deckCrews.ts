import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three'
import { DECK_COLS, DECK_ROWS, OUR_COLS, type Rank, type Role } from '../../../data/deckBattle.ts'
import type { DeckBattle, PropKind, Square } from '../../../engine/deckBattle.ts'
import { foeShip, type LiveBattle, type Vessel } from '../../../engine/liveBattle.ts'
import type { DeckView } from '../deckView.ts'
import type { Puffs, Rgb } from './puffs.ts'
import type { DeckPlan } from './shipModel.ts'

/**
 * The men fighting on the decks while the ships are lashed together, one
 * figure for every man on the deck board, standing on his square: ours in
 * slate coats and black hats, theirs in brick. They walk square to square,
 * cut, fire their pistols and fall as the deck battle says, and the barrels,
 * sacks and crates of the board stand on the planks among them. The figures
 * only show what the battle already decided.
 */
export type DeckCrews = {
  group: Group
  update: (frame: CrewFrame) => void
  /** The square of the board under this screen point (CSS pixels), if any. */
  pickSquare: (x: number, y: number) => Square | undefined
  /** The board's squares on the screen, as of the last update. */
  readonly squares: readonly SquareMark[]
  /** The men on the screen, as of the last update. */
  readonly men: readonly ManMark[]
  dispose: () => void
}

export type CrewFrame = {
  battle: LiveBattle
  /** What the board wants marked on the decks: placed men, walks, targets. */
  view?: DeckView | undefined
  /** Deck heights by ship: ours first, then the foe's ships in order. */
  decks: readonly number[]
  /** The open waist of each ship's deck, in the same order. */
  plans: readonly DeckPlan[]
  smoke: Puffs
  glow: Puffs
  project: (x: number, up: number, y: number) => { x: number; y: number }
}

type Side = 'us' | 'them'

/** A man as the overlay marks him: where on the screen, his health, whether it is his turn. */
export type ManMark = {
  sx: number
  sy: number
  side: Side
  health: number
  loaded: boolean
  active: boolean
  role: Role
  /** Men left in his band. */
  men: number
  /** How seasoned the band is. */
  rank: Rank
  /** His nerve: shaken, bold, running, or steady (undefined). */
  heart?: 'shaken' | 'bold' | 'running' | undefined
}

/** A square as the overlay draws it: its four corners on the screen, and its centre. */
export type SquareMark = { at: Square; corners: { x: number; y: number }[]; centre: { x: number; y: number } }

/** Most men on the board at once, both sides, with room for the fallen still lying there. */
const SLOTS = 72
/** How tall a man stands, in sea yards: taller than life, so he reads at this distance. */
const HEIGHT = 4.2
/** Seconds a fallen man lies on deck before he is carried off. */
const LIES = 4
/** How fast a man crosses the deck, yards a second. */
const WALK = 14
/** How long a cut or a shot shows. */
const ACTION_SECONDS = 0.6

/**
 * How each crew dresses: ours in slate coats, dark breeches and black hats;
 * theirs in brick jackets, loose pale trousers and pale head-cloths. Every
 * third man wears his own colour of coat, so a crowd is not all one block.
 */
const DRESS = {
  us: {
    coats: [new Color('#3d4a50'), new Color('#3d4a50'), new Color('#4d5a4a')],
    breeches: new Color('#2a2622'),
    belt: new Color('#b08a3e'),
    hat: new Color('#1f1c1a'),
  },
  them: {
    coats: [new Color('#8a3a1e'), new Color('#8a3a1e'), new Color('#6e4a2a')],
    breeches: new Color('#d9cfb8'),
    belt: new Color('#3a2418'),
    hat: new Color('#e6dcc4'),
  },
} as const
const SKIN_TONE = new Color('#c4936a')
const SKIN = [SKIN_TONE, new Color('#a87650'), new Color('#d6a77e')]
const STEEL = new Color('#d4d2ca')
const BRASS = new Color('#b8933f')
const STOCK = new Color('#5a3a1c')
const BOOT = new Color('#1c1814')

/** What a man is doing, for how he holds himself. */
type Pose = 'fight' | 'musket' | 'stand' | 'down'

const SMOKE: Rgb = [0.92, 0.9, 0.85]
const FIRE: Rgb = [1, 0.75, 0.38]
const SPARK: Rgb = [1, 0.92, 0.7]

/** The axis a chest belt slants about: straight out of the chest. */
const FORWARD = new Vector3(0, 0, 1)
const CAPTAIN_COAT = new Color('#23283a')
/** Gunners are the big men of a crew; the rest are of a size. */
const ROLE_SIZE: Record<Role, number> = { sailor: 1, boarder: 1, musketeer: 1, gunner: 1.1 }
const WOOD = new Color('#7a5230')
const HOOP = new Color('#2e2216')
const SACKCLOTH = new Color('#cdb98e')
const CRATE = new Color('#a07a4a')
const MAST_BASE = new Color('#4a3019')

type Figure = {
  id: number
  side: Side
  /** What he is aboard: it shows in what he carries and how big he is. */
  role: Role
  slot: number
  phase: number
  x: number
  y: number
  /** Squares still to walk through, as sea points. */
  path: { x: number; y: number }[]
  /** When he fell, or undefined while he fights. */
  fell?: number
  /** Which way he faces, radians in the sea plane. */
  facing: number
  /** How far his legs have walked, for the swing of his stride. */
  stride: number
  /** How fast he is moving now, 0 standing to 1 running. */
  pace: number
  /** Thrown back by a gunner's blow: he stands until then, then slides back still facing the foe. */
  shoved?: number | undefined
  /** A cut or a shot under way: when, and at which sea point. */
  action?: { kind: 'strike' | 'shoot'; at: number; x: number; y: number } | undefined
}

const hash = (n: number): number => {
  const h = Math.sin(n * 78.233) * 43758.5453
  return h - Math.floor(h)
}

/** The wall clock in seconds: the sea battle's own clock stands still while the decks are fought over. */
const clock = (): number => performance.now() / 1000

/** A frame's step for walking, in seconds. */
const STEP = 1 / 60

export const createDeckCrews = (): DeckCrews => {
  const group = new Group()
  // Three shapes make every part: cylinders for legs, arms, body, hats and barrels; spheres for heads and sacks; boxes for steel and wood.
  const cylinderGeometry = new CylinderGeometry(1, 1, 1, 10)
  const sphereGeometry = new SphereGeometry(1, 10, 8)
  const boxGeometry = new BoxGeometry(1, 1, 1)
  const material = new MeshLambertMaterial()
  const cylinders = new InstancedMesh(cylinderGeometry, material, SLOTS * 9 + 40)
  const spheres = new InstancedMesh(sphereGeometry, material, SLOTS * 3 + 30)
  const boxes = new InstancedMesh(boxGeometry, material, SLOTS * 6 + 30)
  const meshes = [cylinders, spheres, boxes]
  for (const mesh of meshes) {
    mesh.frustumCulled = false
    mesh.count = 0
    group.add(mesh)
  }
  const counts = { cylinders: 0, spheres: 0, boxes: 0 }

  let figures = new Map<number, Figure>()
  let fightKey: string | undefined
  let seenEvents: DeckBattle['events'] | undefined
  let squares: SquareMark[] = []
  let men: ManMark[] = []
  /** Our captain, aft of his men at the break of the quarterdeck, pistols in his belt. */
  let captain: Figure | undefined

  const update = ({ battle, view, decks, plans, smoke, glow, project }: CrewFrame) => {
    const deck = battle.grapple
    const time = clock()
    counts.cylinders = 0
    counts.spheres = 0
    counts.boxes = 0
    squares = []
    men = []
    if (!deck) {
      fightKey = undefined
      figures = new Map()
      for (const mesh of meshes) mesh.count = 0
      return
    }
    const them = foeShip(battle, deck.with)
    const ourPlan = plans[0]
    const theirPlan = plans[deck.with + 1]
    if (!ourPlan || !theirPlan) return
    const board = boardGeometry(battle.us, them, ourPlan, theirPlan)
    const floorOf = (at: Square) =>
      (at.col < OUR_COLS ? (decks[0] ?? 3) : (decks[deck.with + 1] ?? 3)) + 0.65
    const key = `${deck.by}:${deck.with}:${deck.mustered.us}:${deck.mustered.them}`
    if (key !== fightKey) {
      fightKey = key
      figures = new Map()
      seenEvents = deck.events
      captain = undefined
    }
    const post = board.point(OUR_COLS / 2, DECK_ROWS + 0.35, true)
    if (!captain) {
      captain = {
        id: 0,
        side: 'us',
        role: 'sailor',
        slot: 7,
        phase: 0,
        x: post.x,
        y: post.y,
        path: [],
        facing: board.across,
        stride: 0,
        pace: 0,
      }
    }
    const chief = captain

    // What just happened: walks to follow, cuts and shots to show, men falling.
    if (deck.events !== seenEvents) {
      seenEvents = deck.events
      let struckAt = time
      for (const event of deck.events) {
        if (event.kind === 'move') {
          const f = figures.get(event.id)
          if (f) f.path = event.path.map((at) => board.centre(at))
        } else if (event.kind === 'strike' || event.kind === 'shoot') {
          const f = figures.get(event.id)
          const target = figures.get(event.target)
          // A cut comes after the walk up to the foe; a blow struck back comes after the cut.
          const wait = (f ? pathSeconds(f) : 0) + (event.kind === 'strike' && event.back ? ACTION_SECONDS * 0.8 : 0)
          if (f && target) f.action = { kind: event.kind, at: time + wait, x: target.x, y: target.y }
          struckAt = time + wait
        } else if (event.kind === 'shove') {
          const f = figures.get(event.id)
          if (f) f.shoved = struckAt + ACTION_SECONDS * 0.5
        } else if (event.kind === 'captain') {
          const target = figures.get(event.target)
          if (target) chief.action = { kind: 'shoot', at: time, x: target.x, y: target.y }
        } else if (event.kind === 'fall') {
          const f = figures.get(event.id)
          let late = 0
          for (const g of figures.values()) late = Math.max(late, pathSeconds(g))
          if (f) f.fell = time + late + ACTION_SECONDS * 0.6
        }
      }
    }

    // How far a band's men stand from its foremost: about a third of a square amidships.
    const corner = board.corners({ col: 2, row: Math.floor(DECK_ROWS / 2) })
    const band =
      corner.length >= 3
        ? 0.3 * Math.min(Math.hypot(corner[1]!.x - corner[0]!.x, corner[1]!.y - corner[0]!.y), Math.hypot(corner[2]!.x - corner[1]!.x, corner[2]!.y - corner[1]!.y))
        : 1
    // Men on the board: new ones come up where they stand, the rest keep their places.
    const shown = [
      ...deck.fighters.map((f) => ({
        id: f.id,
        side: f.side,
        at: f.at,
        health: f.hp / f.maxHp,
        loaded: f.loaded,
        role: f.role,
        men: f.men,
        rank: f.rank,
        heart: f.fleeing ? ('running' as const) : f.heart,
      })),
      ...(deck.phase === 'deploy' && view
        ? view.placed.map((at, i) => ({
            id: -1 - i,
            side: 'us' as const,
            at,
            health: 1,
            loaded: true,
            role: battle.grapple?.ourBands[i]?.role ?? ('sailor' as const),
            men: battle.grapple?.ourBands[i]?.men ?? 1,
            rank: battle.grapple?.ourBands[i]?.rank ?? ('novice' as const),
            heart: undefined,
          }))
        : []),
    ]
    const present = new Set(shown.map((m) => m.id))
    for (const [id, f] of figures) {
      if (present.has(id)) continue
      if (id < 0) figures.delete(id)
      else if (f.fell === undefined) f.fell = time
      else if (time - f.fell > LIES + 1) figures.delete(id)
    }
    for (const man of shown) {
      if (figures.has(man.id)) continue
      const at = board.centre(man.at)
      figures.set(man.id, {
        id: man.id,
        side: man.side,
        role: man.role,
        slot: Math.abs(man.id),
        phase: hash(man.id * 3.1) * Math.PI * 2,
        x: at.x,
        y: at.y,
        path: [],
        facing: board.across + (man.side === 'us' ? 0 : Math.PI),
        stride: 0,
        pace: 0,
      })
    }

    const standing = [...figures.values()].filter((f) => f.fell === undefined)
    for (const man of shown) {
      const f = figures.get(man.id)
      if (!f) continue
      // While the ships are still hauled together the men stand on their squares, not walk there.
      if (deck.phase === 'deploy') {
        const home = board.centre(man.at)
        f.x = home.x
        f.y = home.y
        f.path = []
      }
      walk(f, board.centre(man.at))
      const acting = f.action && time >= f.action.at && time - f.action.at < ACTION_SECONDS ? f.action : undefined
      // Face the foe he is fighting, or else the nearest one.
      if (acting) f.facing = Math.atan2(acting.y - f.y, acting.x - f.x)
      else if (f.path.length === 0) {
        let best = Number.POSITIVE_INFINITY
        for (const foe of standing) {
          if (foe.side === f.side) continue
          const d = Math.hypot(foe.x - f.x, foe.y - f.y)
          if (d < best) {
            best = d
            f.facing = Math.atan2(foe.y - f.y, foe.x - f.x)
          }
        }
      }
      const pose: Pose = acting?.kind === 'shoot' ? 'musket' : acting ? 'fight' : 'stand'
      const floor = floorOf(man.at)
      place(f, floor, time, pose)
      // A band shows as up to three men: the foremost, and two at his shoulders a pace behind.
      for (let k = 1; k <= Math.min(2, man.men - 1); k++) {
        const side = k === 1 ? 1 : -1
        const ox = -Math.cos(f.facing) * band * 1.1 + -Math.sin(f.facing) * side * band * 0.6
        const oy = -Math.sin(f.facing) * band * 1.1 + Math.cos(f.facing) * side * band * 0.6
        place({ ...f, x: f.x + ox, y: f.y + oy, slot: f.slot + k, phase: f.phase + k * 1.7, action: undefined }, floor, time, pose)
      }
      if (acting) {
        const age = (time - acting.at) / ACTION_SECONDS
        if (acting.kind === 'shoot') {
          const mx = f.x + Math.cos(f.facing) * 2.4
          const my = f.y + Math.sin(f.facing) * 2.4
          smoke.push(mx, floor + 2.6 + age * 1.5, my, 0.8 + age * 2, SMOKE, 0.7 * (1 - age))
          if (age < 0.3) glow.push(mx, floor + 2.6, my, 1, FIRE, 1 - age * 3)
        } else if (age > 0.3 && age < 0.55) {
          glow.push((f.x + acting.x) / 2, floor + 2.4, (f.y + acting.y) / 2, 0.8, SPARK, 0.9)
        }
      }
      const screen = project(f.x, floor + HEIGHT * 1.05, f.y)
      men.push({
        sx: screen.x,
        sy: screen.y,
        side: man.side,
        health: man.health,
        loaded: man.loaded,
        active: view?.active === man.id,
        role: man.role,
        men: man.men,
        rank: man.rank,
        heart: man.heart,
      })
    }
    // The captain watches the fight from aft, and fires when told.
    {
      const floor = (decks[0] ?? 3) + 0.65
      walk(chief, post)
      const acting = chief.action && time >= chief.action.at && time - chief.action.at < ACTION_SECONDS ? chief.action : undefined
      chief.facing = acting ? Math.atan2(acting.y - chief.y, acting.x - chief.x) : board.across
      place(chief, floor, time, acting ? 'musket' : 'stand')
      if (acting) {
        const age = (time - acting.at) / ACTION_SECONDS
        const mx = chief.x + Math.cos(chief.facing) * 2.4
        const my = chief.y + Math.sin(chief.facing) * 2.4
        smoke.push(mx, floor + 2.6 + age * 1.5, my, 0.9 + age * 2.2, SMOKE, 0.75 * (1 - age))
        if (age < 0.3) glow.push(mx, floor + 2.6, my, 1.1, FIRE, 1 - age * 3)
      }
    }

    // The fallen finish their last step, fall where they stand, and are carried below.
    for (const f of figures.values()) {
      if (f.fell === undefined || present.has(f.id)) continue
      walk(f, f.path[f.path.length - 1] ?? { x: f.x, y: f.y })
      const at = board.toSquare(f.x, f.y)
      place(f, at ? floorOf(at) : (decks[0] ?? 3) + 0.4, time, time < f.fell ? 'stand' : 'down')
    }

    // Barrels, sacks, crates and the mast bitts, where the board has them.
    for (const prop of deck.props) {
      const at = board.centre(prop.at)
      placeProp(prop.kind, at.x, floorOf(prop.at), at.y, board.across, prop.at.col * 7 + prop.at.row)
    }

    // The board's squares on the screen, for the overlay to mark and for taps to find.
    for (let col = 0; col < DECK_COLS; col++) {
      for (let row = 0; row < DECK_ROWS; row++) {
        const at = { col, row }
        const up = floorOf(at)
        const corners = board.corners(at).map((c) => project(c.x, up, c.y))
        const c = board.centre(at)
        squares.push({ at, corners, centre: project(c.x, up, c.y) })
      }
    }

    cylinders.count = counts.cylinders
    spheres.count = counts.spheres
    boxes.count = counts.boxes
    for (const mesh of meshes) {
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  }

  /** Seconds a man still needs to finish his walk. */
  const pathSeconds = (f: Figure): number => {
    let total = 0
    let from = { x: f.x, y: f.y }
    for (const p of f.path) {
      total += Math.hypot(p.x - from.x, p.y - from.y) / WALK
      from = p
    }
    return total
  }

  /** One frame of a man's walk: on along his path, or settling onto his own square. */
  const walk = (f: Figure, home: { x: number; y: number }) => {
    if (f.shoved !== undefined && clock() < f.shoved) return
    const next = f.path[0] ?? home
    const dx = next.x - f.x
    const dy = next.y - f.y
    const d = Math.hypot(dx, dy)
    const step = WALK * STEP
    if (d <= step) {
      f.x = next.x
      f.y = next.y
      if (f.path.length > 0) f.path.shift()
    } else {
      f.x += (dx / d) * step
      f.y += (dy / d) * step
      if (f.shoved === undefined) f.facing = Math.atan2(dy, dx)
    }
    if (d <= step && f.path.length === 0) f.shoved = undefined
    const moving = d > 0.05 ? 1 : 0
    f.stride += moving * step * 1.2
    f.pace += (moving - f.pace) * 0.2
  }

  const root = new Matrix4()
  const frame = new Matrix4()
  const part = new Matrix4()
  const turn = new Quaternion()
  const euler = new Euler(0, 0, 0, 'YXZ')
  const at = new Vector3()
  const size = new Vector3()
  const NO_TURN = new Quaternion()

  /** One part into the buffers: `local` placed on the man's frame, `shape` stretched to size. */
  const slantTurn = new Quaternion()
  const put = (
    mesh: 'cylinders' | 'spheres' | 'boxes',
    base: Matrix4,
    offset: readonly [number, number, number],
    scale: readonly [number, number, number],
    color: Color,
    /** A slant across the chest, radians, for belts worn over one shoulder. */
    slant = 0,
  ) => {
    const target = mesh === 'cylinders' ? cylinders : mesh === 'spheres' ? spheres : boxes
    const n = counts[mesh]
    if (n >= target.instanceMatrix.count) return
    if (slant !== 0) slantTurn.setFromAxisAngle(FORWARD, slant)
    part.compose(at.set(...offset), slant !== 0 ? slantTurn : NO_TURN, size.set(...scale))
    part.premultiply(base)
    target.setMatrixAt(n, part)
    target.setColorAt(n, color)
    counts[mesh] = n + 1
  }

  /** A limb hung from a joint: turned forward by `swing` (radians), `side` out from the body. */
  const limb = (base: Matrix4, joint: readonly [number, number, number], swing: number, side: number) => {
    euler.set(-swing, 0, side)
    turn.setFromEuler(euler)
    frame.compose(at.set(...joint), turn, size.set(1, 1, 1))
    return frame.clone().premultiply(base)
  }

  /**
   * Lays one man into the buffers: legs that stride as he runs, a body with a
   * belt, arms that swing a cutlass or level a musket, a head and a hat. A man
   * who falls goes over backwards from his heels and is carried off later.
   */
  const place = (figure: Figure, deck: number, time: number, pose: Pose) => {
    if (Number.isNaN(figure.x)) return
    const yaw = Math.atan2(Math.cos(figure.facing), Math.sin(figure.facing))
    const down = figure.fell === undefined ? 0 : Math.min(1, (time - figure.fell) / 0.45)
    const gone =
      figure.fell === undefined ? 0 : Math.max(0, Math.min(1, (time - figure.fell - LIES) / 1))
    const tilt = (down * Math.PI) / 2
    const bob = pose === 'down' ? 0 : Math.abs(Math.sin(time * 6 + figure.phase)) * 0.12 + figure.pace * 0.15
    const k = (HEIGHT / 4.7) * Math.max(0.01, 1 - gone) * (figure.id === 0 ? 1.12 : ROLE_SIZE[figure.role])
    euler.set(-tilt, yaw, 0)
    turn.setFromEuler(euler)
    root.compose(at.set(figure.x, deck + bob - gone * 1.5, figure.y), turn, size.set(k, k, k))

    const dress = DRESS[figure.side]
    // The captain stands out: a long dark coat with a gilt sash.
    const coat = figure.id === 0 ? CAPTAIN_COAT : (dress.coats[figure.slot % 3] ?? dress.coats[0])
    const skin = SKIN[figure.slot % 3] ?? SKIN_TONE

    // Legs: a stride when he runs, a fighting stance at the front.
    const walk = pose === 'down' ? 0 : Math.sin(figure.stride) * 0.7 * figure.pace
    const stance = pose === 'fight' ? 0.35 : 0
    for (const [x, swing] of [
      [-0.32, walk + stance],
      [0.32, -walk - stance * 0.6],
    ] as const) {
      const hip = limb(root, [x, 2.05, 0], swing, 0)
      put('cylinders', hip, [0, -0.9, 0], [0.24, 1.8, 0.24], dress.breeches)
      put('cylinders', hip, [0, -1.92, 0.08], [0.27, 0.32, 0.3], BOOT)
    }

    // Body, belt and head.
    const lean = pose === 'fight' ? 0.18 : pose === 'musket' ? 0.08 : 0
    euler.set(lean, 0, 0)
    turn.setFromEuler(euler)
    frame.compose(at.set(0, 2.0, 0), turn, size.set(1, 1, 1))
    const chest = frame.clone().premultiply(root)
    const broad = figure.role === 'gunner' ? 1.25 : 1
    put('cylinders', chest, [0, 0.85, 0], [0.62 * broad, 1.7, 0.46 * broad], coat)
    put('cylinders', chest, [0, 0.12, 0], [0.66 * broad, 0.24, 0.5 * broad], figure.id === 0 ? BRASS : dress.belt)
    if (figure.role === 'boarder') {
      // A crossbelt over the coat, with a dirk at the hip.
      put('boxes', chest, [0, 0.95, 0.25], [0.16, 2.0, 0.06], BRASS, 0.7)
      put('boxes', chest, [-0.45, 0.0, 0.2], [0.08, 0.7, 0.1], STEEL)
    } else if (figure.role === 'musketeer') {
      // A bandolier of powder charges.
      put('boxes', chest, [0, 0.95, 0.25], [0.14, 2.0, 0.06], dress.belt, -0.7)
    }
    put('spheres', chest, [0, 2.1, 0.05], [0.44, 0.48, 0.44], skin)
    if (figure.side === 'us') {
      // A broad-brimmed hat.
      put('cylinders', chest, [0, 2.45, 0.05], [0.82, 0.08, 0.82], dress.hat)
      put('cylinders', chest, [0, 2.66, 0.05], [0.42, 0.4, 0.42], dress.hat)
    } else {
      // A head-cloth wound round, its tail hanging behind.
      put('spheres', chest, [0, 2.3, 0.02], [0.5, 0.32, 0.5], dress.hat)
      put('boxes', chest, [0, 2.05, -0.48], [0.18, 0.5, 0.08], dress.hat)
    }

    // Arms: a cutlass hacking at the front, a musket levelled to fire, a blade held ready behind.
    const hack = Math.sin(time * 9 + figure.phase)
    const right =
      pose === 'fight' ? 1.7 + hack * 1.1 : pose === 'musket' ? 1.45 : pose === 'down' ? 0.2 : 0.9
    const left = pose === 'musket' ? 1.35 : pose === 'fight' ? 0.6 + hack * 0.2 : 0.25
    const shoulderR = limb(chest, [0.74, 1.55, 0], right, 0.12)
    const shoulderL = limb(chest, [-0.74, 1.55, 0], left, -0.12)
    put('cylinders', shoulderR, [0, -0.72, 0], [0.19, 1.45, 0.19], coat)
    put('cylinders', shoulderL, [0, -0.72, 0], [0.19, 1.45, 0.19], coat)
    put('spheres', shoulderR, [0, -1.5, 0], [0.2, 0.2, 0.2], skin)
    put('spheres', shoulderL, [0, -1.5, 0], [0.2, 0.2, 0.2], skin)
    if (pose === 'musket') {
      // The musket laid along the arms, stock at the shoulder, muzzle at the enemy.
      put('boxes', chest, [0.35, 1.45, 1.3], [0.16, 0.2, 2.6], STOCK)
      put('boxes', chest, [0.35, 1.52, 2.9], [0.1, 0.1, 1.2], STEEL)
    } else if (pose === 'down') {
      // Nothing in hand.
    } else if (figure.role === 'musketeer' && pose === 'stand') {
      // The long gun shouldered, muzzle up behind his head.
      put('boxes', chest, [0.55, 1.6, -0.2], [0.14, 3.4, 0.16], STOCK)
      put('boxes', chest, [0.55, 3.5, -0.2], [0.09, 0.9, 0.09], STEEL)
    } else if (figure.role === 'gunner') {
      // A handspike from the guns: a heavy wooden bar swung like a club.
      put('boxes', shoulderR, [0, -1.6, 0.9], [0.22, 0.22, 1.9], STOCK)
      put('boxes', shoulderR, [0, -1.6, 1.85], [0.28, 0.28, 0.2], HOOP)
    } else {
      // A cutlass in the right hand: guard, then a broad blade.
      put('boxes', shoulderR, [0, -1.55, 0.12], [0.45, 0.1, 0.18], BRASS)
      put('boxes', shoulderR, [0, -1.6, 0.95], [0.08, 0.26, 1.5], STEEL)
    }
  }

  /** A thing on deck: a hooped barrel, a heap of sacks, a lashed crate, the bitts round a mast. */
  const placeProp = (kind: PropKind, x: number, floor: number, y: number, across: number, seed: number) => {
    euler.set(0, -across + hash(seed) * 0.6, 0)
    turn.setFromEuler(euler)
    root.compose(at.set(x, floor, y), turn, size.set(1, 1, 1))
    if (kind === 'barrel') {
      put('cylinders', root, [0, 1.3, 0], [1.05, 2.6, 1.05], WOOD)
      put('cylinders', root, [0, 0.55, 0], [1.1, 0.16, 1.1], HOOP)
      put('cylinders', root, [0, 2.05, 0], [1.1, 0.16, 1.1], HOOP)
    } else if (kind === 'sacks') {
      put('spheres', root, [-0.6, 0.6, 0.2], [1.1, 0.7, 0.85], SACKCLOTH)
      put('spheres', root, [0.6, 0.6, -0.2], [1.05, 0.7, 0.85], SACKCLOTH)
      put('spheres', root, [0, 1.2, 0], [1, 0.65, 0.8], SACKCLOTH)
    } else if (kind === 'crate') {
      put('boxes', root, [0, 1.1, 0], [2.3, 2.2, 2.3], CRATE)
      put('boxes', root, [0, 1.1, 0], [2.4, 0.25, 2.4], HOOP)
    } else {
      // The mast's bitts: a stout post with a rail of belaying pins round it.
      put('cylinders', root, [0, 2, 0], [0.9, 4, 0.9], MAST_BASE)
      put('boxes', root, [0, 1.4, 1.25], [2.8, 0.3, 0.3], MAST_BASE)
      put('boxes', root, [0, 1.4, -1.25], [2.8, 0.3, 0.3], MAST_BASE)
    }
  }

  const pickSquare = (x: number, y: number): Square | undefined =>
    squares.find(({ corners }) => inside(corners, x, y))?.at

  const dispose = () => {
    cylinderGeometry.dispose()
    sphereGeometry.dispose()
    boxGeometry.dispose()
    material.dispose()
    for (const mesh of meshes) mesh.dispose()
  }

  return {
    group,
    update,
    pickSquare,
    get squares() {
      return squares
    },
    get men() {
      return men
    },
    dispose,
  }
}

/** True when a point lies inside a convex outline. */
const inside = (corners: readonly { x: number; y: number }[], x: number, y: number): boolean => {
  let sign = 0
  for (let i = 0; i < corners.length; i++) {
    const a = corners[i]
    const b = corners[(i + 1) % corners.length]
    if (!a || !b) return false
    const cross = (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x)
    if (cross === 0) continue
    if (sign === 0) sign = Math.sign(cross)
    else if (Math.sign(cross) !== sign) return false
  }
  return true
}

/**
 * The deck board laid over the open waists of the two lashed ships. The rows
 * run along the stretch where both waists lie side by side, bow first; on
 * each ship the columns run from the far bulwark to the near one, each row
 * as wide as the planks are at that point, so every square lies on a deck,
 * narrowing where the hull draws in.
 */
const boardGeometry = (us: Vessel, them: Vessel, ours: DeckPlan, theirs: DeckPlan) => {
  const vx = Math.cos(us.heading)
  const vy = Math.sin(us.heading)
  // Which side of us she lies: across points from our keel towards hers.
  const side = Math.sign((them.x - us.x) * -vy + (them.y - us.y) * vx) || 1
  const ux = -vy * side
  const uy = vx * side
  const tx = Math.cos(them.heading)
  const ty = Math.sin(them.heading)
  const offset = (them.x - us.x) * vx + (them.y - us.y) * vy
  const facing = tx * vx + ty * vy >= 0 ? 1 : -1
  // Her waist measured along our keel, and where it overlaps ours.
  const theirEnds = [offset + facing * theirs.aft, offset + facing * theirs.fore]
  let lo = Math.max(ours.aft, Math.min(...theirEnds))
  let hi = Math.min(ours.fore, Math.max(...theirEnds))
  if (hi - lo < 12) {
    lo = ours.aft
    hi = ours.fore
  }
  const alongAt = (r: number) => hi - (r / DECK_ROWS) * (hi - lo)
  /** A point of the board: `c` columns across, `r` rows aft from the forward end; `mine` says whose deck. */
  const point = (c: number, r: number, mine: boolean) => {
    const along = alongAt(r)
    if (mine) {
      const half = ours.halfAt(along)
      const out = -half + (c / OUR_COLS) * 2 * half
      return { x: us.x + vx * along + ux * out, y: us.y + vy * along + uy * out }
    }
    const x = (along - offset) * facing
    const half = theirs.halfAt(x)
    const out = -half + ((c - OUR_COLS) / (DECK_COLS - OUR_COLS)) * 2 * half
    return { x: them.x + tx * x + ux * out, y: them.y + ty * x + uy * out }
  }
  const centre = (at: Square) => point(at.col + 0.5, at.row + 0.5, at.col < OUR_COLS)
  const corners = (at: Square) => {
    const inset = 0.06
    const mine = at.col < OUR_COLS
    return [
      point(at.col + inset, at.row + inset, mine),
      point(at.col + 1 - inset, at.row + inset, mine),
      point(at.col + 1 - inset, at.row + 1 - inset, mine),
      point(at.col + inset, at.row + 1 - inset, mine),
    ]
  }
  /** The square whose middle lies nearest a sea point. */
  const toSquare = (x: number, y: number): Square | undefined => {
    let best: Square | undefined
    let bestD = Number.POSITIVE_INFINITY
    for (let col = 0; col < DECK_COLS; col++) {
      for (let row = 0; row < DECK_ROWS; row++) {
        const c = centre({ col, row })
        const d = Math.hypot(c.x - x, c.y - y)
        if (d < bestD) {
          bestD = d
          best = { col, row }
        }
      }
    }
    return best
  }
  return { across: Math.atan2(uy, ux), centre, corners, toSquare, point }
}
