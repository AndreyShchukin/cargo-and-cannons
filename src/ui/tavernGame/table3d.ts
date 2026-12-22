import {
  AmbientLight,
  BoxGeometry,
  Color,
  CylinderGeometry,
  Fog,
  Group,
  LatheGeometry,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  PointLight,
  Raycaster,
  RingGeometry,
  Scene,
  SphereGeometry,
  SpotLight,
  Texture,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import {
  colOf,
  countOf,
  ownerAt,
  POINTS,
  rowOf,
  type Board,
  type Side,
} from '../../engine/games/alquerque.ts'
import { playKnock } from '../../audio/tableSounds.ts'
import { createRivalFigure, HAND_REST } from './rivalFigure.ts'
import type { RivalLook } from './rivalLooks.ts'
import { alquerqueTexture, BOARD_SPAN, hallTexture, tableTexture } from './textures.ts'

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

export type Table3D = {
  show: (view: TableView) => void
  /** The point of the board under this place of the canvas, in CSS pixels. */
  pointAt: (x: number, y: number) => number | undefined
  /** Room, in CSS pixels, that the cards over the picture take at each edge. */
  setInsets: (insets: Insets) => void
  dispose: () => void
}

export type Insets = { top: number; right: number; bottom: number; left: number }

type TableOptions = {
  look: RivalLook
  stake: number
  /** Hold everything still but the men: the player asked for less motion. */
  isCalm: boolean
}

const BOARD_TOP = 0.34
const GOLD = '#f0c35a'
const OLIVE = '#b7c46a'

const spotOf = (point: number, y = BOARD_TOP): Vector3 =>
  new Vector3(colOf(point) - 2, y, rowOf(point) - 2)

const smooth = (t: number): number => t * t * (3 - 2 * t)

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
/** Frames for the candle's flicker alone; moving men get every frame. */
const IDLE_FRAME_MS = 45
const INTRO_MS = 1500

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

/** The gaming table in 3D: candlelight, the board, the men and the sailor opposite. */
export const createTable3D = (
  canvas: HTMLCanvasElement,
  { look, stake, isCalm }: TableOptions,
): Table3D => {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  })
  renderer.setClearColor(new Color('#140b06'))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  renderer.shadowMap.autoUpdate = false

  const scene = new Scene()
  scene.fog = new Fog('#140b06', 15, 36)
  const camera = new PerspectiveCamera(38, 1, 0.5, 60)

  // --- Light: a warm lamp overhead that casts the shadows, and the candle that flickers.
  scene.add(new AmbientLight('#8d7a68', 1.15))
  const lamp = new SpotLight('#ffd9a0', 260, 40, 0.75, 0.7, 1.7)
  lamp.position.set(-3.5, 11, 2.5)
  lamp.target.position.set(0, 0, -1.2)
  lamp.castShadow = true
  lamp.shadow.mapSize.set(1024, 1024)
  lamp.shadow.camera.near = 3
  lamp.shadow.camera.far = 22
  lamp.shadow.bias = -0.0008
  lamp.shadow.normalBias = 0.03
  scene.add(lamp, lamp.target)
  const candleLight = new PointLight('#ffa850', 26, 16, 1.6)
  candleLight.position.set(4.1, 3, -2.7)
  scene.add(candleLight)

  const solid = (color: string, roughness = 0.8, metalness = 0) =>
    new MeshStandardMaterial({ color, roughness, metalness })
  const put = (mesh: Mesh, x: number, y: number, z: number, into: Scene | Group = scene): Mesh => {
    mesh.position.set(x, y, z)
    mesh.castShadow = true
    mesh.receiveShadow = true
    into.add(mesh)
    return mesh
  }

  // --- The table and the hall behind.
  const planks = tableTexture()
  const table = put(
    new Mesh(new CylinderGeometry(8, 7.8, 0.4, 96), [
      solid('#3d2412'),
      new MeshStandardMaterial({ map: planks, roughness: 0.62 }),
      solid('#2a170b'),
    ]),
    0,
    -0.2,
    3.2,
  )
  // An oval: room at the sides for the taken men, the mug and the candle.
  table.scale.x = 1.3
  table.castShadow = false
  const hall = new Mesh(
    new PlaneGeometry(46, 23),
    new MeshBasicMaterial({ map: hallTexture(), fog: false }),
  )
  hall.position.set(0, -0.5, -15)
  scene.add(hall)
  const floorBoards = tableTexture()
  floorBoards.repeat.set(4, 4)
  const floor = new Mesh(
    new PlaneGeometry(70, 50),
    new MeshBasicMaterial({ map: floorBoards, color: '#6b4a30' }),
  )
  floor.rotation.x = -Math.PI / 2
  floor.position.set(0, -6.5, 0)
  scene.add(floor)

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

  // --- Things on the table: a candle, a pewter mug, the stake.
  const tallow = solid('#dcc89a', 0.6)
  put(
    new Mesh(new CylinderGeometry(0.62, 0.72, 0.12, 28), solid('#6d5a34', 0.45, 0.6)),
    4.1,
    0.06,
    -2.9,
  )
  put(new Mesh(new CylinderGeometry(0.24, 0.29, 1.5, 20), tallow), 4.1, 0.85, -2.9).castShadow =
    false
  const flame = new Mesh(
    new SphereGeometry(0.13, 14, 12),
    new MeshBasicMaterial({ color: '#ffdf98', fog: false }),
  )
  flame.scale.y = 2.2
  flame.position.set(4.1, 1.95, -2.9)
  scene.add(flame)
  const pewter = solid('#7d7a70', 0.4, 0.55)
  put(new Mesh(new CylinderGeometry(0.5, 0.58, 1.15, 28), pewter), -5.7, 0.58, 0.9)
  put(new Mesh(new CylinderGeometry(0.44, 0.44, 0.02, 28), solid('#4a1f18', 0.25)), -5.7, 1.16, 0.9)
  const handle = put(new Mesh(new TorusGeometry(0.34, 0.08, 10, 24), pewter), -6.25, 0.6, 0.9)
  handle.scale.x = 0.9
  const gold = solid('#c9973a', 0.32, 0.75)
  // Two small stacks, one from each player, taller for a higher stake.
  const coins = stake === 0 ? 0 : stake <= 5 ? 2 : stake <= 15 ? 4 : 8
  for (const [pile, x, z] of [
    [1, -5.35, -1.5],
    [2, -5.05, -0.85],
  ] as const) {
    for (let i = 0; i < coins; i++)
      put(
        new Mesh(new CylinderGeometry(0.24, 0.24, 0.07, 22), gold),
        x + Math.sin(i * 2.4 + pile) * 0.03,
        0.035 + i * 0.075,
        z + Math.cos(i * 1.7) * 0.03,
      )
  }

  const rival = createRivalFigure(look)
  scene.add(rival.group)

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
  const hand = HAND_REST.clone()
  const gaze = new Vector3()
  const opened = performance.now()
  let isDirty = true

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
    isDirty = true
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
        isDirty = true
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
      isDirty = true
    }
  }

  const moveHand = (now: number) => {
    if (!handTrip) return
    isDirty = true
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

  // --- The camera: it comes down to the table, then keeps the whole board in the free part of the picture.
  let insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 }
  let seat = { width: 0, height: 0, distance: 14, pitch: 0.9 }
  let isSeatStale = true
  const corners = [-1, 1].flatMap((x) =>
    [-1, 1].map(
      (z) => new Vector3((x * BOARD_SPAN) / 2 + x * 0.2, 0.2, (z * BOARD_SPAN) / 2 + z * 0.2),
    ),
  )
  const focus = new Vector3()

  const aim = (distance: number, pitch: number) => {
    camera.position.set(
      0,
      focus.y + Math.sin(pitch) * distance,
      focus.z + Math.cos(pitch) * distance,
    )
    camera.lookAt(focus)
    camera.updateMatrixWorld()
  }

  /** The nearest seat from which the board fits between the cards and the rival's face shows. */
  const findSeat = (width: number, height: number) => {
    const freeWidth = Math.max(80, width - insets.left - insets.right)
    const freeHeight = Math.max(80, height - insets.top - insets.bottom)
    const isWide = freeWidth > freeHeight * 1.05
    camera.fov = 38
    camera.aspect = freeWidth / freeHeight
    camera.clearViewOffset()
    camera.updateProjectionMatrix()
    const pitch = isWide ? 0.62 : 0.86
    const face = new Vector3(0, 3.5, -5)
    let distance = 8
    for (; distance < 40; distance += 0.25) {
      // Look a little beyond the middle, so the sailor has room above the board.
      focus.set(0, isWide ? 0.5 : 0.4, isWide ? -0.9 : -0.6)
      aim(distance, pitch)
      const fits = corners.every((corner) => {
        const { x, y } = corner.clone().project(camera)
        return Math.abs(x) < 0.97 && Math.abs(y) < 0.97
      })
      if (fits && face.clone().project(camera).y < 0.86) break
    }
    // The free part is a window in the full picture: draw the rest of the scene round it.
    camera.setViewOffset(freeWidth, freeHeight, -insets.left, -insets.top, width, height)
    seat = { width, height, distance, pitch }
  }

  let ratioCap = 2
  let slowFrames = 0
  let last = 0
  let frame = 0

  const draw = (now: number) => {
    frame = requestAnimationFrame(draw)
    const { clientWidth: width, clientHeight: height } = canvas
    if (width === 0 || height === 0) return
    const isIntro = !isCalm && now - opened < INTRO_MS
    const isMoving = flights.length > 0 || handTrip !== undefined || isIntro
    const interval = now - last
    if (!isMoving && !isDirty && !isSeatStale && (isCalm || interval < IDLE_FRAME_MS)) {
      if (width === seat.width && height === seat.height) return
    }
    last = now
    // Two busy frames in a row that are slow, many times over: fewer pixels from then on.
    if (isMoving && interval < 500)
      slowFrames = interval > 38 ? slowFrames + 1 : Math.max(0, slowFrames - 2)
    if (slowFrames > 24 && ratioCap > 0.75) {
      ratioCap = Math.max(0.75, ratioCap - 0.4)
      slowFrames = 0
      isSeatStale = true
    }
    if (isSeatStale || width !== seat.width || height !== seat.height) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, ratioCap))
      renderer.setSize(width, height, false)
      findSeat(width, height)
      isSeatStale = false
    }
    isDirty = false
    const entry = isIntro ? 1 - smooth((now - opened) / INTRO_MS) : 0
    aim(seat.distance * (1 + entry * 0.55), seat.pitch - entry * 0.38)

    moveMen(now)
    moveHand(now)
    const seconds = isCalm ? 0 : now / 1000
    const flicker = isCalm
      ? 1
      : 1 +
        Math.sin(seconds * 11) * 0.05 +
        Math.sin(seconds * 17.3 + 1) * 0.04 +
        Math.sin(seconds * 4.1) * 0.04
    candleLight.intensity = 26 * flicker
    flame.scale.set(1, 2.2 * flicker, 1)
    const flying = flights[0]?.man.position
    if (flying) gaze.lerp(flying, 0.2)
    else gaze.lerp(new Vector3(0, 0, 0), 0.03)
    rival.pose(hand, seconds, gaze)
    const pulse = isCalm ? 0.95 : 0.85 + Math.sin(seconds * 4) * 0.15
    for (const { target, targetRing, movable } of marks) {
      target.material.opacity = pulse
      targetRing.material.opacity = 0.95
      movable.material.opacity = 0.75
    }
    renderer.shadowMap.needsUpdate = true
    renderer.render(scene, camera)
  }
  frame = requestAnimationFrame(draw)

  const raycaster = new Raycaster()
  const boardPlane = new Plane(new Vector3(0, 1, 0), -BOARD_TOP - 0.12)

  return {
    show,
    pointAt: (x, y) => {
      const { clientWidth: width, clientHeight: height } = canvas
      if (!width || !height) return undefined
      raycaster.setFromCamera(new Vector2((x / width) * 2 - 1, 1 - (y / height) * 2), camera)
      const hit = raycaster.ray.intersectPlane(boardPlane, new Vector3())
      if (!hit) return undefined
      const col = Math.round(hit.x) + 2
      const row = Math.round(hit.z) + 2
      return col < 0 || col > 4 || row < 0 || row > 4 ? undefined : row * 5 + col
    },
    setInsets: (next) => {
      insets = next
      isSeatStale = true
    },
    dispose: () => {
      cancelAnimationFrame(frame)
      scene.traverse((each) => {
        if (!(each instanceof Mesh)) return
        each.geometry.dispose()
        for (const material of [each.material].flat() as Material[]) {
          if ('map' in material && material.map instanceof Texture) material.map.dispose()
          material.dispose()
        }
      })
      renderer.dispose()
    },
  }
}
