import {
  BackSide,
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  PerspectiveCamera,
  PointLight,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  WebGLRenderer,
} from 'three'
import { ARM_LENGTH, HEAD_WIDTH, SLAM } from '../../../data/kraken.ts'
import { BROADSIDE_ARC } from '../../../data/liveBattle.ts'
import {
  canBeHit,
  grippingArm,
  isUnderBlow,
  krakenTarget,
  type Arm,
  type KrakenFight,
} from '../../../engine/kraken.ts'
import {
  BROADSIDES,
  beamOf,
  gunsOn,
  reachOf,
  turnBetween,
  type Ball,
  type Flash,
} from '../../../engine/liveBattle.ts'
import type { ShipLook } from '../../ships/shipLooks.ts'
import { createDeckHands } from './deckHands.ts'
import { createKrakenBody } from './krakenBody.ts'
import { createPuffs, type Rgb } from './puffs.ts'
import { buildShip, poseShip, type ShipModel } from './shipModel.ts'
import { createWater } from './water.ts'

/**
 * The fight with the Kraken seen from over our own stern: low enough that the
 * arms tower over the masts, with mist closing in behind them. A flat canvas
 * over the scene carries what the captain needs to read: the guns' arcs, the
 * strip a blow will fall on, and how much each arm can still take.
 */
export type Kraken3D = {
  render: (frame: KrakenFrame) => void
  /** The arm under this point of the canvas (CSS pixels). */
  pickArm: (x: number, y: number) => number | undefined
  dispose: () => void
}

export type KrakenFrame = {
  fight: KrakenFight
  width: number
  height: number
  ratio: number
  look: ShipLook
}

const MIST = '#7d8d86'
const SMOKE: Rgb = [0.86, 0.85, 0.8]
const FIRE: Rgb = [1, 0.72, 0.36]
const FOAM: Rgb = [0.9, 0.91, 0.87]
const INK: Rgb = [0.13, 0.11, 0.13]
const HUMOUR: Rgb = [0.3, 0.17, 0.2]
const GILT: Rgb = [0.91, 0.77, 0.43]
const LANTERN: Rgb = [1, 0.75, 0.4]
/** Seconds the view shakes after a blow. */
const SHAKE_SECONDS = 0.5

const hash = (n: number): number => {
  const h = Math.sin(n * 12.9898) * 43758.5453
  return h - Math.floor(h)
}
const clamp01 = (v: number): number => Math.min(1, Math.max(0, v))

/** Low cloud over the mist, a paler patch where the sun is going down. */
const createSky = () => {
  const geometry = new SphereGeometry(1, 24, 16)
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uMist: { value: new Color(MIST) },
      uTop: { value: new Color('#36474a') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWay;
      void main() {
        vWay = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision mediump float;
      varying vec3 vWay;
      uniform float uTime;
      uniform vec3 uMist;
      uniform vec3 uTop;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.7, 31.7))) * 437.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }
      void main() {
        vec3 way = normalize(vWay);
        float up = max(0.0, way.y);
        vec2 p = way.xz / (up + 0.18) * 1.6 + uTime * 0.02;
        float cloud = noise(p) * 0.6 + noise(p * 2.3) * 0.4;
        vec3 colour = mix(uMist, uTop, smoothstep(0.02, 0.5, up));
        colour = mix(colour, uMist * 1.12, cloud * smoothstep(0.03, 0.2, up) * 0.45);
        gl_FragColor = vec4(colour, 1.0);
        #include <colorspace_fragment>
      }
    `,
  })
  const mesh = new Mesh(geometry, material)
  mesh.scale.setScalar(2400)
  mesh.renderOrder = -1
  mesh.frustumCulled = false
  return { mesh, material, dispose: () => (geometry.dispose(), material.dispose()) }
}

export const createKraken3D = (canvas: HTMLCanvasElement, overlay: HTMLCanvasElement): Kraken3D => {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  })
  const scene = new Scene()
  scene.fog = new Fog(MIST, 330, 900)
  const camera = new PerspectiveCamera(46, 1, 4, 5000)
  scene.add(new HemisphereLight('#dfe6dd', '#33433f', 1.5))
  const sun = new DirectionalLight('#ffe2b4', 2.3)
  scene.add(sun, sun.target)
  const lantern = new PointLight('#ffb35c', 260, 90, 1.7)
  scene.add(lantern)

  const sky = createSky()
  scene.add(sky.mesh)
  const water = createWater({
    deep: '#263f42',
    shallow: '#587670',
    foam: '#dfe3d6',
    isRough: true,
    mist: { colour: MIST, near: 260, far: 820 },
  })
  scene.add(water.mesh)
  const smoke = createPuffs(2600, false, 0.7)
  const glow = createPuffs(300, true, 0.7)
  scene.add(smoke.points, glow.points)
  const hands = createDeckHands()
  scene.add(hands.group)

  const BALLS = 200
  const ballGeometry = new SphereGeometry(1.5, 8, 6)
  const ballMaterial = new MeshLambertMaterial({ color: '#1d1a17' })
  const balls = new InstancedMesh(ballGeometry, ballMaterial, BALLS)
  balls.frustumCulled = false
  scene.add(balls)
  const matrix = new Matrix4()

  let ship: ShipModel | undefined
  let body: ReturnType<typeof createKrakenBody> | undefined
  let lastTime = Infinity
  let wake: { x: number; y: number; t: number }[] = []
  /** The way the camera looks, following the ship's heading a little late. */
  let facing: number | undefined
  let near = 0
  /** How far the view has drawn back to take in the head. */
  let away = 0
  let ratioCap = Number.POSITIVE_INFINITY
  let slowFrames = 0
  let lastFrameAt = 0
  let size = { width: 1, height: 1 }
  let shown: KrakenFight | undefined

  const ctx = overlay.getContext('2d')
  const point = new Vector3()
  const target = new Vector3()

  const project = (x: number, up: number, y: number): { x: number; y: number } | undefined => {
    point.set(x, up, y).applyMatrix4(camera.matrixWorldInverse)
    if (point.z > -4) return undefined
    point.applyMatrix4(camera.projectionMatrix)
    return { x: ((point.x + 1) / 2) * size.width, y: ((1 - point.y) / 2) * size.height }
  }

  const build = (fight: KrakenFight, look: ShipLook) => {
    if (ship) {
      scene.remove(ship.root, ship.shadow)
      ship.dispose()
    }
    if (body) {
      scene.remove(body.group)
      body.dispose()
    }
    ship = buildShip(fight.us, look)
    body = createKrakenBody(fight.arms.length)
    scene.add(ship.root, ship.shadow, body.group)
    wake = []
    facing = undefined
  }

  /** Over the stern, high enough to see both beams; closer while an arm has the ship, turned a little to the head. */
  const placeCamera = (fight: KrakenFight, dt: number) => {
    const { us, head } = fight
    const aspect = size.width / size.height
    const upright = clamp01((1.25 - aspect) / 0.75)
    const toHead = turnBetween(us.heading, Math.atan2(head.y - us.y, head.x - us.x))
    const watching = head.state === 'up' || head.state === 'rising' || head.state === 'dying'
    const grip = grippingArm(fight)
    // Seized, the view swings round to the open side, so the coil and the men at it are in plain sight.
    const aside = grip ? (grip.hold?.side === 'port' ? 0.75 : -0.75) : 0
    const wanted =
      us.heading + (aside || (watching ? Math.max(-1.3, Math.min(1.3, toHead * (0.62 + upright * 0.28))) : 0))
    facing =
      facing === undefined ? wanted : facing + turnBetween(facing, wanted) * Math.min(1, dt * 2.2)
    near += ((grip ? 1 : 0) - near) * Math.min(1, dt * 1.8)
    away += ((watching && !grip ? 1 : 0) - away) * Math.min(1, dt * 1.5)
    const back = (150 + upright * 66) * (1 - near * 0.4 + away * 0.16)
    const high = (88 + upright * 118) * (1 - near * 0.12 + away * 0.05)
    const lead = (52 - upright * 22) * (1 - near * 0.75) - near * clamp01((aspect - 1.9) * 4) * 16
    camera.fov = 46 + upright * 14
    camera.aspect = aspect
    const c = Math.cos(facing)
    const s = Math.sin(facing)
    const blow = [...fight.news]
      .reverse()
      .find(({ kind }) => kind === 'slam' || kind === 'bitten' || kind === 'swept')
    const since = blow ? fight.time - blow.at : Infinity
    const jolt = since < SHAKE_SECONDS ? (1 - since / SHAKE_SECONDS) * 3.5 : 0
    camera.position.set(
      us.x - c * back + Math.sin(fight.time * 61) * jolt,
      high + Math.sin(fight.time * 0.7) * 1.2 + Math.sin(fight.time * 73) * jolt,
      us.y - s * back,
    )
    camera.lookAt(target.set(us.x + c * lead, 8 + near * 4, us.y + s * lead))
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    // The low sun stands off the port bow and rakes the arms from the side.
    sun.position.set(us.x + c * 260 + s * 420, 330, us.y + s * 260 - c * 420)
    sun.target.position.set(us.x, 0, us.y)
    sky.mesh.position.set(us.x, 0, us.y)
  }

  const foamRing = (
    x: number,
    y: number,
    radius: number,
    time: number,
    strength: number,
    seed: number,
  ) => {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + Math.sin(time * 0.8 + seed) * 0.3
      const r = radius * (0.85 + 0.3 * hash(i + seed) + 0.12 * Math.sin(time * 3 + i * 2))
      smoke.push(
        x + Math.cos(a) * r,
        0.6,
        y + Math.sin(a) * r,
        radius * (0.55 + hash(i * 3 + seed) * 0.4),
        FOAM,
        0.42 * strength,
      )
    }
  }

  /** The sea about an arm: boiling where one comes up, white round its root, spray where it strikes. */
  const churn = (arm: Arm, time: number) => {
    const age = time - arm.since
    const share = clamp01(age / Math.max(0.01, arm.until - arm.since))
    if (arm.state === 'below' || arm.state === 'gone') return
    if (arm.state === 'grip') return foamRing(arm.x, arm.y, 9, time, 0.8, arm.id)
    const strength =
      arm.state === 'rising'
        ? 1.3
        : arm.state === 'diving' || arm.state === 'severed'
          ? 1 - share * 0.6
          : 0.8
    foamRing(arm.x, arm.y, arm.state === 'rising' ? 7 + share * 8 : 11, time, strength, arm.id)
    if (arm.state === 'rising') {
      // Water running off it as it climbs.
      for (let i = 0; i < 14; i++) {
        const j = hash(i * 7.1 + arm.id + Math.floor(time * 9) * 0.37)
        const fall = (time * 1.4 + j) % 1
        const a = j * 40
        smoke.push(
          arm.x + Math.cos(a) * 7,
          (1 - fall) * 60 * share,
          arm.y + Math.sin(a) * 7,
          3.5,
          FOAM,
          0.5 * (1 - fall),
        )
      }
    }
    if (arm.state === 'down' && age < 1.1) {
      const c = Math.cos(arm.aim)
      const s = Math.sin(arm.aim)
      for (let i = 0; i < 44; i++) {
        const j = hash(i + arm.since)
        const along = (i / 44) * ARM_LENGTH
        const side = i % 2 === 0 ? 1 : -1
        const out = side * (5 + age * (16 + j * 18))
        const up = Math.max(0, age * (30 + j * 30) - age * age * 48)
        smoke.push(
          arm.x + c * along - s * out,
          up,
          arm.y + s * along + c * out,
          5 + age * 12,
          FOAM,
          0.75 * (1 - age / 1.1),
        )
      }
    }
    if (arm.state === 'severed' && age < 1.6) {
      for (let i = 0; i < 12; i++) {
        const j = hash(i * 3 + arm.since)
        const a = j * 60
        const r = 4 + age * (10 + j * 12)
        smoke.push(
          arm.x + Math.cos(a) * r,
          Math.max(0, 26 + age * 14 - age * age * 34 + j * 8),
          arm.y + Math.sin(a) * r,
          5 + age * 6,
          HUMOUR,
          0.7 * (1 - age / 1.6),
        )
      }
    }
  }

  const drawHeadSea = (fight: KrakenFight) => {
    const { head, time } = fight
    if (head.state === 'below') return
    const age = time - head.since
    const fade =
      head.state === 'dying'
        ? 1 - clamp01((age - 4) / 2)
        : head.state === 'diving'
          ? 1 - clamp01(age / 1.8)
          : 1
    foamRing(head.x, head.y, 27, time, fade, 5)
    foamRing(head.x, head.y, 40, time * 0.7, fade * 0.6, 9)
    // The sea turning about it, in long arms of foam.
    for (let i = 0; i < 96; i++) {
      const t = (Math.floor(i / 3) + hash(i)) / 32
      const r = 44 + t * 92 + (hash(i * 5) - 0.5) * 9
      const a = -time * 0.9 + (i % 3) * 2.1 + t * 3.2 + (hash(i * 7) - 0.5) * 0.16
      smoke.push(
        head.x + Math.cos(a) * r,
        0.5,
        head.y + Math.sin(a) * r,
        8 + hash(i * 3) * 12,
        FOAM,
        0.24 * (1 - t) * fade,
      )
    }
    // Ink spreading on the water when it goes down or dies.
    if (head.state === 'diving' || head.state === 'dying') {
      for (let i = 0; i < 26; i++) {
        const j = hash(i * 2.3)
        const r = Math.min(60, age * 22) * Math.sqrt(j)
        smoke.push(
          head.x + Math.cos(i * 2.4) * r,
          0.8,
          head.y + Math.sin(i * 2.4) * r,
          22,
          INK,
          0.4 * fade,
        )
      }
    }
  }

  const drawFlash = (flash: Flash, fight: KrakenFight) => {
    const age = fight.time - flash.born
    const wx = Math.cos(fight.wind)
    const wy = Math.sin(fight.wind)
    if (flash.kind === 'smoke') {
      if (age > 1.6) return
      const t = age / 1.6
      for (let i = 0; i < 4; i++) {
        const j = hash(flash.born * 7 + i + flash.x)
        const drift = age * (9 + j * 7)
        smoke.push(
          flash.x + wx * drift + (j - 0.5) * 8,
          5 + age * (4 + i),
          flash.y + wy * drift + (hash(j * 9) - 0.5) * 8,
          7 + t * (16 + i * 3),
          SMOKE,
          0.75 * (1 - t),
        )
      }
      if (age < 0.16) glow.push(flash.x, 5, flash.y, 20 - age * 50, FIRE, 1 - age / 0.16)
    } else if (flash.kind === 'splash') {
      if (age > 1) return
      for (let i = 0; i < 6; i++) {
        const j = hash(flash.born * 3 + i)
        smoke.push(
          flash.x + (j - 0.5) * 3,
          4 * age * (1 - age) * (12 + j * 10),
          flash.y + (hash(j) - 0.5) * 3,
          3 + age * 5,
          FOAM,
          0.9 * (1 - age),
        )
      }
    } else {
      if (age > 1) return
      if (age < 0.2) glow.push(flash.x, 14, flash.y, 16, FIRE, 1 - age / 0.2)
      for (let i = 0; i < 8; i++) {
        const j = hash(flash.born * 5 + i)
        const a = i * 0.8 + j
        const r = age * (10 + j * 14)
        smoke.push(
          flash.x + Math.cos(a) * r,
          14 + age * 14 - age * age * 34 * (0.6 + j),
          flash.y + Math.sin(a) * r,
          2.6 + j * 2,
          HUMOUR,
          1 - age,
        )
      }
    }
  }

  const placeBalls = (list: readonly Ball[]) => {
    let n = 0
    const put = (x: number, up: number, y: number, scale: number) => {
      if (n >= BALLS) return
      balls.setMatrixAt(n++, matrix.makeScale(scale, scale, scale).setPosition(x, up, y))
    }
    for (const ball of list) {
      if (ball.wait > 0) continue
      const flown = Math.max(0, ball.range - ball.left)
      const f = ball.range > 0 ? Math.min(1, flown / ball.range) : 1
      const up = 6 * (1 - f) + 48 * f * (1 - f)
      const speed = Math.hypot(ball.vx, ball.vy) || 1
      for (let i = 1; i <= 4; i++) {
        const back = i * 5
        smoke.push(
          ball.x - (ball.vx / speed) * back,
          up,
          ball.y - (ball.vy / speed) * back,
          3 - i * 0.5,
          GILT,
          0.6 - i * 0.12,
        )
      }
      if (ball.shot === 'chain') {
        const spin = flown * 0.11 + ball.range
        put(ball.x + Math.cos(spin) * 3.5, up, ball.y + Math.sin(spin) * 3.5, 0.85)
        put(ball.x - Math.cos(spin) * 3.5, up, ball.y - Math.sin(spin) * 3.5, 0.85)
      } else put(ball.x, up, ball.y, 1.1)
    }
    balls.count = n
    balls.instanceMatrix.needsUpdate = true
  }

  const render: Kraken3D['render'] = ({ fight, width, height, ratio, look }) => {
    if (!ship || !body || fight.time < lastTime) build(fight, look)
    const dt = Math.min(0.1, Math.max(0, fight.time - lastTime))
    lastTime = fight.time
    shown = fight
    if (!ship || !body) return
    size = { width, height }
    const { us, time } = fight

    const now = performance.now()
    const interval = now - lastFrameAt
    lastFrameAt = now
    // Frames slower than about 30 a second, many in a row, step the resolution down.
    if (interval > 34 && interval < 500) slowFrames++
    else slowFrames = Math.max(0, slowFrames - 2)
    if (slowFrames > 45) {
      ratioCap = Math.max(1, Math.min(ratioCap, ratio) - 0.4)
      slowFrames = 0
    }
    renderer.setPixelRatio(Math.min(ratio, ratioCap))
    renderer.setSize(width, height, false)

    placeCamera(fight, dt)
    water.update(us.x, us.y, time, fight.wind)
    const skyTime = sky.material.uniforms.uTime
    if (skyTime) skyTime.value = time

    const grip = grippingArm(fight)
    // With an arm across the deck the sails are clewed up, and the crew has room to swing.
    poseShip(ship, us, fight.wind, time, { sunk: 0, struck: grip !== undefined })
    const pulled = grip?.hold ? (grip.hold.side === 'port' ? -1 : 1) * 0.09 : 0
    ship.body.rotation.x += pulled * near + Math.sin(time * 1.1) * 0.03
    ship.body.rotation.z += Math.sin(time * 0.8) * 0.025
    ship.shadow.position.set(us.x + 4, 0.1, us.y + 5)
    ship.shadow.rotation.y = -us.heading
    body.update({ arms: fight.arms, head: fight.head, ship: us, deck: ship.deck, time, dt })
    hands.update({
      ship: us,
      deck: ship.deck,
      plan: ship.plan,
      grip,
      chopping: fight.chopping,
      time,
    })
    const sternX = us.x - Math.cos(us.heading) * us.length * 0.49
    const sternY = us.y - Math.sin(us.heading) * us.length * 0.49
    lantern.position.set(sternX, ship.deck + 12, sternY)

    smoke.clear()
    glow.clear()
    glow.push(sternX, ship.deck + 9, sternY, 6 + Math.sin(time * 9) * 0.4, LANTERN, 0.5)
    glow.push(sternX, ship.deck + 9, sternY, 2, LANTERN, 0.9)
    drawWake(fight)
    for (const arm of fight.arms) churn(arm, time)
    drawHeadSea(fight)
    // Shreds of mist blowing across the water.
    for (let i = 0; i < 26; i++) {
      const a = hash(i) * Math.PI * 2
      const r = 130 + hash(i * 3) * 260
      const blow = ((time * 6 + hash(i * 5) * 400) % 400) - 200
      smoke.push(
        us.x + Math.cos(a) * r + Math.cos(fight.wind) * blow,
        9 + hash(i * 7) * 12,
        us.y + Math.sin(a) * r + Math.sin(fight.wind) * blow,
        90,
        [0.55, 0.62, 0.58],
        0.1 * (1 - Math.abs(blow) / 200),
      )
    }
    for (const flash of fight.flashes) drawFlash(flash, fight)
    placeBalls(fight.balls)
    const pixels =
      (height * renderer.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360))
    smoke.commit(pixels)
    glow.commit(pixels)
    renderer.render(scene, camera)
    drawOverlay(fight, ratio)
  }

  const drawWake = ({ us, time }: KrakenFight) => {
    const last = wake[wake.length - 1]
    if (us.speed > 3 && (!last || time - last.t > 0.1)) {
      wake.push({
        x: us.x - Math.cos(us.heading) * us.length * 0.45,
        y: us.y - Math.sin(us.heading) * us.length * 0.45,
        t: time,
      })
    }
    while (wake.length > 0 && time - (wake[0]?.t ?? time) > 4) wake.shift()
    for (const [i, spot] of wake.entries()) {
      const t = (time - spot.t) / 4
      smoke.push(
        spot.x + (hash(i + spot.t) - 0.5) * 5,
        0.4,
        spot.y + (hash(i * 3 + spot.t) - 0.5) * 5,
        7 + t * 16,
        FOAM,
        0.28 * (1 - t),
      )
    }
    const moving = Math.min(1, us.speed / 22)
    const c = Math.cos(us.heading)
    const s = Math.sin(us.heading)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 7; i++) {
        const t = i / 6
        const along = us.length * (0.5 - t * 0.85)
        const out =
          side *
          (us.beam * (0.2 + 0.4 * Math.sin(Math.min(1, t * 2.2) * Math.PI * 0.5)) + 1.5 + t * 3)
        smoke.push(
          us.x + c * along - s * out,
          0.6,
          us.y + s * along + c * out,
          4 + t * 5,
          FOAM,
          0.5 * (0.35 + moving * 0.65) * (1 - t * 0.4),
        )
      }
    }
  }

  /** Lays a path through points on the water; nothing when one of them is behind the eye. */
  const trace = (points: readonly { x: number; y: number }[], up = 0.5): boolean => {
    if (!ctx) return false
    const at = points.map(({ x, y }) => project(x, up, y))
    ctx.beginPath()
    for (const [i, spot] of at.entries()) {
      if (!spot) return false
      if (i === 0) ctx.moveTo(spot.x, spot.y)
      else ctx.lineTo(spot.x, spot.y)
    }
    ctx.closePath()
    return true
  }

  const drawArcs = (fight: KrakenFight) => {
    if (!ctx || fight.chopping) return
    const { us } = fight
    const reach = Math.min(190, reachOf(fight.shot))
    const half = (BROADSIDE_ARC * Math.PI) / 180
    for (const side of BROADSIDES) {
      if (gunsOn(us.cannons, side) === 0) continue
      const ready = us.reload[side] === 0
      const aimed = krakenTarget(fight, side) !== undefined
      const beam = beamOf(us, side)
      const rim = Array.from({ length: 13 }, (_, i) => {
        const a = beam + half * (i / 6 - 1)
        return { x: us.x + Math.cos(a) * reach, y: us.y + Math.sin(a) * reach }
      })
      const from = [0.3, -0.3].map((share) => ({
        x: us.x + Math.cos(us.heading) * us.length * share + Math.cos(beam) * us.beam * 0.7,
        y: us.y + Math.sin(us.heading) * us.length * share + Math.sin(beam) * us.beam * 0.7,
      }))
      const ordered = side === 'port' ? [from[1], from[0]] : [from[0], from[1]]
      if (!trace([...ordered.flatMap((p) => (p ? [p] : [])), ...rim.toReversed()])) continue
      ctx.fillStyle = ready && aimed ? 'rgba(242, 201, 100, 0.2)' : 'rgba(244, 233, 204, 0.06)'
      ctx.fill()
      ctx.strokeStyle = ready && aimed ? 'rgba(255, 226, 150, 0.75)' : 'rgba(244, 233, 204, 0.25)'
      ctx.lineWidth = ready && aimed ? 1.8 : 1
      ctx.stroke()
    }
  }

  /** The strip of water a blow is about to fall on, filling as the arm comes down. */
  const drawBlow = (arm: Arm, fight: KrakenFight) => {
    if (!ctx || arm.state !== 'rearing') return
    const share = clamp01((fight.time - arm.since) / (arm.until - arm.since))
    const c = Math.cos(arm.aim)
    const s = Math.sin(arm.aim)
    const strip = (length: number) =>
      [
        [4, -SLAM.halfWidth],
        [length, -SLAM.halfWidth],
        [length, SLAM.halfWidth],
        [4, SLAM.halfWidth],
      ].map(([along = 0, out = 0]) => ({
        x: arm.x + c * along - s * out,
        y: arm.y + s * along + c * out,
      }))
    const under = isUnderBlow(arm, fight.us)
    if (trace(strip(ARM_LENGTH))) {
      ctx.fillStyle = under ? 'rgba(178, 74, 40, 0.3)' : 'rgba(214, 160, 90, 0.2)'
      ctx.fill()
      ctx.setLineDash([9, 6])
      ctx.lineWidth = 2
      ctx.strokeStyle = under ? 'rgba(255, 190, 150, 0.95)' : 'rgba(255, 226, 170, 0.8)'
      ctx.stroke()
      ctx.setLineDash([])
    }
    if (trace(strip(4 + (ARM_LENGTH - 4) * share))) {
      ctx.fillStyle = under ? 'rgba(178, 74, 40, 0.42)' : 'rgba(214, 160, 90, 0.28)'
      ctx.fill()
    }
  }

  const drawBar = (x: number, y: number, share: number, wide: number, marked: boolean) => {
    if (!ctx) return
    ctx.fillStyle = 'rgba(29, 26, 23, 0.72)'
    ctx.beginPath()
    ctx.roundRect(x - wide / 2 - 2, y - 2, wide + 4, 9, 3)
    ctx.fill()
    ctx.fillStyle = '#b8623c'
    ctx.fillRect(x - wide / 2, y, wide * clamp01(share), 5)
    ctx.strokeStyle = marked ? '#f2c94c' : 'rgba(244, 233, 204, 0.5)'
    ctx.lineWidth = marked ? 1.8 : 0.8
    ctx.strokeRect(x - wide / 2 - 0.5, y - 0.5, wide + 1, 6)
  }

  const drawOverlay = (fight: KrakenFight, ratio: number) => {
    if (!ctx) return
    const w = Math.round(size.width * ratio)
    const h = Math.round(size.height * ratio)
    if (overlay.width !== w) overlay.width = w
    if (overlay.height !== h) overlay.height = h
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, w, h)
    if (fight.end) return
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    drawArcs(fight)
    for (const arm of fight.arms) drawBlow(arm, fight)
    const aimedAt = new Set(BROADSIDES.flatMap((side) => krakenTarget(fight, side)?.arm ?? []))
    for (const arm of fight.arms) {
      const crook = body?.crook(arm.id)
      if (!crook || !(canBeHit(arm) || arm.state === 'grip')) continue
      const at = project(crook.x, crook.y + 8, crook.z)
      if (!at) continue
      drawBar(
        at.x,
        at.y,
        arm.health / fight.armHealth,
        40,
        arm.id === fight.marked || arm.state === 'grip',
      )
      if (!aimedAt.has(arm.id)) continue
      const ring = Array.from({ length: 20 }, (_, i) => ({
        x: arm.x + Math.cos((i / 20) * Math.PI * 2) * 15,
        y: arm.y + Math.sin((i / 20) * Math.PI * 2) * 15,
      }))
      if (trace(ring)) {
        ctx.strokeStyle = 'rgba(255, 226, 150, 0.95)'
        ctx.lineWidth = 2.2
        ctx.stroke()
      }
    }
    const { head } = fight
    if (head.state === 'up' || head.state === 'rising') {
      const ring = Array.from({ length: 28 }, (_, i) => ({
        x: head.x + Math.cos((i / 28) * Math.PI * 2) * (HEAD_WIDTH + 6),
        y: head.y + Math.sin((i / 28) * Math.PI * 2) * (HEAD_WIDTH + 6),
      }))
      if (head.state === 'up' && trace(ring)) {
        ctx.strokeStyle = 'rgba(255, 210, 120, 0.9)'
        ctx.lineWidth = 2.4
        ctx.stroke()
      }
    }
  }

  const pickArm = (x: number, y: number): number | undefined => {
    let best: { id: number; off: number } | undefined
    for (const arm of shown?.arms ?? []) {
      if (!canBeHit(arm)) continue
      const crook = body?.crook(arm.id)
      const top = crook && project(crook.x, crook.y, crook.z)
      const root = project(arm.x, 0, arm.y)
      if (!top || !root) continue
      // The nearest point on the line from the root to the crook.
      const dx = top.x - root.x
      const dy = top.y - root.y
      const t = clamp01(((x - root.x) * dx + (y - root.y) * dy) / Math.max(1, dx * dx + dy * dy))
      const off = Math.hypot(root.x + dx * t - x, root.y + dy * t - y)
      if (off < 44 && (!best || off < best.off)) best = { id: arm.id, off }
    }
    return best?.id
  }

  return {
    render,
    pickArm,
    dispose: () => {
      ship?.dispose()
      body?.dispose()
      hands.dispose()
      sky.dispose()
      water.dispose()
      smoke.dispose()
      glow.dispose()
      ballGeometry.dispose()
      ballMaterial.dispose()
      balls.dispose()
      renderer.dispose()
    },
  }
}
