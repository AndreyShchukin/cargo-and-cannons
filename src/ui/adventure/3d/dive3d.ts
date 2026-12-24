import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Fog,
  Group,
  HemisphereLight,
  InstancedMesh,
  LatheGeometry,
  Line,
  LineBasicMaterial,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import { BELL, CHAIN_CRACKS, LOADS, SEA_FLOOR, SHARK } from '../../../data/galleon.ts'
import {
  isInBell,
  isSurgeNear,
  isSurging,
  kindOf,
  loadAtHand,
  type DiveRun,
  type LoadId,
} from '../../../engine/diving.ts'
import { createPuffs, type Rgb } from '../../battle/sea3d/puffs.ts'
import type { AdventureStage } from '../useAdventure.ts'
import { createLoadMaker } from './loads3d.ts'
import { createSailor } from './sailorFigure.ts'
import { bottomAt, createSeabed, restAt, sandAt } from './seabed.ts'
import { createShark, type SharkFigure } from './shark3d.ts'
import { clamp01, createPacer, createPen, hash } from './stageKit.ts'

/** The dive seen from behind and above the diver: the bell on its chain, the galleon beyond it. */

const DEEP = '#4d7473'
const FOAM: Rgb = [0.88, 0.95, 0.92]
const SILT: Rgb = [0.72, 0.68, 0.52]
const DIVER_SIZE = 1.75
/** The rim of the bell above the sand, and its height. */
const RIM = 3.4
const BELL_TALL = 6

const createWaterDome = () => {
  const geometry = new SphereGeometry(190, 20, 14)
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms: { uLow: { value: new Color(DEEP) }, uHigh: { value: new Color('#b7d0bd') } },
    vertexShader: /* glsl */ `
      varying vec3 vWay;
      void main() {
        vWay = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      precision mediump float;
      varying vec3 vWay;
      uniform vec3 uLow;
      uniform vec3 uHigh;
      void main() {
        float up = normalize(vWay).y;
        gl_FragColor = vec4(mix(uLow, uHigh, smoothstep(0.02, 0.75, up)), 1.0);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new Mesh(geometry, material)
  mesh.renderOrder = -1
  return { mesh, dispose: () => (geometry.dispose(), material.dispose()) }
}

/** Slanting shafts of sunlight. */
const createShafts = () => {
  const geometry = new PlaneGeometry(1, 1)
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vSeed;
      void main() {
        vUv = uv;
        vSeed = instanceMatrix[3].x;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      precision mediump float;
      varying vec2 vUv;
      varying float vSeed;
      uniform float uTime;
      void main() {
        float across = smoothstep(0.0, 0.5, vUv.x) * smoothstep(1.0, 0.5, vUv.x);
        float beat = 0.6 + 0.4 * sin(uTime * 0.5 + vSeed);
        gl_FragColor = vec4(vec3(0.95, 0.95, 0.78) * across * vUv.y * beat * 0.16, 1.0);
      }`,
  })
  const COUNT = 12
  const mesh = new InstancedMesh(geometry, material, COUNT)
  const matrix = new Matrix4()
  const lean = new Matrix4().makeRotationZ(-0.32)
  for (let i = 0; i < COUNT; i++) {
    matrix
      .makeTranslation(-60 + i * 11 + hash(i) * 6, 22, -34 + hash(i * 3) * 52)
      .multiply(lean)
      .multiply(new Matrix4().makeScale(4 + hash(i * 5) * 7, 64, 1))
    mesh.setMatrixAt(i, matrix)
  }
  mesh.frustumCulled = false
  mesh.renderOrder = 4
  return { mesh, material, dispose: () => (geometry.dispose(), material.dispose(), mesh.dispose()) }
}

const createBell = () => {
  const group = new Group()
  const oak = new MeshLambertMaterial({ color: '#8a6236', side: DoubleSide, transparent: true })
  const iron = new MeshLambertMaterial({ color: '#33393a' })
  const glow = new MeshBasicMaterial({ color: '#f3dfa0', transparent: true, opacity: 0.35 })
  const wall = new LatheGeometry(
    [
      [0.2, BELL_TALL],
      [1.5, BELL_TALL - 0.15],
      [2.2, BELL_TALL - 1.1],
      [2.8, 2.6],
      [3.4, 0],
    ].map(([r = 0, y = 0]) => new Vector2(r, y)),
    22,
  )
  const hoops = (
    [
      [3.42, 0.1],
      [2.88, 2.4],
      [2.28, 4.8],
    ] as const
  ).map(([r, y]) => ({ geometry: new TorusGeometry(r, 0.14, 6, 26), y }))
  const shell = new Mesh(wall, oak)
  group.add(shell)
  for (const { geometry, y } of hoops) {
    const hoop = new Mesh(geometry, iron)
    hoop.rotation.x = Math.PI / 2
    hoop.position.y = y
    group.add(hoop)
  }
  const waterline = new CylinderGeometry(3.1, 3.1, 0.08, 22)
  const surface = new Mesh(waterline, glow)
  surface.position.y = 0.7
  group.add(surface)
  // Weights hung from the rim, and a bench across for those who wait.
  const weight = new CylinderGeometry(0.4, 0.5, 0.9, 8)
  for (let i = 0; i < 6; i++) {
    const mesh = new Mesh(weight, iron)
    const a = (i / 6) * Math.PI * 2
    mesh.position.set(Math.cos(a) * 3.4, -0.7, Math.sin(a) * 3.4)
    group.add(mesh)
  }
  const link = new TorusGeometry(0.34, 0.1, 5, 10)
  const LINKS = 70
  const chain = new InstancedMesh(link, iron, LINKS)
  const matrix = new Matrix4()
  for (let i = 0; i < LINKS; i++) {
    matrix.makeRotationY(i % 2 === 0 ? 0 : Math.PI / 2).scale(new Vector3(0.8, 1.25, 0.8))
    matrix.setPosition(0, BELL_TALL + 0.4 + i * 0.66, 0)
    chain.setMatrixAt(i, matrix)
  }
  chain.frustumCulled = false
  group.add(chain)
  const lamp = new PointLight('#ffdf9a', 60, 22, 1.6)
  lamp.position.y = 1.5
  group.add(lamp)
  return {
    group,
    chain,
    shell: oak,
    dispose: () => {
      for (const thing of [oak, iron, glow, wall, waterline, weight, link, chain]) thing.dispose()
      for (const { geometry } of hoops) geometry.dispose()
    },
  }
}

/** A small fish swimming towards +x: a pinched body and a forked tail. */
const createFishShape = (): BufferGeometry => {
  const [nose, root, top, foot] = [
    [0.36, 0, 0],
    [-0.24, 0, 0],
    [0.06, 0.17, 0],
    [0.06, -0.15, 0],
  ] as const
  const sides = [0.07, -0.07].map((z) => [0.08, 0, z] as const)
  const faces = [
    ...sides.flatMap((side) => [
      nose,
      top,
      side,
      top,
      root,
      side,
      root,
      foot,
      side,
      foot,
      nose,
      side,
    ]),
    ...[root, [-0.46, 0.17, 0], [-0.38, 0, 0]],
    ...[root, [-0.38, 0, 0], [-0.46, -0.17, 0]],
  ]
  const shape = new BufferGeometry()
  shape.setAttribute('position', new BufferAttribute(new Float32Array(faces.flat()), 3))
  shape.computeVertexNormals()
  return shape
}

const ROPE_POINTS = 16

export const createDive3D = (
  canvas: HTMLCanvasElement,
  overlay: HTMLCanvasElement,
): AdventureStage<DiveRun> => {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  })
  const scene = new Scene()
  scene.fog = new Fog(DEEP, 34, 105)
  const camera = new PerspectiveCamera(48, 1, 0.5, 420)
  scene.add(new HemisphereLight('#d5ecdf', '#54604a', 2.1))
  const sun = new DirectionalLight('#fff1c8', 2.2)
  sun.position.set(-24, 60, 34)
  scene.add(sun)

  const dome = createWaterDome()
  const shafts = createShafts()
  const seabed = createSeabed()
  const bell = createBell()
  scene.add(dome.mesh, shafts.mesh, seabed.group, bell.group)
  bell.group.position.set(BELL.x, sandAt(BELL.x, BELL.y) + RIM, BELL.y)

  // Her own ship above, a dark hull against the light.
  const hullShape = new SphereGeometry(1, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)
  const hullPaint = new MeshBasicMaterial({ color: '#3a5a58', fog: false })
  const hull = new Mesh(hullShape, hullPaint)
  hull.scale.set(17, 7, 5)
  hull.position.set(BELL.x + 9, 56, BELL.y - 6)
  scene.add(hull)

  const diver = createSailor({
    skin: '#cf9a6e',
    breeches: '#e6d9b4',
    hair: '#3a2616',
    sash: '#8a3a1e',
  })
  diver.group.scale.setScalar(DIVER_SIZE)
  diver.group.rotation.order = 'YZX'
  scene.add(diver.group)
  // His mate keeps the bell, sitting on its bench.
  const mate = createSailor({ skin: '#c08a60', breeches: '#6b5a3c', hair: '#1f1712' })
  mate.group.scale.setScalar(1.5)
  mate.group.position.set(BELL.x - 1.3, bell.group.position.y - 1.2, BELL.y - 0.6)
  mate.pose({ kind: 'freeze' })
  scene.add(mate.group)

  const loadMaker = createLoadMaker()
  const placed = new Map<LoadId, Group>()
  const sharks: SharkFigure[] = []

  const ropeShape = new BufferGeometry()
  const ropeSpots = new BufferAttribute(new Float32Array(ROPE_POINTS * 3), 3)
  ropeShape.setAttribute('position', ropeSpots)
  const ropePaint = new LineBasicMaterial({ color: '#efe3bd' })
  const rope = new Line(ropeShape, ropePaint)
  rope.frustumCulled = false
  scene.add(rope)

  const FISH = 46
  const fishShape = createFishShape()
  const fishPaint = new MeshLambertMaterial({ color: '#c9c79c', side: DoubleSide })
  const fish = new InstancedMesh(fishShape, fishPaint, FISH)
  fish.frustumCulled = false
  scene.add(fish)

  const bubbles = createPuffs(900, false, 0.2)
  scene.add(bubbles.points)
  const pace = createPacer()
  const pen = createPen(overlay, camera)

  const eye = new Vector3()
  const look = new Vector3()
  let lastTime = Infinity
  let height = 0
  let pitch = 0
  let stroke = 0
  let effort = 0
  let turned = 0
  let sway = 0
  let tremble = 0
  let seedShown: number | undefined
  let worth = new Set<LoadId>()
  const matrix = new Matrix4()

  const settleLoads = (run: DiveRun) => {
    const all = [
      ...run.loads.map(({ id, x, y }) => ({ id, x, y, up: restAt(x, y) })),
      ...run.stowed.map((id, i) => ({
        id,
        x: BELL.x + Math.cos(i * 1.25 + 0.6) * 4.3,
        y: BELL.y + Math.sin(i * 1.25 + 0.6) * 4.3,
        up: sandAt(BELL.x, BELL.y) + 0.05,
      })),
    ]
    for (const { id, x, y, up } of all) {
      const known = placed.get(id)
      const model = known ?? loadMaker.make(kindOf(id))
      if (!known) {
        placed.set(id, model)
        model.rotation.y = hash(id.length + Number(id.at(-1)) * 3.7 + x) * 1.6 - 0.8
      }
      if (model.parent !== scene) scene.add(model)
      model.position.set(x, up, y)
      model.scale.setScalar(1.25)
      model.visible = run.end !== 'parted' || !run.stowed.includes(id)
    }
    const { carrying } = run.diver
    if (carrying) {
      const model = placed.get(carrying) ?? loadMaker.make(kindOf(carrying))
      placed.set(carrying, model)
      if (model.parent !== scene) scene.add(model)
      const c = Math.cos(run.diver.heading)
      const s = Math.sin(run.diver.heading)
      model.position.set(run.diver.x + c * 1.7, height - 1.2, run.diver.y + s * 1.7)
      model.scale.setScalar(1)
      model.visible = true
    }
    worth = new Set(run.loads.map(({ id }) => id))
  }

  const reset = (run: DiveRun) => {
    for (const model of placed.values()) scene.remove(model)
    placed.clear()
    seedShown = run.seed
    height = bell.group.position.y - 1.4
    eye.set(0, 0, 0)
    turned = -run.diver.heading
  }

  const placeCamera = (run: DiveRun, dt: number, width: number, tall: number) => {
    const aspect = width / tall
    const upright = clamp01((1.3 - aspect) / 0.8)
    camera.aspect = aspect
    camera.fov = 48 + upright * 14
    const { x, y } = run.diver
    const back = 25 + upright * 5
    const high = 17 + upright * 7
    const at = { x: x * 0.94, up: height + high, y: y + back }
    const to = { x: x * 0.97, up: height + 0.4 - upright, y: y - 5.5 }
    const bitten = run.news.findLast(({ kind }) => kind === 'bitten')
    const jolt = bitten && run.time - bitten.at < 0.5 ? (0.5 - (run.time - bitten.at)) * 1.6 : 0
    const shake = tremble * 0.16 + jolt
    if (eye.lengthSq() === 0) {
      eye.set(at.x, at.up, at.y)
      look.set(to.x, to.up, to.y)
    } else {
      const k = 1 - Math.exp(-dt * 4)
      eye.lerp(new Vector3(at.x, at.up, at.y), k)
      look.lerp(new Vector3(to.x, to.up, to.y), k)
    }
    camera.position.set(
      eye.x + Math.sin(run.time * 41) * shake,
      eye.y + Math.sin(run.time * 53) * shake,
      eye.z,
    )
    camera.lookAt(look)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    dome.mesh.position.set(eye.x, 0, eye.z)
  }

  const bubble = (x: number, up: number, y: number, seed: number, time: number, count: number) => {
    for (let i = 0; i < count; i++) {
      const life = (time * 0.32 + hash(seed + i * 3.1)) % 1
      bubbles.push(
        x + Math.sin(time * 3 + i * 2) * 0.35 * life * 3,
        up + life * 17,
        y + Math.cos(time * 2.4 + i) * 0.3 * life * 3,
        0.22 + life * 0.5 + hash(i + seed) * 0.25,
        FOAM,
        0.62 * (1 - life),
      )
    }
  }

  const drawSurge = (run: DiveRun) => {
    const near = isSurgeNear(run)
    if (!near && !isSurging(run)) return
    const share = near ? 0.35 : 1
    const c = Math.cos(run.surge.way)
    for (let i = 0; i < 170; i++) {
      const run01 = (run.time * (near ? 0.25 : 0.95) + hash(i * 1.9)) % 1
      const x = run.diver.x + c * (run01 * 90 - 45)
      const y = run.diver.y - 22 + hash(i * 4.7) * 40
      bubbles.push(
        x,
        sandAt(x, y) + hash(i * 2.3) * 9,
        y,
        1.4 + hash(i) * 3.4,
        SILT,
        0.3 * share * Math.sin(run01 * Math.PI),
      )
    }
  }

  const drawSharks = (run: DiveRun, dt: number) => {
    for (const [i, shark] of run.sharks.entries()) {
      const figure = sharks[i] ?? createShark()
      if (!sharks[i]) {
        sharks[i] = figure
        scene.add(figure.group)
        figure.group.position.set(shark.x, 9, shark.y)
      }
      const isHunting = shark.mood === 'turning' || shark.mood === 'charging'
      const wanted = isHunting ? height : Math.max(8.5, bottomAt(shark.x, shark.y) + 3)
      const up = figure.group.position.y + (wanted - figure.group.position.y) * Math.min(1, dt * 3)
      figure.group.position.set(shark.x, up, shark.y)
      const way = -shark.heading
      const off = Math.atan2(
        Math.sin(way - figure.group.rotation.y),
        Math.cos(way - figure.group.rotation.y),
      )
      figure.group.rotation.y += off * Math.min(1, dt * 7)
      figure.group.scale.setScalar(1.15)
      figure.swim(run.time + i, shark.mood === 'charging' ? 1 : 0.15, isHunting ? 1 : 0)
    }
    for (const spare of sharks.slice(run.sharks.length)) spare.group.visible = false
  }

  const drawMarks = (run: DiveRun, width: number, tall: number, ratio: number) => {
    if (!pen.begin(width, tall, ratio) || run.end) return
    const hand = loadAtHand(run)
    for (const load of run.loads) {
      const up = restAt(load.x, load.y)
      const at = pen.project(load.x, up + 3.1 + Math.sin(run.time * 2.4 + load.x) * 0.2, load.y)
      if (!at) continue
      if (hand?.id === load.id)
        pen.ring(at, 15, run.diver.grabbing / LOADS[load.kind].grab, '#f2c94c')
      else
        pen.lozenge(
          at,
          7,
          load.kind === 'cabin' ? '#f2c94c' : load.kind === 'guns' ? '#c99a52' : '#e9ece2',
        )
    }
    for (const shark of run.sharks) {
      if (shark.mood === 'charging') {
        const left = SHARK.charge * Math.max(0, SHARK.chargeSeconds - (run.time - shark.since))
        const [c, s] = [Math.cos(shark.heading), Math.sin(shark.heading)]
        const corner = (along: number, out: number) => ({
          x: shark.x + c * along - s * out,
          up: height - 1,
          y: shark.y + s * along + c * out,
        })
        pen.shape(
          [
            corner(2, -SHARK.bite),
            corner(left, -SHARK.bite),
            corner(left, SHARK.bite),
            corner(2, SHARK.bite),
          ],
          { fill: 'rgba(178, 74, 40, 0.28)', line: 'rgba(255, 200, 160, 0.8)', dash: [8, 6] },
        )
      }
      if (shark.mood === 'turning' || shark.mood === 'charging') {
        const at = pen.project(shark.x, height + 4, shark.y)
        if (at) pen.alarm(at)
        pen.pointer(shark.x, height, shark.y, '#b8623c')
      }
    }
    if (!isInBell(run)) pen.pointer(BELL.x, bell.group.position.y + 3, BELL.y, '#f4e9cc')
  }

  const render: AdventureStage<DiveRun>['render'] = ({ run, width, height: tall, ratio }) => {
    if (seedShown !== run.seed || run.time < lastTime) reset(run)
    const dt = Math.min(0.1, Math.max(0, run.time - lastTime))
    lastTime = run.time
    pace(renderer, width, tall, ratio)

    const surging = isSurging(run)
    const lean = surging
      ? Math.cos(run.surge.way)
      : isSurgeNear(run)
        ? Math.cos(run.surge.way) * 0.25
        : 0
    sway += (lean - sway) * Math.min(1, dt * 2.4)
    tremble += ((surging ? 1 : 0) - tremble) * Math.min(1, dt * 3)
    seabed.update(run.time, sway)
    const time = shafts.material.uniforms.uTime
    if (time) time.value = run.time

    // The diver keeps clear of the sand and the hulk, and rises into the bell.
    const { diver: man } = run
    const inBell = isInBell(run)
    const wanted = inBell
      ? bell.group.position.y - 1.5
      : Math.max(bottomAt(man.x, man.y) + 1.7, sandAt(man.x, man.y) + 2.1)
    const before = height
    height += (wanted - height) * Math.min(1, dt * 4.5)
    const climb = dt > 0 ? (height - before) / dt : 0
    effort += (Math.min(1, man.speed / 7) - effort) * Math.min(1, dt * 5)
    stroke += dt * (2.4 + effort * (run.time < man.spurtUntil ? 14 : 5.5))
    pitch += (Math.atan2(climb, Math.max(4, man.speed)) * 0.7 - pitch) * Math.min(1, dt * 5)
    turned +=
      Math.atan2(Math.sin(-man.heading - turned), Math.cos(-man.heading - turned)) *
      Math.min(1, dt * 9)
    diver.group.position.set(man.x, height - 1.2 * DIVER_SIZE, man.y)
    diver.group.rotation.set(sway * 0.25, turned, pitch)
    if (man.isHauled) diver.pose({ kind: 'freeze' })
    else if (loadAtHand(run) && man.speed < 2) diver.pose({ kind: 'stoop', phase: run.time })
    else diver.pose({ kind: 'swim', phase: stroke, effort })

    // The bell swings on its chain; when that parts, it falls over where it hung.
    const parted = run.end === 'parted'
    const rest = sandAt(BELL.x, BELL.y) + RIM
    bell.group.rotation.set(
      Math.sin(run.time * 0.9) * 0.015,
      0,
      parted
        ? Math.min(1.15, bell.group.rotation.z + dt * 0.9)
        : -sway * 0.12 + Math.sin(run.time * 1.3) * 0.012,
    )
    bell.group.position.y = parted
      ? Math.max(rest - RIM + 1.4, bell.group.position.y - dt * 4)
      : run.end === 'raised'
        ? bell.group.position.y + dt * 9
        : rest
    bell.chain.visible = !parted
    // It turns to glass when it hides the diver.
    const isHidden = Math.abs(man.x - BELL.x) < 5 && man.y < BELL.y && man.y > BELL.y - 17
    bell.shell.opacity +=
      ((inBell || isHidden ? 0.35 : 1) - bell.shell.opacity) * Math.min(1, dt * 5)
    mate.group.position.y = bell.group.position.y - 1.2
    mate.group.visible = !parted
    if (run.end === 'raised') {
      height = bell.group.position.y - 1.5
      diver.group.position.y = height - 1.2 * DIVER_SIZE
    }
    if (run.chain < CHAIN_CRACKS && !run.end)
      bell.group.position.x = BELL.x + Math.sin(run.time * 37) * 0.05

    settleLoads(run)
    seabed.setGleam(worth.has('cabin-0'))
    drawSharks(run, dt)

    const top = bell.group.position.y + 0.8
    for (let i = 0; i < ROPE_POINTS; i++) {
      const t = i / (ROPE_POINTS - 1)
      const sag = Math.sin(t * Math.PI) * (man.isHauled ? 0 : 1.4)
      ropeSpots.setXYZ(
        i,
        BELL.x + (man.x - BELL.x) * t + sway * Math.sin(t * Math.PI) * 2.4,
        Math.max(
          top + (height - top) * t - sag,
          bottomAt(BELL.x + (man.x - BELL.x) * t, BELL.y + (man.y - BELL.y) * t) + 0.25,
        ),
        BELL.y + (man.y - BELL.y) * t,
      )
    }
    ropeSpots.needsUpdate = true
    rope.visible = !run.end

    for (let i = 0; i < FISH; i++) {
      const school = i % 3
      const a = run.time * (0.16 + school * 0.03) + school * 2.2 + hash(i) * 0.5
      const r = 0.45 + school * 0.2 + hash(i * 3) * 0.12
      const [x, y] = [Math.cos(a) * SEA_FLOOR.x * r, Math.sin(a) * SEA_FLOOR.y * r]
      matrix.makeRotationY(-(a + Math.PI / 2) + Math.sin(run.time * 6 + i) * 0.25)
      matrix.setPosition(x, 9.5 + school * 2 + hash(i * 7) * 3 + Math.sin(run.time + i) * 0.4, y)
      fish.setMatrixAt(i, matrix)
    }
    fish.instanceMatrix.needsUpdate = true

    bubbles.clear()
    if (!inBell && !run.end)
      bubble(man.x, height + 0.6, man.y, 3, run.time, 5 + Math.round((1 - man.breath / 18) * 9))
    bubble(BELL.x + 3, bell.group.position.y + 0.5, BELL.y, 11, run.time, parted ? 40 : 7)
    for (let i = 0; i < 60; i++) {
      // Specks hanging in the light.
      const x = man.x + ((hash(i * 2.1) * 70 + run.time * 0.5 + sway * 6) % 70) - 35
      bubbles.push(x, 1 + hash(i * 3.3) * 17, man.y - 25 + hash(i * 5.9) * 45, 0.16, FOAM, 0.4)
    }
    for (const { kind, at } of run.news) {
      const age = run.time - at
      if (age > 1 || (kind !== 'grabbed' && kind !== 'bitten')) continue
      for (let i = 0; i < 16; i++)
        bubbles.push(
          man.x + (hash(i) - 0.5) * 7 * age,
          height - 1 + hash(i * 3) * 3 * age,
          man.y + (hash(i * 5) - 0.5) * 7 * age,
          1.4 + age * 2,
          kind === 'grabbed' ? SILT : FOAM,
          0.5 * (1 - age),
        )
    }
    drawSurge(run)

    placeCamera(run, dt, width, tall)
    bubbles.commit((tall * renderer.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360)))
    renderer.render(scene, camera)
    drawMarks(run, width, tall, ratio)
  }

  return {
    render,
    dispose: () => {
      for (const thing of [dome, shafts, seabed, bell, diver, mate, loadMaker, bubbles, ...sharks])
        thing.dispose()
      for (const thing of [hullShape, hullPaint, ropeShape, ropePaint, fishShape, fishPaint, fish])
        thing.dispose()
      renderer.dispose()
    },
  }
}
