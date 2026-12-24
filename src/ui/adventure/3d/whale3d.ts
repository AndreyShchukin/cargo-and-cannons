import {
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Fog,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  Mesh,
  MeshLambertMaterial,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  WebGLRenderer,
} from 'three'
import {
  ALL_ARMFULS,
  BLOWHOLE,
  BOAT,
  DAYLIGHT,
  HEWING,
  LISTENING,
  LUMPS,
  WALKER,
  WHALE_BACK,
} from '../../../data/whale.ts'
import {
  isAboutToListen,
  isAtBoat,
  isListening,
  isSpouting,
  isSteaming,
  lumpAtHand,
  sunkOf,
  type Lump,
  type WhaleRun,
} from '../../../engine/whaleback.ts'
import { vessel } from '../../../engine/liveBattle.ts'
import { createPuffs, type Rgb } from '../../battle/sea3d/puffs.ts'
import { buildShip, poseShip } from '../../battle/sea3d/shipModel.ts'
import { createWater } from '../../battle/sea3d/water.ts'
import { PLAYER_LOOK } from '../../ships/shipLooks.ts'
import type { AdventureStage } from '../useAdventure.ts'
import { createSailor, type SailorFigure, type SailorLook } from './sailorFigure.ts'
import { clamp01, createPacer, createPen, hash, mixed, smooth } from './stageKit.ts'
import { backAt, createWhaleBody } from './whaleBody.ts'

/** The landing on the whale seen over the captain's shoulder: the boat by the near side, the ship lying off. */

const FOAM: Rgb = [0.93, 0.94, 0.89]
const STEAM: Rgb = [0.95, 0.95, 0.92]
const DUST: Rgb = [0.8, 0.72, 0.54]
const CHIPS: Rgb = [0.72, 0.64, 0.48]
const SIZE = 1.6
const NOON = { mist: '#c3cbb9', top: '#7d9aa0' } as const
const EVENING = { mist: '#d79a63', top: '#5b5a6c' } as const

const CAPTAIN: SailorLook = {
  skin: '#cf9a6e',
  shirt: '#4b5a5c',
  breeches: '#3a2c20',
  hair: '#4a2f1b',
  sash: '#8a3a1e',
  boots: '#2c2119',
  hat: { colour: '#33261a', band: '#b98b3a' },
}
const MATES: readonly SailorLook[] = [
  { skin: '#c99368', shirt: '#e3d8b8', breeches: '#5d6a5a', hair: '#241912' },
  { skin: '#a8754c', shirt: '#9c5a38', breeches: '#4a4436', hair: '#15100c' },
  { skin: '#d6a57c', shirt: '#6d7f80', breeches: '#6b5030', hair: '#8a5a2c' },
]

const createSky = () => {
  const geometry = new SphereGeometry(2200, 24, 14)
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms: { uMist: { value: new Color() }, uTop: { value: new Color() }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vWay;
      void main() {
        vWay = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      precision mediump float;
      varying vec3 vWay;
      uniform vec3 uMist;
      uniform vec3 uTop;
      uniform float uTime;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.7, 31.7))) * 437.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }
      void main() {
        vec3 way = normalize(vWay);
        float up = max(0.0, way.y);
        vec2 p = way.xz / (up + 0.2) * 1.8 + uTime * 0.006;
        float cloud = smoothstep(0.5, 0.8, noise(p) * 0.65 + noise(p * 2.6) * 0.35);
        vec3 colour = mix(uMist, uTop, smoothstep(0.0, 0.42, up));
        colour = mix(colour, mix(uMist, vec3(1.0), 0.35), cloud * smoothstep(0.02, 0.16, up) * 0.6);
        gl_FragColor = vec4(colour, 1.0);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new Mesh(geometry, material)
  mesh.renderOrder = -1
  mesh.frustumCulled = false
  return { mesh, material, dispose: () => (geometry.dispose(), material.dispose()) }
}

/** The longboat, bow to the whale, filling with ambergris. */
const createBoat = (amber: MeshLambertMaterial, lumpShape: BufferGeometry) => {
  const group = new Group()
  const oak = new MeshLambertMaterial({ color: '#8a5c30', side: DoubleSide })
  const pale = new MeshLambertMaterial({ color: '#c79f63' })
  const STATIONS = 14
  const RIBS = 8
  const spots: number[] = []
  const at = (i: number, j: number): [number, number, number] => {
    const x = (i / STATIONS) * 2 - 1
    const a = (j / RIBS) * Math.PI
    const wide = 2 * Math.sqrt(Math.max(0, 1 - Math.abs(x) ** 2.6))
    return [
      x * 6.2,
      1.5 + Math.abs(x) ** 3 * 0.9 - Math.sin(a) * 1.7 * (1 - Math.abs(x) ** 4 * 0.7),
      Math.cos(a) * wide,
    ]
  }
  for (let i = 0; i < STATIONS; i++)
    for (let j = 0; j < RIBS; j++) {
      const [a, b, c, d] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]
      spots.push(...a, ...b, ...c, ...a, ...c, ...d)
    }
  const shell = new BufferGeometry()
  shell.setAttribute('position', new BufferAttribute(new Float32Array(spots), 3))
  shell.computeVertexNormals()
  group.add(new Mesh(shell, oak))
  const bench = new BoxGeometry(0.7, 0.14, 3.5)
  for (const x of [-3, 0, 3]) {
    const mesh = new Mesh(bench, pale)
    mesh.position.set(x, 1.05, 0)
    group.add(mesh)
  }
  const oar = new CylinderGeometry(0.07, 0.07, 8, 6)
  for (const z of [-0.7, 0.9]) {
    const mesh = new Mesh(oar, pale)
    mesh.rotation.z = Math.PI / 2 - 0.03
    mesh.position.set(0.4, 1.3, z)
    group.add(mesh)
  }
  const HEAP = 20
  const heap = Array.from({ length: HEAP }, (_, i) => {
    const mesh = new Mesh(lumpShape, amber)
    mesh.position.set(
      ((i % 7) - 3) * 1.15,
      0.75 + Math.floor(i / 14) * 0.6,
      (Math.floor(i / 7) % 2) * 1.1 - 0.55,
    )
    mesh.rotation.set(i, i * 2, 0)
    mesh.scale.setScalar(0.62)
    group.add(mesh)
    return mesh
  })
  return {
    group,
    fill: (share: number) => {
      for (const [i, mesh] of heap.entries()) mesh.visible = i < Math.ceil(share * HEAP - 0.001)
    },
    dispose: () => {
      for (const thing of [oak, pale, shell, bench, oar]) thing.dispose()
    },
  }
}

export const createWhale3D = (
  canvas: HTMLCanvasElement,
  overlay: HTMLCanvasElement,
): AdventureStage<WhaleRun> => {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  })
  const scene = new Scene()
  const fog = new Fog(NOON.mist, 130, 900)
  scene.fog = fog
  const camera = new PerspectiveCamera(46, 1, 1, 5000)
  const air = new HemisphereLight('#e6eadb', '#5b6550', 1.9)
  const sun = new DirectionalLight('#fff0cf', 2.4)
  scene.add(air, sun, sun.target)
  const sky = createSky()
  const water = createWater({
    deep: '#39595b',
    shallow: '#6f8f88',
    foam: '#eef0e2',
    isRough: true,
    mist: { colour: NOON.mist, near: 170, far: 900 },
  })
  const whale = createWhaleBody()
  scene.add(sky.mesh, water.mesh, whale.group)

  const lumpShape = new IcosahedronGeometry(1, 1)
  const corners = lumpShape.getAttribute('position')
  for (let i = 0; i < corners.count; i++) {
    const [x, y, z] = [corners.getX(i), corners.getY(i), corners.getZ(i)]
    const bulge =
      0.8 + hash(Math.round(x * 90) + Math.round(y * 90) * 3.1 + Math.round(z * 90) * 7.7) * 0.4
    corners.setXYZ(i, x * bulge, y * bulge * 0.8, z * bulge)
  }
  lumpShape.computeVertexNormals()
  const amber = new MeshLambertMaterial({
    color: '#cdbb92',
    emissive: '#3d2c0e',
    flatShading: true,
  })
  const boat = createBoat(amber, lumpShape)
  boat.group.rotation.y = 0.12
  scene.add(boat.group)
  const lumps = new Map<number, Mesh>()

  const captain = createSailor(CAPTAIN)
  const mates = MATES.map((look) => createSailor(look))
  const sacks = [captain, ...mates].map((figure) => {
    figure.group.scale.setScalar(SIZE)
    figure.group.rotation.order = 'YZX'
    scene.add(figure.group)
    return Array.from({ length: WALKER.carries }, (_, i) => {
      const sack = new Mesh(lumpShape, amber)
      sack.scale.setScalar(0.24)
      sack.position.set(0.02 + (i % 2) * 0.08, 0.02 + i * 0.27, (i % 2) * 0.12 - 0.06)
      figure.hands.add(sack)
      return sack
    })
  })

  // Her own ship lying off, sails furled.
  const off = { ...vessel('fluyt', { x: -120, y: -330, heading: 0.4 }, 100, 30, 8, 0), sails: 0 }
  const ship = buildShip(off, PLAYER_LOOK)
  scene.add(ship.root)

  const puffs = createPuffs(1600, false, 0.4)
  scene.add(puffs.points)
  const pace = createPacer()
  const pen = createPen(overlay, camera)

  const eye = new Vector3()
  const look = new Vector3()
  const wantedEye = new Vector3()
  const wantedLook = new Vector3()
  let lastTime = Infinity
  let seedShown: number | undefined
  let steps: number[] = []
  let away = 0
  let shaking = 0

  /** The ground under a pair of feet: its back, or the water when that has closed over it. */
  const groundAt = (x: number, y: number): number =>
    Math.max(-1.6, backAt(x, y) + whale.group.position.y)

  const reset = (run: WhaleRun) => {
    for (const mesh of lumps.values()) scene.remove(mesh)
    lumps.clear()
    seedShown = run.seed
    eye.set(0, 0, 0)
    steps = [0, 0, 0, 0]
    away = 0
  }

  const sizeOf = ({ kind, strokes }: Lump): number =>
    kind === 'small' ? 0.85 : strokes > 0 ? 1.55 + strokes * 0.12 : 1.35

  const placeLumps = (run: WhaleRun) => {
    const seen = new Set<number>()
    for (const lump of run.lumps) {
      seen.add(lump.id)
      const mesh = lumps.get(lump.id) ?? new Mesh(lumpShape, amber)
      if (!lumps.has(lump.id)) {
        lumps.set(lump.id, mesh)
        mesh.rotation.y = lump.id * 1.9
        scene.add(mesh)
      }
      const size = sizeOf(lump)
      mesh.scale.setScalar(size)
      mesh.position.set(lump.x, groundAt(lump.x, lump.y) + size * 0.38, lump.y)
      mesh.visible = groundAt(lump.x, lump.y) > -1.2
    }
    for (const [id, mesh] of lumps) if (!seen.has(id)) mesh.visible = false
  }

  const poseMan = (
    figure: SailorFigure,
    index: number,
    man: { x: number; y: number; heading: number; speed: number; carrying: number },
    deed: 'none' | 'hew' | 'stoop' | 'freeze',
    run: WhaleRun,
    dt: number,
  ) => {
    const ground = groundAt(man.x, man.y)
    const isAfloat = ground < -0.9
    const effort = clamp01(man.speed / WALKER.speed) * 0.7 + (man.speed > 0.5 ? 0.3 : 0)
    steps[index] = (steps[index] ?? 0) + dt * (4 + man.speed * 0.75)
    const phase = steps[index]
    figure.group.position.set(man.x, isAfloat ? -1.5 : ground, man.y)
    const way = -man.heading
    const off = Math.atan2(
      Math.sin(way - figure.group.rotation.y),
      Math.cos(way - figure.group.rotation.y),
    )
    figure.group.rotation.y += off * Math.min(1, dt * 11)
    if (deed === 'freeze') figure.pose({ kind: 'freeze' })
    else if (deed === 'hew')
      figure.pose({ kind: 'hew', phase: run.captain.working / HEWING.seconds })
    else if (deed === 'stoop') figure.pose({ kind: 'stoop', phase: run.time })
    else if (isAfloat) figure.pose({ kind: 'swim', phase, effort: 0.4 })
    else figure.pose({ kind: 'walk', phase, effort, laden: man.carrying > 0 })
    for (const [i, sack] of (sacks[index] ?? []).entries()) sack.visible = i < man.carrying
  }

  const placeCamera = (run: WhaleRun, dt: number, width: number, tall: number) => {
    const aspect = width / tall
    const upright = clamp01((1.3 - aspect) / 0.8)
    const { x, y } = run.captain
    const waking = run.wokeAt !== undefined
    away += ((waking ? 1 : 0) - away) * Math.min(1, dt * 0.9)
    camera.aspect = aspect
    camera.fov = 46 + upright * 14
    const ground = Math.max(0, backAt(x, y))
    wantedEye.set(
      x * 0.98,
      ground + 15.5 + upright * 9.5 + away * 9,
      y + 25 + upright * 6 + away * 11,
    )
    wantedLook.set(x, ground + 2 - upright, y - 11 + upright * 4 + away * 6)
    if (run.end) {
      // The last look: far enough off to see what kind of island it was.
      wantedEye.set(-12 - upright * 18, 34 + upright * 40, 96 + upright * 90)
      wantedLook.set(-12 - upright * 18, 2, 0)
    }
    if (eye.lengthSq() === 0) {
      eye.copy(wantedEye)
      look.copy(wantedLook)
    } else {
      const k = 1 - Math.exp(-dt * (run.end ? 1.8 : 4))
      eye.lerp(wantedEye, k)
      look.lerp(wantedLook, k)
    }
    const quake = (isListening(run) || isAboutToListen(run) ? 0.09 : 0) + (waking ? 0.2 : 0)
    shaking += (quake - shaking) * Math.min(1, dt * 5)
    camera.position.set(
      eye.x + Math.sin(run.time * 43) * shaking,
      eye.y + Math.sin(run.time * 57) * shaking,
      eye.z,
    )
    camera.lookAt(look)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    sky.mesh.position.set(x, 0, y)
  }

  const setLight = (run: WhaleRun) => {
    const dusk = smooth(0.45, 1, run.time / DAYLIGHT)
    fog.color.copy(mixed(NOON.mist, EVENING.mist, dusk))
    const { uMist, uTop, uTime } = sky.material.uniforms
    uMist?.value.copy(fog.color)
    uTop?.value.copy(mixed(NOON.top, EVENING.top, dusk))
    if (uTime) uTime.value = run.time
    if (water.mesh.material instanceof ShaderMaterial)
      water.mesh.material.uniforms.uMist?.value.copy(fog.color)
    sun.color.copy(mixed('#fff0cf', '#ff9a52', dusk))
    sun.intensity = 2.4 - dusk * 0.5
    air.intensity = 1.9 - dusk * 0.75
    const { x, y } = run.captain
    sun.position.set(x - 120, 130 - dusk * 88, y + 60)
    sun.target.position.set(x, 0, y)
  }

  /** White water where its back meets the sea, climbing with it as it goes under. */
  const drawShore = (run: WhaleRun) => {
    const sunk = sunkOf(run)
    const drop = whale.group.position.y
    for (let i = 0; i < 170; i++) {
      const a = (i / 170) * Math.PI * 2
      // The waterline draws in as the dome goes down.
      const level = clamp01(-drop / WHALE_BACK.height)
      const r = Math.max(0, 1 - level ** 1.5) ** 0.45
      const wash = 0.02 * Math.sin(run.time * 1.4 + i * 1.7)
      const x = Math.cos(a) * WHALE_BACK.x * (1.08 * r + wash)
      const y = Math.sin(a) * WHALE_BACK.y * (1.14 * r + wash)
      puffs.push(
        x,
        0.25,
        y,
        2.6 + hash(i) * 2.4 + sunk * 5,
        FOAM,
        (0.34 + sunk * 0.3) * Math.min(1, r * 2),
      )
    }
  }

  /** The sea closing round the stem of its tail. */
  const drawWake = (run: WhaleRun) => {
    if (run.wokeAt === undefined) return
    const age = run.time - run.wokeAt
    for (let i = 0; i < 40; i++) {
      const a = hash(i) * Math.PI * 2
      const r = 4 + hash(i * 3) * 9 + Math.sin(run.time * 2 + i) * 1.5
      puffs.push(
        -68 + Math.cos(a) * r,
        0.4,
        Math.sin(a) * r,
        5 + hash(i * 5) * 4,
        FOAM,
        0.4 * clamp01(age / 3),
      )
    }
  }

  const drawSpout = (run: WhaleRun) => {
    const base = backAt(BLOWHOLE.x, BLOWHOLE.y) + whale.group.position.y
    if (isSteaming(run)) {
      for (let i = 0; i < 26; i++) {
        const life = (run.time * 1.6 + hash(i)) % 1
        puffs.push(
          BLOWHOLE.x + (hash(i * 3) - 0.5) * 3 * life,
          base + life * 4.5,
          BLOWHOLE.y + (hash(i * 5) - 0.5) * 3 * life,
          1 + life * 2.4,
          STEAM,
          0.5 * (1 - life),
        )
      }
    }
    const waking = run.wokeAt !== undefined && run.time - run.wokeAt < 3
    if (!isSpouting(run) && !waking) return
    for (let i = 0; i < 190; i++) {
      const life = (run.time * 0.95 + hash(i * 1.3)) % 1
      const out = 1.2 + life * (3 + hash(i * 7) * 7)
      const a = hash(i * 4.1) * Math.PI * 2
      puffs.push(
        BLOWHOLE.x + Math.cos(a) * out * life,
        base + 62 * life * (1 - life) * (0.55 + hash(i * 2.2) * 0.45),
        BLOWHOLE.y + Math.sin(a) * out * life,
        1.3 + life * 3,
        STEAM,
        0.62 * (1 - life * 0.75),
      )
    }
  }

  const drawDust = (run: WhaleRun) => {
    const { captain: man } = run
    if (man.speed > 3 && groundAt(man.x, man.y) > 0.4) {
      for (let i = 0; i < 9; i++) {
        const life = (run.time * 1.9 + i / 9) % 1
        puffs.push(
          man.x - Math.cos(man.heading) * life * 2.6 + (hash(i) - 0.5),
          groundAt(man.x, man.y) + 0.2 + life * 0.8,
          man.y - Math.sin(man.heading) * life * 2.6 + (hash(i * 3) - 0.5),
          0.6 + life * 1.3,
          DUST,
          0.4 * (1 - life),
        )
      }
    }
    for (const { kind, at } of run.news) {
      const age = run.time - at
      if (age > 0.7 || (kind !== 'stroke' && kind !== 'hewn' && kind !== 'doused')) continue
      const isWater = kind === 'doused'
      for (let i = 0; i < 22; i++) {
        const a = hash(i * 1.9) * Math.PI * 2
        const r = 0.4 + age * (3 + hash(i) * 5)
        puffs.push(
          man.x + Math.cos(man.heading) * 1.8 + Math.cos(a) * r,
          groundAt(man.x, man.y) + 1 + age * 7 * hash(i * 3) - age * age * 9,
          man.y + Math.sin(man.heading) * 1.8 + Math.sin(a) * r,
          isWater ? 1.6 : 0.45,
          isWater ? FOAM : CHIPS,
          0.9 * (1 - age / 0.7),
        )
      }
    }
  }

  const drawMarks = (run: WhaleRun, width: number, tall: number, ratio: number) => {
    if (!pen.begin(width, tall, ratio) || run.end) return
    const waking = run.wokeAt !== undefined
    const { captain: man } = run
    const boatAt = pen.project(BOAT.x, 6 + Math.sin(run.time * 2.6) * 0.3, BOAT.y + 5)
    if (!isAtBoat(run)) {
      if (boatAt && (man.carrying > 0 || waking)) pen.lozenge(boatAt, 10, '#f4e9cc')
      pen.pointer(BOAT.x, 1, BOAT.y + 4, waking ? '#e08a5a' : '#f4e9cc')
    }
    if (waking) return
    const hand = lumpAtHand(run)
    for (const lump of run.lumps) {
      const at = pen.project(lump.x, groundAt(lump.x, lump.y) + 3.4, lump.y)
      if (!at) continue
      const fits = man.carrying + LUMPS[lump.kind].armfuls <= WALKER.carries
      if (hand?.id === lump.id && fits && !man.isStill) {
        const done =
          lump.kind === 'great' && lump.strokes > 0
            ? (HEWING.strokes - lump.strokes + man.working / HEWING.seconds) / HEWING.strokes
            : man.working / WALKER.pick
        pen.ring(at, 15, done, '#f2c94c')
      } else if (fits)
        pen.lozenge(
          at,
          lump.kind === 'great' ? 9 : 6,
          lump.kind === 'great' ? '#f2c94c' : '#efe3bd',
        )
    }
    if (isSteaming(run)) {
      const ring = Array.from({ length: 26 }, (_, i) => {
        const a = (i / 26) * Math.PI * 2
        const x = BLOWHOLE.x + Math.cos(a) * BLOWHOLE.reach
        const y = BLOWHOLE.y + Math.sin(a) * BLOWHOLE.reach
        return { x, up: groundAt(x, y) + 0.3, y }
      })
      pen.shape(ring, {
        fill: 'rgba(178, 74, 40, 0.22)',
        line: 'rgba(255, 214, 170, 0.9)',
        dash: [8, 6],
      })
    }
    if (isAboutToListen(run) || isListening(run)) {
      const at = pen.project(man.x, groundAt(man.x, man.y) + 5.4, man.y)
      const left = isListening(run) ? 1 - (run.time - run.listening.at) / LISTENING.seconds : 1
      if (at && man.isStill) pen.ring(at, 15, left, '#f4e9cc')
      else if (at) pen.alarm(at)
    }
  }

  const render: AdventureStage<WhaleRun>['render'] = ({ run, width, height: tall, ratio }) => {
    if (seedShown !== run.seed || run.time < lastTime) reset(run)
    const dt = Math.min(0.1, Math.max(0, run.time - lastTime))
    lastTime = run.time
    pace(renderer, width, tall, ratio)
    const { captain: man } = run
    const sunk = sunkOf(run)

    whale.update({ time: run.time, stir: run.stir, sunk, isListening: isListening(run) })
    water.update(man.x, man.y, run.time, 0.6)
    setLight(run)
    placeLumps(run)
    const lump = lumpAtHand(run)
    const isWorking = man.working > 0 && man.speed < 4
    const deed = man.isStill
      ? 'freeze'
      : isWorking && lump
        ? lump.strokes > 0
          ? 'hew'
          : 'stoop'
        : 'none'
    if (lump && isWorking) {
      const way = -Math.atan2(lump.y - man.y, lump.x - man.x)
      captain.group.rotation.y = way
    }
    poseMan(
      captain,
      0,
      isWorking && lump ? { ...man, heading: Math.atan2(lump.y - man.y, lump.x - man.x) } : man,
      deed,
      run,
      dt,
    )
    for (const [i, mate] of run.mates.entries()) {
      const figure = mates[i]
      if (figure)
        poseMan(
          figure,
          i + 1,
          mate,
          man.isStill
            ? 'freeze'
            : mate.picking > 0 && mate.speed < 0.5 && mate.goal !== undefined
              ? 'stoop'
              : 'none',
          run,
          dt,
        )
    }

    const bob = Math.sin(run.time * 1.2) * 0.18
    boat.group.position.set(BOAT.x, 0.3 + bob, WHALE_BACK.y * 1.14 + 1.6)
    boat.group.rotation.z = Math.sin(run.time * 0.9) * 0.04
    boat.fill(run.stowed / ALL_ARMFULS)
    if (run.end === 'left')
      captain.group.position.set(BOAT.x + 1.5, 1.1 + bob, WHALE_BACK.y * 1.14 + 1.6)
    if (run.end || run.wokeAt !== undefined)
      for (const [i, mate] of run.mates.entries())
        if (Math.hypot(mate.x - BOAT.x, mate.y - BOAT.y) < BOAT.reach)
          mates[i]?.group.position.set(BOAT.x - 3.6 + i * 2.2, 1.1 + bob, WHALE_BACK.y * 1.14 + 1.6)
    poseShip(ship, off, 0.6, run.time, { sunk: 0, struck: true })

    puffs.clear()
    drawShore(run)
    drawWake(run)
    drawSpout(run)
    drawDust(run)
    placeCamera(run, dt, width, tall)
    puffs.commit((tall * renderer.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360)))
    renderer.render(scene, camera)
    drawMarks(run, width, tall, ratio)
  }

  return {
    render,
    dispose: () => {
      for (const thing of [sky, water, whale, boat, ship, captain, ...mates, puffs]) thing.dispose()
      lumpShape.dispose()
      amber.dispose()
      renderer.dispose()
    },
  }
}
