import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  BoxGeometry,
  CircleGeometry,
  ConeGeometry,
  DirectionalLight,
  DoubleSide,
  Fog,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SpotLight,
  Vector3,
  WebGLRenderer,
} from 'three'
import {
  BOARDER,
  DECK,
  FADING,
  HELMSMAN,
  LAMP_REACH,
  LAMPS,
  LANTERN,
  LETTERS,
  NIGHT,
  PLANK,
  SHADE,
} from '../../../data/dutchman.ts'
import {
  deckHeight,
  fadedOf,
  halfDeck,
  isAtHelmsman,
  isAtPlank,
  isCaptainCalling,
  isGusting,
  isTolling,
  senderAtHand,
  type DeckRun,
  type Shade,
} from '../../../engine/ghostDeck.ts'
import { vessel } from '../../../engine/liveBattle.ts'
import { createPuffs, type Rgb } from '../../battle/sea3d/puffs.ts'
import { buildShip, poseShip } from '../../battle/sea3d/shipModel.ts'
import { createWater } from '../../battle/sea3d/water.ts'
import { PLAYER_LOOK } from '../../ships/shipLooks.ts'
import type { AdventureStage } from '../useAdventure.ts'
import { createGhostShip, FREEBOARD } from './ghostShip.ts'
import { createSailor, type SailorLook } from './sailorFigure.ts'
import { clamp01, createPacer, createPen, hash, mixed, smooth } from './stageKit.ts'

/** The deck of the Dutchman seen over the captain's shoulder, her stern away up the screen. */

const SIZE = 1.5
const MIST: Rgb = [0.55, 0.65, 0.63]
const SMOKE: Rgb = [0.05, 0.075, 0.08]
const RIM: Rgb = [0.5, 0.66, 0.62]
const SPARK: Rgb = [1, 0.8, 0.45]
const PALE: Rgb = [0.78, 0.9, 0.84]
const NIGHT_MIST = '#33474a'
const DAWN_MIST = '#a98f7c'

const CAPTAIN: SailorLook = {
  skin: '#cf9a6e',
  shirt: '#7a4a30',
  breeches: '#3a2c20',
  hair: '#4a2f1b',
  sash: '#b98b3a',
  boots: '#2c2119',
  hat: { colour: '#33261a', band: '#b98b3a' },
}
const DEAD: readonly SailorLook[] = [
  { skin: '#cfe3d8', shirt: '#a9c6bd', breeches: '#7f9f98', hair: '#8aa79f', isGhost: true },
  { skin: '#d6e6da', shirt: '#93b3ac', breeches: '#88a49c', hair: '#c3d6cc', isGhost: true },
  { skin: '#c5dcd2', shirt: '#c0d3c6', breeches: '#76958f', hair: '#6f8f88', isGhost: true },
]
const OLD_CAPTAIN: SailorLook = {
  skin: '#dcebdf',
  shirt: '#7fa39b',
  breeches: '#6a8c86',
  hair: '#e3eee4',
  sash: '#d9c188',
  boots: '#5d7c76',
  hat: { colour: '#6f928b', band: '#e8cf8e' },
  isGhost: true,
}

/** A shade: a torn cloak with nobody in it, and two cold eyes. */
const createShade = (kit: { cloak: BufferGeometry; hood: BufferGeometry; eye: BufferGeometry }) => {
  const cloth = new MeshLambertMaterial({
    color: '#141b1d',
    emissive: '#0c1517',
    transparent: true,
    side: DoubleSide,
  })
  const glow = new MeshBasicMaterial({ color: '#d8f0e2', transparent: true })
  const group = new Group()
  const cloak = new Mesh(kit.cloak, cloth)
  cloak.position.y = 1.9
  const hood = new Mesh(kit.hood, cloth)
  hood.position.set(0.12, 3.6, 0)
  hood.scale.set(1.05, 1.15, 0.95)
  group.add(cloak, hood)
  for (const side of [-1, 1]) {
    const eye = new Mesh(kit.eye, glow)
    eye.position.set(0.68, 3.68, side * 0.24)
    group.add(eye)
  }
  return { group, cloak, cloth, glow, dispose: () => (cloth.dispose(), glow.dispose()) }
}

/** A lamp's round of light on the planks, cut off where the deck ends. */
const poolOf = (lamp: { x: number; y: number }): BufferGeometry => {
  const PARTS = 40
  const edge = (i: number): number[] => {
    const a = (i / PARTS) * Math.PI * 2
    const y = lamp.y + Math.sin(a) * LAMP_REACH
    const half = halfDeck(y)
    const x = Math.min(half, Math.max(-half, lamp.x + Math.cos(a) * LAMP_REACH))
    return [x, deckHeight(y) + 0.08, y]
  }
  const at = Array.from({ length: PARTS }, (_, i) => [
    ...[lamp.x, deckHeight(lamp.y) + 0.08, lamp.y],
    ...edge(i + 1),
    ...edge(i),
  ]).flat()
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(at), 3))
  return geometry
}

/** The light on the planks before the raised lantern: a fan, brightest at the hand. */
const createFan = () => {
  const RAYS = 20
  const at: number[] = []
  const tint: number[] = []
  for (let i = 0; i < RAYS; i++) {
    for (const [ray, r, light] of [
      [i, 0, 1],
      [i, 1, 0],
      [i + 1, 1, 0],
    ] as const) {
      const a = ((ray / RAYS) * 2 - 1) * LANTERN.half
      const edge = 1 - Math.abs((i + 0.5) / RAYS - 0.5) * 1.5
      at.push(Math.cos(a) * r * LANTERN.range, 0, Math.sin(a) * r * LANTERN.range)
      tint.push(0.75 * light * edge, 0.52 * light * edge, 0.22 * light * edge)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(at), 3))
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(tint), 3))
  const material = new MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
    fog: false,
  })
  return { mesh: new Mesh(geometry, material), geometry, material }
}

export const createDeck3D = (
  canvas: HTMLCanvasElement,
  overlay: HTMLCanvasElement,
): AdventureStage<DeckRun> => {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  })
  const scene = new Scene()
  const fog = new Fog(NIGHT_MIST, 34, 118)
  scene.fog = fog
  scene.background = fog.color
  const camera = new PerspectiveCamera(46, 1, 1, 700)
  const air = new HemisphereLight('#a9c4c2', '#2c3a38', 1.25)
  const moon = new DirectionalLight('#c5dcdc', 1.15)
  moon.position.set(-40, 70, -30)
  scene.add(air, moon)

  const water = createWater({
    deep: '#16282b',
    shallow: '#3a5452',
    foam: '#9fb5ac',
    isRough: true,
    mist: { colour: NIGHT_MIST, near: 30, far: 130 },
  })
  const sea = new Group()
  sea.position.y = -FREEBOARD
  sea.add(water.mesh)
  const ghost = createGhostShip()
  scene.add(sea, ghost.group)

  const pools = LAMPS.map((lamp) => {
    const light = new PointLight('#ffc06a', 60, 15, 1.6)
    light.position.set(lamp.x, deckHeight(lamp.y) + 4.2, lamp.y)
    scene.add(light)
    return light
  })
  const poolGlow = new MeshBasicMaterial({
    color: '#7a4f1c',
    transparent: true,
    opacity: 0.5,
    blending: AdditiveBlending,
    depthWrite: false,
    fog: false,
  })
  const poolShapes = LAMPS.map((lamp) => {
    const shape = poolOf(lamp)
    scene.add(new Mesh(shape, poolGlow))
    return shape
  })

  // His lantern: a glow about him always, and a beam when it is held high.
  const glow = new PointLight('#ffbe6b', 26, 13, 1.5)
  const beam = new SpotLight('#ffd089', 0, LANTERN.range + 9, LANTERN.half * 1.15, 0.45, 0.9)
  scene.add(glow, beam, beam.target)
  const fan = createFan()
  scene.add(fan.mesh)

  const captain = createSailor(CAPTAIN)
  captain.group.scale.setScalar(SIZE)
  scene.add(captain.group)
  const lamp = new Group()
  const lampFrame = new MeshLambertMaterial({ color: '#5a4326' })
  const lampFlame = new MeshBasicMaterial({ color: '#ffe0a0' })
  const lampBox = new BoxGeometry(0.2, 0.26, 0.2)
  const lampLid = new ConeGeometry(0.17, 0.14, 6)
  const lit = new Mesh(lampBox, lampFlame)
  const lid = new Mesh(lampLid, lampFrame)
  lid.position.y = 0.2
  const foot = new Mesh(lampLid, lampFrame)
  foot.position.y = -0.17
  lamp.add(lit, lid, foot)
  captain.group.add(lamp)

  const paper = new MeshLambertMaterial({
    color: '#f0e3bd',
    emissive: '#6b5a2e',
    side: DoubleSide,
  })
  const sheet = new PlaneGeometry(0.42, 0.28)
  const seal = new CircleGeometry(0.055, 10)
  const wax = new MeshBasicMaterial({ color: '#8a3a1e' })
  const letterOf = (scale: number) => {
    const letter = new Group()
    const mark = new Mesh(seal, wax)
    mark.position.z = 0.012
    letter.add(new Mesh(sheet, paper), mark)
    letter.scale.setScalar(scale)
    return letter
  }

  const dead = Array.from({ length: LETTERS }, (_, i) => {
    const figure = createSailor(DEAD[i % DEAD.length] ?? OLD_CAPTAIN)
    figure.group.scale.setScalar(SIZE)
    const letter = letterOf(1)
    letter.position.set(0.72, 1.52, 0.28)
    letter.rotation.set(-0.5, Math.PI / 2, 0)
    figure.group.add(letter)
    scene.add(figure.group)
    return { figure, letter, opacity: 0, goneAt: -Infinity }
  })
  const old = createSailor(OLD_CAPTAIN)
  old.group.scale.setScalar(SIZE * 1.12)
  old.group.position.set(HELMSMAN.x, deckHeight(HELMSMAN.y), HELMSMAN.y)
  old.group.rotation.y = -Math.PI / 2
  const oldLetter = letterOf(1.3)
  oldLetter.position.set(0.72, 1.52, 0.28)
  oldLetter.rotation.set(-0.5, Math.PI / 2, 0)
  old.group.add(oldLetter)
  scene.add(old.group)

  const drops = Array.from({ length: 8 }, () => {
    const letter = letterOf(2.4)
    letter.rotation.x = -Math.PI / 2 + 0.2
    scene.add(letter)
    return letter
  })

  const shadeKit = {
    cloak: new ConeGeometry(1.25, 3.9, 11, 3, true),
    hood: new SphereGeometry(0.68, 12, 10),
    eye: new SphereGeometry(0.11, 8, 6),
  }
  const rags = shadeKit.cloak.getAttribute('position')
  for (let i = 0; i < rags.count; i++)
    if (rags.getY(i) < -1.8) rags.setY(i, rags.getY(i) + hash(Math.round(rags.getX(i) * 50)) * 0.9)
  shadeKit.cloak.computeVertexNormals()
  const shades = Array.from({ length: SHADE.first + SHADE.more.length }, () => {
    const model = createShade(shadeKit)
    scene.add(model.group)
    return { ...model, opacity: 0 }
  })

  // His own ship lies alongside, no more than a shape in the fog.
  const berth = new Group()
  berth.position.y = -FREEBOARD
  const own = {
    ...vessel('fluyt', { x: 31, y: 12, heading: -Math.PI / 2 }, 100, 30, 8, 0),
    sails: 0,
  }
  const ship = buildShip(own, PLAYER_LOOK)
  berth.add(ship.root)
  scene.add(berth)

  const puffs = createPuffs(1500, false, 1.1)
  // Fog lies over everything, or the sea would cut each bank of it along a straight line.
  const banks = createPuffs(120)
  if (banks.points.material instanceof ShaderMaterial) banks.points.material.depthTest = false
  banks.points.renderOrder = 4
  scene.add(puffs.points, banks.points)
  const pace = createPacer()
  const pen = createPen(overlay, camera)

  const eye = new Vector3()
  const look = new Vector3()
  const wantedEye = new Vector3()
  const wantedLook = new Vector3()
  let lastTime = Infinity
  let seedShown: number | undefined
  let stride = 0
  let raised = 0
  let last: DeckRun['senders'] = []
  let whereDead = new Map<number, DeckRun['senders'][number]>()

  const reset = (run: DeckRun) => {
    seedShown = run.seed
    eye.set(0, 0, 0)
    stride = 0
    raised = 0
    last = run.senders
    whereDead = new Map(run.senders.map((each) => [each.id, each]))
    for (const each of dead) {
      each.opacity = 0
      each.goneAt = -Infinity
    }
    for (const each of shades) each.opacity = 0
  }

  const turned = (from: number, to: number, share: number): number =>
    from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * share

  const poseCaptain = (run: DeckRun, dt: number) => {
    const { captain: man } = run
    raised += ((man.isLit ? 1 : 0) - raised) * Math.min(1, dt * 12)
    stride += dt * (3 + man.speed * 0.85)
    const up = deckHeight(man.y)
    const isUnder = run.end === 'chilled' || run.end === 'faded'
    captain.group.position.set(man.x, up, man.y)
    captain.group.rotation.y = turned(captain.group.rotation.y, -man.heading, Math.min(1, dt * 12))
    const effort = clamp01(man.speed / BOARDER.speed) * 0.75 + (man.speed > 0.5 ? 0.25 : 0)
    if (isUnder) captain.pose({ kind: 'stoop', phase: 0 })
    else captain.pose({ kind: 'walk', phase: stride, effort, lamp: raised })
    lamp.position.set(0.42 + raised * 0.18, 1.02 + raised * 1.12, 0.4)
    const isOut = isGusting(run) && !man.isLit
    lampFlame.color.set(isOut ? '#3b3226' : '#ffe0a0')
    const flicker = 1 + Math.sin(run.time * 17) * 0.05 + Math.sin(run.time * 29) * 0.04
    const spot = { x: Math.cos(man.heading), y: Math.sin(man.heading) }
    glow.position.set(man.x + spot.x * 0.8, up + 4 + raised, man.y + spot.y * 0.8)
    glow.intensity = (isOut ? 4 : 26 + raised * 16) * flicker
    beam.position.set(man.x, up + 3.4, man.y)
    beam.target.position.set(man.x + spot.x * 11, up + 0.6, man.y + spot.y * 11)
    beam.intensity = 150 * raised * flicker
    fan.mesh.position.set(man.x, up + 0.14, man.y)
    fan.mesh.rotation.y = -man.heading
    fan.material.opacity = raised * 0.75
    fan.mesh.visible = raised > 0.03
  }

  const poseDead = (run: DeckRun, dt: number) => {
    if (run.senders !== last) {
      const here = new Set(run.senders.map(({ id }) => id))
      for (const [id] of whereDead) {
        const each = dead[id]
        if (each && !here.has(id) && each.goneAt === -Infinity) each.goneAt = run.time
      }
      for (const each of run.senders) whereDead.set(each.id, each)
      last = run.senders
    }
    for (const [id, { figure, letter, ...state }] of dead.entries()) {
      const each = dead[id]
      const at = whereDead.get(id)
      if (!each || !at) continue
      const since = run.time - state.goneAt
      const isGone = state.goneAt !== -Infinity
      // The letter handed over, he bows out in a breath of mist.
      const wanted = isGone ? 0 : at.isSeen ? 0.72 : 0.13
      each.opacity += (wanted - each.opacity) * Math.min(1, dt * (isGone ? 1.8 : 5))
      figure.fade(each.opacity * (1 - fadedOf(run)))
      const reach = clamp01(1 - (Math.hypot(at.x - run.captain.x, at.y - run.captain.y) - 3) / 6)
      figure.group.position.set(
        at.x,
        deckHeight(at.y) + 0.12 + Math.sin(run.time * 1.4 + id) * 0.08 + (isGone ? since * 1.1 : 0),
        at.y,
      )
      const way = reach > 0 ? Math.atan2(run.captain.y - at.y, run.captain.x - at.x) : at.heading
      figure.group.rotation.y = turned(figure.group.rotation.y, -way, Math.min(1, dt * 4))
      figure.pose({
        kind: 'offer',
        phase: run.time * 1.3 + id,
        reach: isGone ? 0.2 : 0.35 + reach * 0.65,
      })
      letter.visible = !isGone && at.isSeen
      if (isGone && since < 1.6)
        for (let i = 0; i < 14; i++) {
          const a = hash(id * 7 + i) * Math.PI * 2
          puffs.push(
            at.x + Math.cos(a) * (0.4 + since),
            deckHeight(at.y) + 1 + hash(i) * 2.5 + since * 2.2,
            at.y + Math.sin(a) * (0.4 + since),
            0.5 + since * 0.6,
            PALE,
            0.42 * (1 - since / 1.6),
          )
        }
    }
    const isAwake = run.given > 0 && (isCaptainCalling(run) || run.hasCaptainsLetter)
    old.fade((isAwake ? 0.86 : 0.24) * (1 - fadedOf(run)))
    old.pose({ kind: 'offer', phase: run.time, reach: isCaptainCalling(run) ? 1 : 0 })
    oldLetter.visible = isCaptainCalling(run)
    for (const [i, drop] of drops.entries()) {
      const at = run.loose[i]
      drop.visible = at !== undefined
      if (at) drop.position.set(at.x, deckHeight(at.y) + 0.35, at.y)
    }
  }

  const poseShade = (shade: Shade | undefined, index: number, run: DeckRun, dt: number) => {
    const model = shades[index]
    if (!model) return
    if (!shade) {
      model.group.visible = false
      return
    }
    const isAway = shade.mood === 'away'
    const wanted = isAway ? 0 : 0.96 - (shade.scorched / SHADE.bears) * 0.55
    model.opacity += (wanted - model.opacity) * Math.min(1, dt * (isAway ? 7 : 3))
    model.group.visible = model.opacity > 0.02
    if (!model.group.visible) return
    const up = deckHeight(shade.y)
    const shiver = shade.mood === 'lit' ? Math.sin(run.time * 60 + index) * 0.09 : 0
    if (!isAway) {
      model.group.position.set(
        shade.x + shiver,
        up + 0.25 + Math.sin(run.time * 2 + index) * 0.14,
        shade.y,
      )
      const way =
        shade.mood === 'drifting'
          ? shade.heading
          : Math.atan2(run.captain.y - shade.y, run.captain.x - shade.x)
      model.group.rotation.y = turned(model.group.rotation.y, -way, Math.min(1, dt * 6))
    }
    model.group.rotation.z = shade.mood === 'hunting' ? -0.24 : -0.06
    model.cloth.opacity = model.opacity
    model.glow.opacity = model.opacity
    model.cloth.emissive.set(shade.mood === 'lit' ? '#5a3a1a' : '#0c1517')
    model.glow.color.set(shade.mood === 'hunting' ? '#ffb37a' : '#d8f0e2')
    model.cloak.rotation.y = run.time * 0.7 + index
    const { x, z } = model.group.position
    for (let i = 0; i < 12; i++) {
      const life = (run.time * 0.7 + hash(i * 3 + index * 17)) % 1
      const a = hash(i * 5 + index) * Math.PI * 2 + run.time * 0.6
      const isRim = i % 3 === 0
      puffs.push(
        x + Math.cos(a) * (0.9 + life * 0.9),
        up + 0.3 + life * 3.2,
        z + Math.sin(a) * (0.9 + life * 0.9),
        (isRim ? 0.7 : 1.5) + life * 1.1,
        isRim ? RIM : SMOKE,
        (isRim ? 0.22 : 0.42) * (1 - life) * model.opacity,
      )
    }
    if (shade.mood === 'lit')
      for (let i = 0; i < 12; i++) {
        const life = (run.time * 2.2 + hash(i + index * 9)) % 1
        const a = hash(i * 11 + index) * Math.PI * 2
        puffs.push(
          x + Math.cos(a) * (0.7 + life),
          up + 1 + hash(i * 3) * 2.6 + life * 1.4,
          z + Math.sin(a) * (0.7 + life),
          0.22,
          SPARK,
          0.9 * (1 - life),
        )
      }
  }

  /** Fog creeping over the planks and past the sides. */
  const drawFog = (run: DeckRun) => {
    const { x, y } = run.captain
    const gust = isGusting(run) ? 1 : 0
    for (let i = 0; i < 90; i++) {
      const span = 84
      const along =
        ((hash(i * 3) * span + run.time * (1.2 + hash(i)) * (1 + gust * 0.5)) % span) - span / 2
      const at = y * 0.7 + along
      const across = (hash(i * 7) - 0.5) * 52 + Math.sin(run.time * 0.3 + i) * 2
      const isInboard = Math.abs(at) < DECK.long && Math.abs(across) < halfDeck(at)
      const ease = 1 - Math.abs(along) / (span / 2)
      banks.push(
        across,
        isInboard ? deckHeight(at) + 0.5 : -3.5 + hash(i) * 3,
        at,
        isInboard ? 4.5 : 11,
        MIST,
        (isInboard ? 0.075 + gust * 0.05 : 0.17) * smooth(0, 0.3, ease),
      )
    }
    for (const { kind, at } of run.news) {
      const age = run.time - at
      if (kind !== 'touched' || age > 0.8) continue
      for (let i = 0; i < 26; i++) {
        const a = hash(i * 1.9) * Math.PI * 2
        const r = 0.4 + age * (4 + hash(i) * 6)
        puffs.push(
          x + Math.cos(a) * r,
          deckHeight(y) + 1.6 + hash(i * 3) * 2,
          y + Math.sin(a) * r,
          0.7 + age * 2,
          i % 2 ? SMOKE : PALE,
          0.6 * (1 - age / 0.8),
        )
      }
    }
  }

  const placeCamera = (run: DeckRun, dt: number, width: number, tall: number) => {
    const aspect = width / tall
    const upright = clamp01((1.3 - aspect) / 0.8)
    const { x, y } = run.captain
    const up = deckHeight(y)
    camera.aspect = aspect
    camera.fov = 44 + upright * 13
    wantedEye.set(x * 0.72, up + 16.5 + upright * 6.5, y + 15.5 + upright * 3)
    wantedLook.set(x * 0.8, up + 0.5, y - 5.5 + upright * 1.5)
    if (run.end) {
      // From one's own rail: she draws off, and there is less and less of her.
      wantedEye.set(44 + upright * 10, 14 + upright * 6, 44 + upright * 30)
      wantedLook.set(0, 7 + upright * 3, -4)
    }
    if (eye.lengthSq() === 0) {
      eye.copy(wantedEye)
      look.copy(wantedLook)
    } else {
      const k = 1 - Math.exp(-dt * (run.end ? 1.5 : 4.5))
      eye.lerp(wantedEye, k)
      look.lerp(wantedLook, k)
    }
    const touch = run.news.findLast(({ kind }) => kind === 'touched')
    const jolt = touch ? Math.max(0, 1 - (run.time - touch.at) / 0.5) * 0.35 : 0
    camera.position.set(
      eye.x + Math.sin(run.time * 61) * jolt,
      eye.y + Math.sin(run.time * 0.7) * 0.12,
      eye.z,
    )
    camera.lookAt(look)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }

  const setLight = (run: DeckRun) => {
    const dawn = smooth(NIGHT - 14, NIGHT + FADING, run.time)
    fog.color.copy(mixed(NIGHT_MIST, DAWN_MIST, dawn))
    if ('uniforms' in water.mesh.material) {
      const { uMist } = water.mesh.material.uniforms as Record<string, { value: typeof fog.color }>
      uMist?.value.copy(fog.color)
    }
    fog.far = run.end ? 200 : 118
    air.intensity = 1.25 + dawn * 0.9
    moon.color.copy(mixed('#c5dcdc', '#ffd9a8', dawn))
    for (const [i, light] of pools.entries())
      light.intensity =
        60 * (1 + Math.sin(run.time * 13 + i * 5) * 0.06) * (1 - fadedOf(run)) * (1 - dawn * 0.4)
    poolGlow.opacity = 0.5 * (1 - fadedOf(run))
  }

  const drawMarks = (run: DeckRun, width: number, tall: number, ratio: number) => {
    if (!pen.begin(width, tall, ratio) || run.end) return
    const { captain: man } = run
    const isDawn = run.dawnAt !== undefined
    const isHomeward = isDawn || run.time > NIGHT - 20 || run.senders.length === 0
    if (isHomeward && !isAtPlank(run)) {
      const at = pen.project(PLANK.x, 4 + Math.sin(run.time * 2.6) * 0.3, PLANK.y)
      if (at) pen.lozenge(at, 10, '#f4e9cc')
      pen.pointer(PLANK.x, 1, PLANK.y, isDawn ? '#e08a5a' : '#f4e9cc')
    }
    const hand = senderAtHand(run)
    for (const each of run.senders) {
      if (!each.isSeen) continue
      const at = pen.project(each.x, deckHeight(each.y) + 4.5, each.y)
      if (!at) continue
      if (hand?.id === each.id) pen.ring(at, 15, man.working / BOARDER.seconds, '#f2c94c')
      else pen.lozenge(at, 7, '#efe3bd')
    }
    for (const each of run.loose) {
      const at = pen.project(each.x, deckHeight(each.y) + 1.7, each.y)
      if (at) pen.lozenge(at, 7, '#f2c94c')
    }
    if (isCaptainCalling(run)) {
      const up = deckHeight(HELMSMAN.y)
      const at = pen.project(HELMSMAN.x, up + 5.2, HELMSMAN.y)
      if (at && isAtHelmsman(run)) pen.ring(at, 17, man.working / HELMSMAN.seconds, '#f2c94c')
      else if (at) pen.lozenge(at, 11, '#f2c94c')
      if (!isDawn) pen.pointer(HELMSMAN.x, up + 2, HELMSMAN.y, '#f2c94c')
    }
    for (const each of run.shades) {
      if (each.mood !== 'hunting') continue
      const off = Math.hypot(each.x - man.x, each.y - man.y)
      if (off > 12) continue
      const at = pen.project(each.x, deckHeight(each.y) + 5.4, each.y)
      if (at && at.y > 0 && at.y < tall && at.x > 0 && at.x < width) pen.alarm(at)
      pen.pointer(each.x, deckHeight(each.y) + 2, each.y, '#d0683c')
    }
    if (isTolling(run)) {
      for (const each of LAMPS) {
        const up = deckHeight(each.y) + 0.15
        pen.shape(
          Array.from({ length: 28 }, (_, i) => {
            const a = (i / 28) * Math.PI * 2
            return {
              x: each.x + Math.cos(a) * LAMP_REACH,
              up,
              y: each.y + Math.sin(a) * LAMP_REACH,
            }
          }),
          { line: 'rgba(255, 218, 150, 0.95)', width: 3, dash: [9, 6] },
        )
      }
    }
  }

  const render: AdventureStage<DeckRun>['render'] = ({ run, width, height: tall, ratio }) => {
    if (seedShown !== run.seed || run.time < lastTime) reset(run)
    const dt = Math.min(0.1, Math.max(0, run.time - lastTime))
    lastTime = run.time
    pace(renderer, width, tall, ratio)
    puffs.clear()
    banks.clear()
    water.update(run.captain.x, run.captain.y, run.time, 0.6)
    setLight(run)
    placeCamera(run, dt, width, tall)
    const leftFor = run.end ? (run.news.at(-1)?.at ?? run.time) : run.time
    ghost.update({
      time: run.time,
      captainAt: run.captain.y,
      eyeAt: run.end ? -100 : eye.z,
      faded: run.end
        ? Math.max(fadedOf(run), clamp01((run.time - leftFor) / 5))
        : fadedOf(run) * 0.7,
    })
    poseCaptain(run, dt)
    captain.group.visible = !run.end
    poseDead(run, dt)
    for (let i = 0; i < shades.length; i++) poseShade(run.shades[i], i, run, dt)
    ship.root.visible = !run.end
    poseShip(ship, own, 0.6, run.time, { sunk: 0, struck: true })
    drawFog(run)
    const pixels = (tall * renderer.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360))
    puffs.commit(pixels)
    banks.commit(pixels)
    renderer.render(scene, camera)
    drawMarks(run, width, tall, ratio)
  }

  return {
    render,
    dispose: () => {
      for (const thing of [
        water,
        ghost,
        ship,
        captain,
        old,
        puffs,
        banks,
        fan.geometry,
        fan.material,
        ...poolShapes,
        poolGlow,
        lampFrame,
        lampFlame,
        lampBox,
        lampLid,
        paper,
        sheet,
        seal,
        wax,
        ...Object.values(shadeKit),
        ...shades,
        ...dead.map(({ figure }) => figure),
      ])
        thing.dispose()
      renderer.dispose()
    },
  }
}
