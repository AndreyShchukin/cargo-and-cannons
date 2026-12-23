import {
  AmbientLight,
  Color,
  CylinderGeometry,
  Fog,
  Group,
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
  Scene,
  SphereGeometry,
  SpotLight,
  Sprite,
  Texture,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import { createRivalFigure, HAND_REST, type RivalFigure } from './rivalFigure.ts'
import type { RivalLook } from './rivalLooks.ts'
import { hallTexture, tableTexture } from './textures.ts'

/** Room, in CSS pixels, that the cards over the picture take at each edge. */
export type Insets = { top: number; right: number; bottom: number; left: number }

/** What the screen needs of any table, whatever is played on it. */
export type Stage = {
  setInsets: (insets: Insets) => void
  dispose: () => void
}

export type RoomOptions = {
  look: RivalLook
  stake: number
  /** Hold everything still but the pieces: the player asked for less motion. */
  isCalm: boolean
}

type RoomPlan = RoomOptions & {
  /** Half the board's width and length, which must always fit in the picture. */
  half: { x: number; z: number }
  /** The pieces are on the move, so every frame counts. */
  isBusy: () => boolean
  /** Puts the pieces in place for this moment; returns what the rival should watch. */
  onFrame: (now: number) => Vector3 | undefined
}

export type Room = Stage & {
  scene: Scene
  rival: RivalFigure
  /** The rival's playing hand; move it and the arm follows. */
  hand: Vector3
  solid: (color: string, roughness?: number, metalness?: number) => MeshStandardMaterial
  put: (mesh: Mesh, x: number, y: number, z: number, into?: Scene | Group) => Mesh
  /** Asks for a new picture. */
  wake: () => void
  /** The place at this height under a point of the canvas, in CSS pixels. */
  placeAt: (x: number, y: number, height: number) => Vector3 | undefined
  /** Where a place shows on the canvas, in CSS pixels. */
  screenOf: (place: Vector3) => { x: number; y: number }
}

export const smooth = (t: number): number => t * t * (3 - 2 * t)

/** Frames for the candle's flicker alone; moving pieces get every frame. */
const IDLE_FRAME_MS = 45
const INTRO_MS = 1500

/** The candlelit table with the sailor opposite; each game puts its own board on it. */
export const createRoom = (
  canvas: HTMLCanvasElement,
  { look, stake, isCalm, half, isBusy, onFrame }: RoomPlan,
): Room => {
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

  const hand = HAND_REST.clone()
  const gaze = new Vector3()
  const opened = performance.now()
  let isDirty = true

  // --- The camera: it comes down to the table, then keeps the whole board in the free part of the picture.
  let insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 }
  let seat = { width: 0, height: 0, distance: 14, pitch: 0.9 }
  let isSeatStale = true
  const corners = [-1, 1].flatMap((x) =>
    [-1, 1].map((z) => new Vector3(x * (half.x + 0.2), 0.2, z * (half.z + 0.2))),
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
    const fits = (distance: number, z: number): boolean => {
      focus.set(0, isWide ? 0.5 : 0.4, z)
      aim(distance, pitch)
      return (
        face.clone().project(camera).y < 0.86 &&
        corners.every((corner) => {
          const { x, y } = corner.clone().project(camera)
          return Math.abs(x) < 0.97 && Math.abs(y) < 0.97
        })
      )
    }
    // Looking farther beyond the middle lets the camera come nearer without losing the face.
    const looks = Array.from({ length: 12 }, (_, step) => (isWide ? -0.9 : -0.6) - step * 0.15)
    let distance = 8
    while (distance < 40 && !looks.some((z) => fits(distance, z))) distance += 0.25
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
    const isMoving = isBusy() || isIntro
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

    const watched = onFrame(now)
    const seconds = isCalm ? 0 : now / 1000
    const flicker = isCalm
      ? 1
      : 1 +
        Math.sin(seconds * 11) * 0.05 +
        Math.sin(seconds * 17.3 + 1) * 0.04 +
        Math.sin(seconds * 4.1) * 0.04
    candleLight.intensity = 26 * flicker
    flame.scale.set(1, 2.2 * flicker, 1)
    if (watched) gaze.lerp(watched, 0.2)
    else gaze.lerp(new Vector3(0, 0, 0), 0.03)
    rival.pose(hand, seconds, gaze)
    renderer.shadowMap.needsUpdate = true
    renderer.render(scene, camera)
  }
  frame = requestAnimationFrame(draw)

  const raycaster = new Raycaster()

  return {
    scene,
    rival,
    hand,
    solid,
    put,
    wake: () => {
      isDirty = true
    },
    placeAt: (x, y, height) => {
      const { clientWidth: width, clientHeight: tall } = canvas
      if (!width || !tall) return undefined
      raycaster.setFromCamera(new Vector2((x / width) * 2 - 1, 1 - (y / tall) * 2), camera)
      const plane = new Plane(new Vector3(0, 1, 0), -height)
      return raycaster.ray.intersectPlane(plane, new Vector3()) ?? undefined
    },
    screenOf: (place) => {
      const { x, y } = place.clone().project(camera)
      return { x: ((x + 1) / 2) * canvas.clientWidth, y: ((1 - y) / 2) * canvas.clientHeight }
    },
    setInsets: (next) => {
      insets = next
      isSeatStale = true
    },
    dispose: () => {
      cancelAnimationFrame(frame)
      scene.traverse((each) => {
        if (!(each instanceof Mesh || each instanceof Sprite)) return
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
